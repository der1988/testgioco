import test from "node:test";
import assert from "node:assert/strict";
import { createLibellula, drawLibellulaPreview } from "../public/insect/libellula.js";

const frame = 1 / 120;

test("analog flight accelerates on two axes and settles into a fixed hover on release", () => {
  const { state, step } = createLibellula();
  const origin = { x: state.x, y: state.y };
  step(frame, { x: 0.6, y: -0.5 });
  const first = Math.hypot(state.vx, state.vy);
  assert.ok(first > 0);
  for (let i = 0; i < 32; i++) step(frame, { x: 0.6, y: -0.5 });
  assert.ok(Math.hypot(state.vx, state.vy) > first * 4);
  assert.ok(state.x > origin.x && state.y < origin.y);
  for (let i = 0; i < 65; i++) step(frame);
  assert.deepEqual([state.vx, state.vy], [0, 0]);
  const hover = [state.x, state.y];
  step(frame);
  assert.deepEqual([state.x, state.y], hover);
});

test("pressing action makes a finite accelerating dart in the latest direction", () => {
  const { state, step } = createLibellula();
  step(frame, { x: -0.6, y: -0.8 });
  step(frame, { action: true });
  assert.ok(state.vx < 0 && state.vy < 0);
  const initialSpeed = Math.hypot(state.vx, state.vy);
  for (let i = 0; i < 12; i++) step(frame, { action: true });
  assert.ok(Math.hypot(state.vx, state.vy) > initialSpeed * 2);
  for (let i = 0; i < 88; i++) step(frame, { action: true });
  assert.equal(state.dart, 0);
  assert.equal(Math.hypot(state.vx, state.vy), 0);
  step(frame, {});
  step(frame, { x: 1, action: true });
  assert.ok(state.vx > 0 && state.dart > 0);
});

test("low darts draw a bounded surface wake; the dragonfly cannot enter the water", () => {
  const { state, step } = createLibellula();
  for (let i = 0; i < 240; i++) step(frame, { y: 1 });
  assert.equal(state.y, 138);
  step(frame, { x: 1, action: true });
  assert.ok(state.wake.length > 0);
  const first = state.wake[0];
  for (let i = 0; i < 145; i++) step(frame);
  assert.equal(state.wake.length, 0);
  assert.ok(first.age >= 0.88);
  for (let i = 0; i < 460; i++) step(frame, { x: 1, y: -1 });
  assert.deepEqual([state.x, state.y], [307, 13]);
});

test("the side-view habitat and preview render crisp logical pixels", () => {
  let pixels = 0;
  const ctx = {
    fillRect(...coordinates) {
      assert.ok(coordinates.every(Number.isInteger));
      pixels++;
    },
  };
  const habitat = createLibellula();
  habitat.draw(ctx, 10.1);
  assert.ok(pixels > 1000);
  const old = pixels;
  drawLibellulaPreview(ctx, 1.05);
  assert.ok(pixels > old + 1000);
});
