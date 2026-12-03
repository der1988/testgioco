import { test } from "node:test";
import assert from "node:assert/strict";
import { createBruco, drawBrucoPreview } from "../public/insect/bruco.js";

const frames = (world, n, input = {}) => {
  for (let i = 0; i < n; i++) world.step(1 / 60, input);
};

test("only bites near the tip, and a held bite cuts only once", () => {
  const w = createBruco();
  frames(w, 60, { action: true });
  assert.equal(w.state.bites, 0);
  frames(w, 330, { x: 1 });
  assert.equal(w.state.support, "leaf");
  assert.equal(w.state.x, 242);
  const oldY = w.state.y;
  frames(w, 1, { action: true });
  assert.equal(w.state.tip, 238);
  assert.ok(w.state.crumbs.length);
  assert.ok(w.state.x < 238);
  assert.equal(w.state.bites, 1);
  frames(w, 90, { action: true, x: 1 });
  assert.equal(w.state.bites, 1);
  assert.ok(w.state.y < oldY - 12);
  assert.equal(w.state.support, "leaf");
});

test("eating progressively raises the leaf until the branch is reachable in both directions", () => {
  const w = createBruco();
  frames(w, 330, { x: 1 });
  for (let i = 1; i <= 4; i++) {
    frames(w, 1, { action: true });
    assert.equal(w.state.bites, i);
    assert.equal(w.state.linked, false);
    frames(w, 70);
    assert.equal(w.state.linked, i === 4);
  }
  frames(w, 105, { x: 1 });
  assert.equal(w.state.support, "branch");
  assert.equal(w.state.y, 76);
  frames(w, 110, { x: -1 });
  assert.equal(w.state.support, "leaf");
  assert.equal(createBruco().state.bites, 0);
});

test("main and preview render on the integer pixel grid", () => {
  let total = 0;
  const ctx = { fillRect(...p) { assert.ok(p.every(Number.isInteger)); total++; } };
  createBruco().draw(ctx, 1.3);
  drawBrucoPreview(ctx, 1.3);
  assert.ok(total > 1000);
});
