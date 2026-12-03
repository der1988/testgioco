import test from "node:test";
import assert from "node:assert/strict";
import { createMantide, drawMantidePreview } from "../public/insect/mantide.js";

const frame = 1 / 120;

test("the same nearby movement gives flies away in calm but not during a gust", () => {
  const calm = createMantide(), windy = createMantide();
  Object.assign(calm.state, { x: 76, clock: 3.05 });
  Object.assign(windy.state, { x: 76, clock: 0.65 });
  for (let i = 0; i < 104; i++) {
    calm.step(frame, { x: 1 });
    windy.step(frame, { x: 1 });
  }
  assert.ok(calm.state.flies[0].flee > 0);
  assert.equal(windy.state.flies[0].flee, 0);
  assert.ok(Math.abs(calm.state.x - windy.state.x) < 0.001);
  for (let i = 0; i < 260; i++) calm.step(frame);
  assert.equal(calm.state.flies[0].flee, 0);
  assert.ok(Math.abs(calm.state.flies[0].x - calm.state.flies[0].home) < 4);
});

test("slow action shortens the stride, while stopping lets a wary fly calm down", () => {
  const quiet = createMantide(), normal = createMantide();
  Object.assign(quiet.state, { x: 82, clock: 3.25 });
  Object.assign(normal.state, { x: 82, clock: 3.25 });
  for (let i = 0; i < 41; i++) {
    quiet.step(frame, { x: 1, action: true });
    normal.step(frame, { x: 1 });
  }
  assert.ok(quiet.state.x < normal.state.x && quiet.state.creeping);
  assert.ok(quiet.state.flies[0].alert < normal.state.flies[0].alert);
  const old = normal.state.flies[0].alert;
  for (let i = 0; i < 70; i++) normal.step(frame);
  assert.ok(normal.state.flies[0].alert < old);
});

test("the branch limits travel and both render paths use native integer pixels", () => {
  const room = createMantide();
  for (let i = 0; i < 700; i++) room.step(frame, { x: -1, secondary: 0.5 });
  assert.equal(room.state.x, 18);
  assert.equal(room.state.facing, -1);
  let pixels = 0;
  const ctx = { fillRect(...p) { assert.ok(p.every(Number.isInteger)); pixels++; } };
  room.draw(ctx, 1);
  assert.ok(pixels > 1100);
  drawMantidePreview(ctx, 1);
  assert.ok(pixels > 2200);
});
