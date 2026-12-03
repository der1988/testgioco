import { test } from "node:test";
import assert from "node:assert/strict";
import { entries } from "../public/insect/collections/mammiferi.js";

const make = n => entries[n - 1].animal.create();
function frames(world, n, input = {}) {
  for (let i = 0; i < n; i++) world.step(1 / 60, input);
}

test("Criceto: the two deposits are independent and one depleted cheek can fit an offset route", () => {
  const w = make(1);
  frames(w, 200, { x: 1 });
  assert.ok(w.state.x < 140);
  frames(w, 1, { secondary: 1 });
  assert.deepEqual(w.state.pouch, [0, 4]);
  assert.equal(w.state.seeds.length, 4);
  frames(w, 4, { y: -1 });
  frames(w, 70, { x: 1 });
  assert.ok(w.state.x > 160);
  frames(w, 1, { pressure: 1 });
  assert.deepEqual(w.state.pouch, [0, 0]);
  assert.equal(w.state.seeds.length, 8);
});

test("Talpa: balanced swipes dig straight, single shovels carve opposite turns", () => {
  const straight = make(2), left = make(2), right = make(2);
  frames(straight, 48, { pressure: 1, secondary: 1 });
  frames(left, 48, { secondary: 1 });
  frames(right, 48, { pressure: 1 });
  assert.ok(straight.state.x > 80);
  assert.equal(straight.state.y, 91);
  assert.ok(straight.state.dug > 0);
  assert.ok(left.state.y > 99 && right.state.y < 83);
  assert.ok(left.state.angle > 1 && right.state.angle < -1);
});

test("Riccio: a curled hedgehog follows the grade and reopening restores the brake", () => {
  const rolled = make(3), walked = make(3);
  frames(rolled, 70, { action: true });
  frames(walked, 70);
  assert.equal(walked.state.x, 45);
  assert.ok(Math.abs(rolled.state.x - walked.state.x) > 3);
  assert.ok(rolled.state.curl > .9);
  frames(rolled, 55);
  assert.ok(rolled.state.curl < .1 && Math.abs(rolled.state.v) < 1);
});

test("Ghiro: bending a twig and letting go transfers the dormouse to each higher branch", () => {
  const w = make(4);
  frames(w, 120, { x: 1, action: true });
  assert.ok(w.state.bend[0] > 20);
  assert.equal(w.state.twig, 0);
  frames(w, 108);
  assert.equal(w.state.twig, 1);
  frames(w, 100, { x: 1, action: true });
  frames(w, 104);
  assert.equal(w.state.twig, 2);
  assert.equal(w.state.launch, 2);
});

test("Scoiattolo volante: half membranes turn in opposite directions and both cut sink rate", () => {
  const left = make(5), right = make(5), both = make(5), none = make(5);
  frames(left, 60, { secondary: 1 });
  frames(right, 60, { pressure: 1 });
  frames(both, 60, { pressure: 1, secondary: 1 });
  frames(none, 60);
  assert.ok(left.state.bank < -.9 && right.state.bank > .9);
  assert.ok(right.state.x > left.state.x + 25);
  assert.ok(both.state.y < none.state.y - 20);
  frames(both, 1, { fix: true });
  assert.ok(both.state.x < 39 && both.state.y < 40);
});

test("Gerboa: charged legs can launch together or kick at separate moments", () => {
  const together = make(6), staggered = make(6);
  frames(together, 48, { pressure: 1, secondary: 1 });
  frames(staggered, 48, { pressure: 1, secondary: 1 });
  assert.ok(together.state.charge[0] > .9 && together.state.charge[1] > .9);
  frames(together, 1);
  frames(staggered, 1, { pressure: 1 });
  assert.equal(together.state.shots, 1);
  assert.ok(together.state.vy < staggered.state.vy - 30);
  assert.ok(staggered.state.vx < together.state.vx - 40);
  frames(staggered, 1);
  assert.equal(staggered.state.shots, 2);
});

test("Ochotona: the broad bundle catches wind and blocks entry, edgewise completes the pass", () => {
  const w = make(7);
  frames(w, 500, { x: 1 });
  assert.ok(w.state.x < 171);
  assert.ok(w.state.wind > 15);
  frames(w, 220, { x: 1, aim: { x: 1, y: 0 } });
  assert.ok(w.state.x > 222);
  assert.ok(Math.abs(w.state.angle) < .02);
  assert.ok(w.state.wind < 5);
});

test("Suricato: height swaps discoveries and costs pace", () => {
  const low = make(8), high = make(8);
  frames(low, 45);
  frames(high, 45, { action: true });
  assert.ok(low.state.near > 0 && low.state.far === 0);
  assert.ok(high.state.near === 0 && high.state.far > 0);
  frames(low, 60, { x: 1 });
  frames(high, 60, { x: 1, action: true });
  assert.ok(low.state.x > high.state.x + 20);
});

test("Ratto delle risaie: submerging near a stem anchors, open water drifts, bank is calm", () => {
  const dive = make(9), drift = make(9);
  for (const w of [dive, drift]) Object.assign(w.state,{x:112,y:81});
  frames(dive, 66, { pressure: 1 });
  frames(drift, 66);
  assert.equal(dive.state.stem, 0);
  assert.ok(dive.state.depth > .9 && Math.abs(dive.state.vx) < .2);
  assert.ok(drift.state.x > dive.state.x + 13);
  frames(dive, 215, { x: 1 });
  assert.ok(dive.state.x > 248 && dive.state.calm);
});

test("Puzzola: pressure is retained until release and drifting cloud changes NPC routes on contact", () => {
  const w = make(10);
  frames(w, 20, { pressure: .3 });
  assert.equal(w.state.puffs.length, 0);
  frames(w, 5, { pressure: 1 });
  frames(w, 1);
  assert.equal(w.state.puffs[0].power, 1);
  const x = w.state.puffs[0].x;
  frames(w, 100);
  assert.ok(w.state.puffs[0].x > x + 59);
  assert.ok(w.state.neighbors.some(v=>Math.hypot(v.x-v.homeX,v.y-v.homeY)>3));
});

test("collection registers stable IDs and draws each room and preview on the native pixel grid", () => {
  assert.deepEqual(entries.map(e=>e.id),Array.from({length:10},(_,i)=>100+i));
  for (const e of entries) {
    let count = 0;
    const g = { fillRect(...p) { assert.ok(p.every(Number.isInteger),e.specimen[0]); count++; } };
    const game=e.animal.create();
    game.step(1/60,{x:.43,y:-.54,aim:{x:.6,y:.7},pressure:.39,secondary:.11});
    game.draw(g,1.3);
    e.animal.preview(g,1.3);
    assert.ok(count>360,e.specimen[0]);
  }
});
