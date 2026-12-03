import test from "node:test";
import assert from "node:assert/strict";
import { collectionEntries, collectionAnimals, collections, retiredCollections } from "../public/insect/collections/index.js";
import { specimens, specimenKinds } from "../public/insect/specimens.js";

const expectedCollections = {insetti:[118], micro:[134, 136, 137, 139], funghi:[144]};
const canonical = value => String(value).normalize("NFKC").trim().toLocaleLowerCase("it-IT");

test("Natura exposes exactly the six curated experiments and keeps the original catalog separate", () => {
  assert.deepEqual(collections.map(c => c.key), Object.keys(expectedCollections));
  assert.deepEqual(retiredCollections, ["mammiferi", "rettili"]);
  for (const {key, label, description, entries} of collections) {
    assert.deepEqual(entries.map(({id}) => id), expectedCollections[key], key);
    assert(typeof label === "string" && label.trim(), "each collection has a visible label");
    assert(typeof description === "string" && description.trim(), "each collection has a description");
  }
  assert.deepEqual(collectionEntries.map(e => [e.id, e.collection]), collections.flatMap(c =>
    c.entries.map(e => [e.id, c.key])));
  assert.deepEqual(Object.keys(collectionAnimals).map(Number), Object.values(expectedCollections).flat());
  assert.equal(specimenKinds.length, 38);
  const names = new Set(specimens.map(s => canonical(s[0])));
  for (const entry of collectionEntries) {
    const {id, specimen, animal} = entry;
    assert(!specimenKinds.includes(id), `room id ${id} conflicts with an existing room`);
    assert.equal(specimen.length, 4, `room id ${id} needs name, biology, experiment and controls`);
    assert(specimen.every(value => typeof value === "string" && value.trim()));
    const title = canonical(specimen[0]);
    assert(!names.has(title), `duplicate room title: ${specimen[0]}`);
    names.add(title);
    assert.equal(typeof animal.create, "function", specimen[0]);
    assert.equal(typeof animal.preview, "function", specimen[0]);
    assert(typeof animal.shade === "string" && animal.shade.trim(), specimen[0]);
  }
});

const standardControls = [
  { x: 0, y: 0 },
  { x: .73, y: .29, aim: { x: .66, y: -.58 }, pressure: .32, action: true },
  { x: -.42, y: .65, aim: { x: -.8, y: .19 }, secondary: .74, fix: true },
  { x: .01, y: -.99, aim: { x: .05, y: 1 }, pressure: .91, secondary: .8, action: true, fix: true },
  { x: 0, y: 0 },
  { x: .72, y: -.64, aim: { x: 0, y: -1 }, pressure: .5, action: true },
  {},
];

function assertFiniteState(value, path, visited = new WeakSet()) {
  if (typeof value === "number") {
    assert(Number.isFinite(value), `${path} is ${value}`);
  } else if (value && typeof value === "object" && !visited.has(value)) {
    visited.add(value);
    const entries = value instanceof Map ? value.entries()
      : value instanceof Set ? [...value].entries()
      : Object.entries(value);
    for (const [key, item] of entries) assertFiniteState(item, `${path}.${key}`, visited);
  }
}

function canvasRig(name) {
  let ops = 0;
  let palette = new Set();
  const ctx = {
    fillStyle: "#000",
    save() {},
    restore() {},
    fillRect(...coords) {
      if (coords.length !== 4 || !coords.every(Number.isInteger))
        assert.fail(`${name} drew a fractional or invalid pixel rectangle (${coords})`);
      if (coords[2] <= 0 || coords[3] <= 0)
        assert.fail(`${name} drew a rectangle without positive area (${coords})`);
      ops++;
      palette.add(this.fillStyle);
    },
    fillText(label,x,y) {
      assert(typeof label === "string" && Number.isFinite(x) && Number.isFinite(y), `${name} drew malformed text`);
    },
  };
  return {
    ctx,
    reset() { ops=0; palette = new Set(); },
    verify(pass) {
      assert(ops>=30, `${name} emitted no populated pixel scene during ${pass}`);
      assert(palette.size>=3, `${name} drew fewer than three scene colors during ${pass}`);
    },
  };
}

for (const {key, entries} of collections) {
  test(`${key}: each preview and running specimen safely draws and accepts shared controls`, () => {
    for (const {specimen:[name], animal} of entries) {
      const room = animal.create();
      const neighbor = animal.create();
      assert.equal(typeof room.step, "function", name);
      assert.equal(typeof room.draw, "function", name);
      assert(room.state && typeof room.state === "object", name);
      assert.notEqual(room.state, neighbor.state, `${name} must spawn isolated state`);
      const canvas = canvasRig(name);
      for (const t of [.125, 1.375, 4.875]) {
        canvas.reset();
        animal.preview(canvas.ctx,t);
        canvas.verify("preview");
      }
      let t = 0;
      for (const [i,input] of standardControls.entries()) {
        for(let frame=0;frame<22;frame++) {
          const dt = [1/120,1/60,1/30][(i+frame)%3];
          room.step(dt,input,()=>{});
          t+=dt;
        }
        assertFiniteState(room.state,`${name} after controls ${i+1}`);
        canvas.reset();
        room.draw(canvas.ctx,t);
        canvas.verify(`live controls ${i+1}`);
      }
    }
  });
}
