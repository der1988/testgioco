import test from "node:test";
import assert from "node:assert/strict";
import { createPolpo, drawPolpoPreview } from "../public/insect/polpo.js";

const tick = (world, n, input = {}) => {
  for (let i = 0; i < n; i++) world.step(1 / 60, input);
};

test("relaxed octopus cannot fit: an arm reaches in before the body narrows and follows", () => {
  const w = createPolpo();
  tick(w, 130, { x: 1 });
  assert(w.state.x > 132 && w.state.x < 147);
  assert.equal(w.state.phase, "swim");
  const x = w.state.x;
  tick(w, 21, { action: true });
  assert.equal(w.state.x, x, "the body waits until the arm has explored");
  assert.equal(w.state.phase, "reach");
  assert(w.state.arm.x > 147, "the arm is already in the slit");
  tick(w, 70, { action: true });
  assert(w.state.x > 147 && w.state.x < 176);
  assert.equal(w.state.phase, "squeeze");
  tick(w, 80, { action: true });
  assert(w.state.x > 185);
  assert.equal(w.state.phase, "swim");
  assert(!w.state.tight);
});

test("releasing in the passage allows retreat without widening inside the rock", () => {
  const w = createPolpo();
  tick(w, 130, { x: 1 });
  tick(w, 56, { action: true });
  assert(w.state.x > 147);
  const x = w.state.x;
  tick(w, 10);
  assert.equal(w.state.x, x);
  assert(w.state.tight);
  tick(w, 70, { x: -1 });
  assert(w.state.x < 137);
  assert(!w.state.tight);
  assert.equal(w.state.phase, "swim");
});

test("the slit needs alignment but can be entered from either side", () => {
  const w = createPolpo();
  tick(w, 42, { y: -1 });
  tick(w, 128, { x: 1, action: true });
  assert(w.state.x < 145);
  assert(!w.state.arm);
  tick(w, 14, { y: 1 });
  tick(w, 165, { action: true });
  assert(w.state.x > 185);
  tick(w, 30, { x: -1 });
  assert(w.state.x > 176);
  tick(w, 165, { action: true });
  assert(w.state.x < 138);
});

test("main and catalog render with crisp integer pixel primitives on the native scene", () => {
  const draws = [];
  const ctx = { fillRect: (...args) => draws.push(args) };
  createPolpo().draw(ctx, 1.25);
  assert(draws.length > 200);
  assert.deepEqual(draws[0], [0, 0, 320, 180]);
  assert(draws.every((p) => p.every(Number.isInteger)));
  draws.length = 0;
  drawPolpoPreview(ctx, 2.4);
  assert.deepEqual(draws[0], [0, 0, 320, 180]);
  assert(draws.every((p) => p.every(Number.isInteger)));
});
