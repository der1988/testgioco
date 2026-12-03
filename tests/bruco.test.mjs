import test from "node:test";
import assert from "node:assert/strict";
import { createBruco, drawBrucoPreview } from "../public/insect/bruco.js";

function play(room, seconds, input = {}) {
  for (let i = 0; i < Math.round(120 * seconds); i++) room.step(1 / 120, input);
}
function chew(room, n) {
  for (let i = 0; i < n; i++) {
    play(room, 1 / 120, { action: true });
    play(room, .1);
  }
}

test("unbitten bruco crosses to the lower blade; removing tip mass opens the upper path instead", () => {
  const lower = createBruco();
  play(lower, 2.7, { x: 1 });
  assert.equal(lower.state.leaf, 1);

  const upper = createBruco();
  play(upper, 1.87, { x: 1 });
  chew(upper, 3);
  assert.ok(upper.state.leaves[0].damage[8] > .7);
  play(upper, .8);
  assert.ok(!upper.state.connections.some(([a, b]) => a === 0 && b === 1));
  play(upper, .36, { x: 1 });
  chew(upper, 1);
  play(upper, 1);
  assert.ok(upper.state.connections.some(([a, b]) => a === 0 && b === 2));
  play(upper, .45, { x: 1 });
  assert.equal(upper.state.leaf, 2);
});

test("bite marks are local and holding the bite button doesn't erase the whole leaf", () => {
  const room = createBruco(), leaf = room.state.leaves[0];
  play(room, 1, { action: true });
  assert.equal(room.state.bites, 1);
  assert.equal(leaf.damage.filter(Boolean).length, 1);
  assert.notEqual(leaf.damage[8], .26);
  play(room, 1, { x: 1 });
  chew(room, 1);
  assert.equal(leaf.damage.filter(Boolean).length, 2);
  assert.equal(room.state.bites, 2);
});

test("gnawing at the base weakens and eventually snaps the leaf; floor and trunk give another route", () => {
  const room = createBruco(), leaf = room.state.leaves[0];
  play(room, 1.2, { x: -1 });
  chew(room, 3);
  assert.ok(leaf.strength < .4 && !leaf.broken);
  chew(room, 1);
  assert.equal(leaf.broken, true);
  assert.equal(room.state.support, "air");
  play(room, 1.2);
  assert.equal(room.state.support, "floor");
  play(room, 3.2, { y: -1 });
  assert.equal(room.state.support, "trunk");
  play(room, .35, { x: 1 });
  assert.equal(room.state.leaf, 3);
});

test("a weakened but unbroken leaf can fail only when the bruco crawls out onto it", () => {
  const room = createBruco(), leaf = room.state.leaves[0];
  play(room, 1.2, { x: -1 });
  chew(room, 3);
  assert.ok(!leaf.broken);
  play(room, 2.9, { x: 1 });
  assert.ok(leaf.broken);
  assert.notEqual(room.state.leaf, 0);
});

test("bruco room and preview render on the native pixel grid", () => {
  let draws = 0;
  const ctx = { fillRect(...p) { assert.ok(p.every(Number.isInteger)); draws++; } };
  createBruco().draw(ctx, 1.3);
  drawBrucoPreview(ctx, 1.3);
  assert.ok(draws > 2500);
});
