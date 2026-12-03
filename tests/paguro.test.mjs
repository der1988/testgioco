import { test } from "node:test";
import assert from "node:assert/strict";
import { createPaguro, drawPaguroPreview } from "../public/insect/paguro.js";

const frames = (world, n, input = {}) => {
  for (let i = 0; i < n; i++) world.step(1 / 60, input);
};

test("paguro swaps shells only nearby and on a fresh action", () => {
  const world = createPaguro();
  frames(world, 30, { x: 1, action: true });
  assert.equal(world.state.shell, "light");
  assert.notEqual(world.state.near, -1);
  frames(world, 1);
  frames(world, 45, { action: true });
  assert.equal(world.state.shell, "heavy");
  assert.equal(world.shells[0].type, "light");
  frames(world, 1);
  frames(world, 1, { action: true });
  assert.equal(world.state.shell, "light");
});

test("heavy shell resists the channel and cannot take the rock shortcut", () => {
  const light = createPaguro(), heavy = createPaguro();
  heavy.state.shell = "heavy";
  for (const world of [light, heavy]) Object.assign(world.state, { x: 120, y: 80 });
  frames(light, 60);
  frames(heavy, 60);
  assert.ok(light.state.x > heavy.state.x + 15);

  for (const world of [light, heavy]) Object.assign(world.state, { x: 188, y: 90.5 });
  frames(light, 70, { x: 1 });
  frames(heavy, 70, { x: 1 });
  assert.ok(light.state.x > 219);
  assert.ok(heavy.state.x < 202);
  frames(heavy, 18, { x: -1 });
  frames(heavy, 80, { y: -1 });
  frames(heavy, 80, { x: 1 });
  assert.ok(heavy.state.x > 219, "a passable route remains around the rocks");
});

test("main and preview render through pixel primitives", () => {
  const ctx = { count: 0, fillRect(...p) { assert.ok(p.every(Number.isInteger)); this.count++; }, fillText() {} };
  createPaguro().draw(ctx, 1);
  drawPaguroPreview(ctx, 1);
  assert.ok(ctx.count > 500);
});
