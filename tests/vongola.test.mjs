import { test } from "node:test";
import assert from "node:assert/strict";
import { createVongola, drawVongolaPreview } from "../public/insect/vongola.js";

const frames = (world, n, input = {}) => {
  for (let i = 0; i < n; i++) world.step(1 / 60, input);
};

test("analog pressure controls valve aperture and clean water intake is visible", () => {
  const w = createVongola();
  frames(w, 130, { pressure: 0.32 });
  assert.ok(w.state.opening > 0.31 && w.state.opening < 0.33);
  assert.ok(w.state.intake > 0.2 && w.state.filteredPulse > 0.35);
  frames(w, 105, { pressure: 0.75 });
  assert.ok(w.state.opening > 0.74 && w.state.opening < 0.76);
  assert.equal(w.state.sand, 0);
});

test("staying open in a sandy pulse clogs the clam, closing expels it", () => {
  const w = createVongola(), calm = createVongola();
  frames(w, 485, { action: true });
  frames(calm, 485);
  assert.ok(w.state.sand > 0.9);
  assert.ok(w.state.clog > 0.55);
  assert.equal(calm.state.clog, 0);
  frames(w, 40);
  assert.ok(w.state.opening < 0.03);
  assert.ok(w.state.expelled > 0.2);
  frames(w, 160);
  assert.equal(w.state.clog, 0);
});

test("both vongola views draw on integer pixels", () => {
  let total = 0;
  const g = { fillRect(...p) { assert.ok(p.every(Number.isInteger)); total++; } };
  createVongola().draw(g, 1);
  drawVongolaPreview(g, 1);
  assert.ok(total > 1000);
});
