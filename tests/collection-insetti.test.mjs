import test from "node:test";
import assert from "node:assert/strict";
import { entries } from "../public/insect/collections/insetti.js";

const frame = 1 / 120;
function room(index) { return entries[index].animal.create(); }
function run(game, frames, input = {}) {
  for (let i = 0; i < frames; i++) game.step(frame, input);
}

test("Cicala resonates with the opposite twig on cadence, not too quickly", () => {
  const match = room(0), off = room(0);
  match.step(frame, { pressure: .3 }); off.step(frame, { pressure: .3 });
  run(match, 20, { pressure: .72 });
  run(match, 44);
  run(off, 14);
  match.step(frame, { secondary: .74 }); off.step(frame, { secondary: .74 });
  assert.ok(match.state.matched > 1);
  assert.equal(off.state.matched, 0);
  assert.equal(match.state.waves[0].power, .72);
  assert.equal(match.state.waves[1].side, -1);
});

test("Coccinella cannot fly with closed elytra and can recover after walking off the leaf", () => {
  const beetle = room(1);
  run(beetle, 80, { pressure: 1 });
  assert.equal(beetle.state.y, 92);
  run(beetle, 270, { x: 1 });
  assert.ok(beetle.state.y > 105);
  const low = beetle.state.y;
  run(beetle, 132, { pressure: 1, secondary: 1, y: -.4 });
  assert.ok(beetle.state.y < low - 15);
  assert.ok(beetle.state.beat > .88);
});

test("Mosca scorpione reaches another stem only after shifting its weight", () => {
  const game = room(2);
  game.step(frame, { action: true });
  assert.equal(game.state.grip, 0);
  run(game, 90, { x: 1 });
  assert.ok(game.state.bend[0] > 23);
  game.step(frame, { x: 1, action: true });
  assert.equal(game.state.grip, 1);
  assert.ok(game.state.gripFlash > 0);
});

test("Vespa vasaia builds separate rim segments softly and slumps clay under strong pressure", () => {
  const game = room(3);
  run(game, 75, { pressure: .59 });
  const point = game.state.touched;
  const built = game.state.rim[point];
  assert.ok(built > .55);
  assert.ok(game.state.rim.some((r) => r === .26));
  run(game, 38, { pressure: 1 });
  assert.ok(game.state.rim[point] < built - .24);
  run(game, 14, { x: 1 });
  assert.notEqual(game.state.touched, point);
});

test("Bombo shakes loose more pollen when gripping at the flower’s resonance", () => {
  const on = room(4), off = room(4), noGrip = room(4);
  run(on, 140, { pressure: .28, secondary: 1 });
  run(off, 140, { pressure: .92, secondary: 1 });
  run(noGrip, 140, { pressure: .28 });
  assert.equal(on.state.grip, 0);
  assert.ok(on.state.pollen.length > 10);
  assert.ok(off.state.pollen.length < on.state.pollen.length);
  assert.equal(noGrip.state.pollen.length, 0);
});

test("Ditisci with larger air bubbles rise, while low pressure creates a stream of expelled air", () => {
  const big = room(5), little = room(5);
  run(big, 130, { pressure: .93 });
  run(little, 130, { pressure: .14 });
  assert.ok(big.state.air > little.state.air + .7);
  assert.ok(big.state.y < little.state.y - 20);
  run(big, 60, { pressure: .16 });
  assert.ok(big.state.bubbles.length > 0);
});

test("Crisopa deposits separately aimed egg stalks of different lengths on release", () => {
  const game = room(6);
  run(game, 15, { pressure: .32, aim: { x: -.65, y: -.8 } });
  assert.equal(game.state.eggs.length, 0);
  game.step(frame);
  run(game, 15, { pressure: .86, aim: { x: .65, y: -.8 }, x: 1 });
  game.step(frame);
  const [a, b] = game.state.eggs;
  assert.ok(a.angle < b.angle && a.x < b.x && a.length < b.length - 13);
});

test("Tricottero attaches a collected stone to the aimed side, creating measurable yaw", () => {
  const game = room(7);
  game.step(frame);
  assert.ok(game.state.carry > 0);
  game.step(frame, { action: true, aim: { x: 0, y: -1 } });
  assert.equal(game.state.flank[0].length, 1);
  assert.equal(game.state.flank[1].length, 0);
  run(game, 60);
  assert.ok(game.state.yaw < -.08);
});

