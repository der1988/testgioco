import test from "node:test";
import assert from "node:assert/strict";
import { createStellaMarina, drawStellaMarinaPreview } from "../public/insect/stella-marina.js";

function advance(room, seconds, input) {
  for (let i = 0; i < Math.round(60 * seconds); i++) room.step(1 / 60, input);
}

test("starfish cannot transfer to a rock beyond a real arm's length", () => {
  const room = createStellaMarina();
  advance(room, 0.6, { aim: { x: 1, y: -0.43 }, action: true });
  assert.equal(room.state.target, undefined);
  assert.equal(room.state.anchor.rock, 0);
  assert.notEqual(room.state.selected, room.state.anchor.arm);
  advance(room, 2, { x: -1 });
  assert.ok(Math.hypot(room.state.x - 43, room.state.y - 103) <= 40.01);
});

test("starfish holds a fixed arm, reaches a rock and crosses a gap by transferring", () => {
  const room = createStellaMarina(), start = room.state.anchor;
  const aim = { x: 1, y: -0.4 };
  advance(room, 0.8, { x: 1, y: -0.4, aim });
  assert.equal(room.state.anchor, start);
  assert.equal(room.state.target?.rock, 1);
  assert.notEqual(room.state.target.arm, start.arm);
  assert.ok(Math.hypot(room.state.target.x - room.state.x, room.state.target.y - room.state.y) <= 40.01);
  advance(room, 0.05, { aim, action: true });
  assert.equal(room.state.anchor.rock, 1);
  advance(room, 1.2, { x: 1 });
  assert.ok(room.state.x > 105);
  assert.ok(Math.hypot(room.state.anchor.x - room.state.x, room.state.anchor.y - room.state.y) <= 40.01);
});

test("starfish preview uses a pixel lattice", () => {
  let writes = 0;
  drawStellaMarinaPreview({ fillRect(...p) { assert.ok(p.every(Number.isInteger)); writes++; } }, 1);
  assert.ok(writes > 650);
});
