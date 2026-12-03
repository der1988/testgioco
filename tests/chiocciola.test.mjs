import { test } from "node:test";
import assert from "node:assert/strict";
import { createChiocciola, drawChiocciolaPreview } from "../public/insect/chiocciola.js";

const frames = (world, n, input = {}) => {
  for (let i = 0; i < n; i++) world.step(1 / 60, input);
};

test("walking stops before the crack; unlatched reaches retract in place", () => {
  const w = createChiocciola();
  frames(w, 10, { action: true });
  assert.equal(w.state.grip, -1);
  assert.ok(w.state.extend > 8);
  frames(w, 60);
  assert.equal(w.state.x, 43);
  assert.equal(w.state.extend, 8);
  frames(w, 180, { x: 1 });
  assert.equal(w.state.x, 67);
  assert.equal(w.state.platform, 0);
});

test("latch stays planted until release and can pull across every crack and back", () => {
  const w = createChiocciola();
  for (const [dir, next] of [[1, 1], [1, 2], [1, 3], [-1, 2], [-1, 1], [-1, 0]]) {
    frames(w, 180, { x: dir });
    const from = w.state.x;
    frames(w, 150, { x: dir, action: true });
    assert.equal(w.state.grip, next);
    assert.equal(w.state.x, from);
    const tip = w.state.tip;
    frames(w, 120);
    assert.equal(w.state.platform, next);
    assert.equal(w.state.phase, "walk");
    assert.equal(w.state.tip, tip);
    assert.ok((w.state.x - from) * dir > 20);
  }
});

test("both chiocciola views draw on the integer pixel grid", () => {
  let total = 0;
  const ctx = { fillRect(...p) { assert.ok(p.every(Number.isInteger)); total++; } };
  createChiocciola().draw(ctx, 1.3);
  drawChiocciolaPreview(ctx, 1.3);
  assert.ok(total > 450);
});
