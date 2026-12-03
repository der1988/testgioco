import test from "node:test";
import assert from "node:assert/strict";
import { createOnisco, drawOniscoPreview } from "../public/insect/onisco.js";

function advance(room, seconds, input = {}, fps = 60) {
  for (let i = 0; i < Math.round(seconds * fps); i++) room.step(1 / fps, input);
}

test("onisco walks uphill, keeping its feet on the bark", () => {
  const room = createOnisco();
  advance(room, 0.75, { x: 1 });
  const { x, y } = room.state;
  advance(room, 0.65, { x: -1 });
  assert.ok(room.state.x < x - 15);
  assert.ok(room.state.y < y);
  assert.equal(room.state.facing, -1);
  assert.equal(room.state.curled, false);
  assert.ok(room.state.stride > 0);
});

test("curled onisco gains downhill speed without continued steering, then brakes on opening", () => {
  const room = createOnisco();
  advance(room, 1, { x: 1 });
  const speed = room.state.vx;
  advance(room, 0.35, { action: true });
  assert.equal(room.state.curled, true);
  assert.ok(room.state.vx > speed + 9);
  assert.ok(room.state.roll > 1);
  const x = room.state.x;
  advance(room, 0.3);
  assert.equal(room.state.curled, false);
  assert.ok(room.state.vx < 2);
  assert.ok(room.state.x > x);
});

test("rolling matches across normal frame rates and stops at habitat edges", () => {
  const a = createOnisco(), b = createOnisco();
  for (const [room, fps] of [[a, 30], [b, 60]]) {
    advance(room, 1, { x: 1 }, fps);
    advance(room, 0.7, { action: true, x: 1 }, fps);
  }
  assert.ok(Math.abs(a.state.x - b.state.x) < 0.01);
  advance(a, 5, { x: 1 });
  assert.equal(a.state.x, 305);
  assert.equal(a.state.vx, 0);
  advance(a, 12, { x: -1 });
  assert.equal(a.state.x, 15);
});

test("onisco scene and animated preview use a 320x180 integer pixel canvas", () => {
  const room = createOnisco();
  let writes = 0;
  const ctx = { fillRect(x, y, w, h) {
    assert.ok([x, y, w, h].every(Number.isInteger));
    assert.ok(x >= 0 && y >= 0 && x + w <= 320 && y + h <= 180);
    writes++;
  } };
  room.draw(ctx, 1);
  room.step(1 / 60, { action: true });
  room.draw(ctx, 2);
  drawOniscoPreview(ctx, 1.6);
  assert.ok(writes > 1000);
});