test("Zanzara lands at the exact moving leaf surface with distinct gentle and hard wakes", () => {
  const hard = room(8), soft = room(8);
  hard.state.x = soft.state.x = 161;
  for (const [game, pressure] of [[hard, .95], [soft, 0]]) {
    for (let i = 0; i < 360 && !game.state.perched; i++) game.step(frame, { pressure, y: .9 });
    assert.ok(game.state.perched);
    const plane = game.state.leafY + (game.state.x - game.state.leafX) * game.state.tilt;
    assert.ok(Math.abs(game.state.y + game.state.feet - plane) < .001);
    assert.equal(game.state.wakes.length, 1);
  }
  assert.ok(hard.state.landing > soft.state.landing * 3);
  assert.ok(hard.state.wakes[0].hard);
  assert.ok(!soft.state.wakes[0].hard);
  const launch = hard.state.y;
  run(hard, 26, { y: -.85 });
  assert.equal(hard.state.perched, false);
  assert.ok(hard.state.y < launch - 4);
  run(soft, 160);
  assert.equal(soft.state.wakes.length, 0);
});

test("Zanzara hard touchdown flexes the exact contact point and thrown droplets make secondary ripples", () => {
  const hard = room(8), soft = room(8);
  for (const [game, pressure] of [[hard, 1], [soft, 0]]) {
    game.state.x = 170;
    for (let i = 0; i < 360 && !game.state.perched; i++) game.step(frame, { pressure, y: .9 });
    assert.ok(game.state.perched);
  }
  assert.ok(hard.state.droplets.length >= 6);
  assert.equal(soft.state.droplets.length, 0);
  run(hard, 14); run(soft, 14);
  assert.ok(hard.state.bend > soft.state.bend + 1);
  const s = hard.state, offset = s.x - s.leafX;
  const local = Math.max(0, 1 - Math.abs(offset - s.bendAt) / 18);
  assert.ok(Math.abs(s.y + s.feet - (s.leafY + offset * s.tilt + s.bend * local ** 2)) < .001);
  run(hard, 44);
  assert.ok(hard.state.wakes.some((wave) => wave.secondary));
  run(hard, 220);
  assert.equal(hard.state.droplets.length, 0);
  assert.equal(hard.state.wakes.length, 0);
  assert.ok(Math.abs(hard.state.bend) < .02);
});

test("Zanzara analog foot length is progressive and releasing before landing brakes the fall", () => {
  const tucked = room(8), gradual = room(8), open = room(8);
  for (const game of [tucked, gradual, open]) {
    game.state.x = 161;
    game.state.y = 56;
  }
  run(tucked, 30, { pressure: .93, y: .72 });
  run(gradual, 30, { pressure: .45, y: .72 });
  run(open, 30, { y: .72 });
  assert.ok(tucked.state.feet < gradual.state.feet && gradual.state.feet < open.state.feet);
  const old = tucked.state.vy;
  run(tucked, 24, { y: .54 });
  assert.ok(tucked.state.feet > gradual.state.feet);
  assert.ok(tucked.state.vy < old * .76);
  run(tucked, 300, { y: .4 });
  assert.ok(tucked.state.perched);
  assert.ok(tucked.state.landing < 47);
});

test("Falena piumata folds each wing independently and can match more than one profile", () => {
  const game = room(9);
  const start = game.state.right;
  run(game, 108, { y: -.48 });
  assert.equal(game.state.right, start);
  assert.ok(game.state.left < .25);
  run(game, 106, { aim: { x: 0, y: .52 } });
  run(game, 90);
  assert.ok(game.state.match > .63);
  const first = game.state.match;
  game.step(frame, { action: true });
  run(game, 90);
  assert.equal(game.state.shape, 1);
  assert.ok(game.state.match < first - .35);
});

test("every mounted room and its preview paint crisp native pixels", () => {
  assert.deepEqual(entries.map(({ id }) => id), Array.from({ length: 10 }, (_, i) => i + 110));
  for (const { id, specimen, animal } of entries) {
    let count = 0;
    const ctx = { fillRect(...p) { assert.ok(p.every(Number.isInteger), `room ${id}`); count++; } };
    assert.equal(specimen.length, 4);
    animal.create().draw(ctx, 1.3);
    const original = count;
    assert.ok(original > 400, `room ${id}`);
    animal.preview(ctx, 2.3);
    assert.ok(count > original + 400, `preview ${id}`);
  }
});
