import { test } from "node:test";
import assert from "node:assert/strict";
import { createTermite, drawTermitePreview } from "../public/insect/termite.js";

const frames = (world, n, input = {}) => {
  for (let i = 0; i < n; i++) world.step(1 / 60, input);
};
const dirtInWorld = (state) => state.tiles.filter(Boolean).length + state.dirt;

test("excavating and packing change one neighboring tile and conserve earth", () => {
  const w = createTermite(), soil = dirtInWorld(w.state), gate = 6 * 26 + 12;
  assert.equal(w.state.tiles[gate], true);
  frames(w, 6, { aim: { x: 1, y: 0 }, pressure: 0.6 });
  assert.equal(w.state.tiles[gate], false);
  assert.equal(w.state.dirt, 1);
  assert.equal(dirtInWorld(w.state), soil);
  frames(w, 8, { aim: { x: 1, y: 0 }, secondary: 1 });
  assert.equal(w.state.tiles[gate], true);
  assert.equal(w.state.dirt, 0);
  assert.equal(dirtInWorld(w.state), soil);
});

test("agents detour around packed soil and recalculate to cross the opened shortcut", () => {
  const w = createTermite(), ants = w.state.workers;
  frames(w, 13);
  assert.ok(ants[0].path.some(([, y]) => y !== 6));
  frames(w, 15, { pressure: 1, aim: { x: 1, y: 0 } });
  assert.ok(ants[0].path.some(([x, y]) => x === 12 && y === 6));
  frames(w, 80);
  assert.ok(ants[0].x > 12);
  for (const ant of ants) assert.equal(w.state.tiles[ant.y * 26 + ant.x], false);
});

test("termite previews and terrain draw on integer pixels", () => {
  let total = 0;
  const g = { fillRect(...p) { assert.ok(p.every(Number.isInteger)); total++; } };
  createTermite().draw(g, 0.7);
  drawTermitePreview(g, 0.7);
  assert.ok(total > 1000);
});
