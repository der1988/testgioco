import test from "node:test";
import assert from "node:assert/strict";
import { createLarvaLuminosa, drawLarvaLuminosaPreview } from "../public/insect/larva-luminosa.js";

function play(room, seconds, input = {}) {
  for (let n = 0; n < Math.round(120 * seconds); n++) room.step(1/120, input);
}

test("horizontal input selects one filament; analog pressures pay it out and reel it at proportional rates", () => {
  const full = createLarvaLuminosa(), half = createLarvaLuminosa();
  play(full, .14, { x: 1 });
  play(half, .14, { x: 1 });
  assert.equal(full.state.selected, 3);
  assert.equal(half.state.selected, 3);
  const old = full.state.filaments.map((f) => f.length);
  play(full, .5, { pressure: 1 });
  play(half, .5, { pressure: .5 });
  const a = full.state.filaments.map((f) => f.length - old[f.i]);
  const b = half.state.filaments.map((f) => f.length - old[f.i]);
  assert.ok(Math.abs(a[3] - 26.5) < 1e-8);
  assert.ok(Math.abs(a[3] - b[3] * 2) < 1e-8);
  assert.ok(a.every((d, i) => i === 3 || d === 0));
  const before = full.state.filaments[3].length;
  play(full, .2, { secondary: .5 });
  assert.ok(Math.abs(before - full.state.filaments[3].length - 6.3) < 1e-8);
});

test("extended filament bends a free fly's path before it reaches the droplet", () => {
  const dark = createLarvaLuminosa(), lowered = createLarvaLuminosa();
  play(dark, 1.53);
  play(lowered, 1.53, { pressure: 1 });
  const a = dark.state.flies[2], b = lowered.state.flies[2];
  assert.equal(a.caught, null);
  assert.equal(b.caught, null);
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 10);
});

test("flies can be caught, hauled up by reeling and manually released to fly away", () => {
  const room = createLarvaLuminosa();
  play(room, 1.75, { pressure: 1 });
  play(room, 1.35);
  const selected = room.state.filaments[2];
  assert.notEqual(selected.caught, null);
  const fly = room.state.flies[selected.caught];
  const before = fly.y;
  play(room, .56, { secondary: 1 });
  assert.ok(fly.y < before - 30);
  assert.equal(fly.caught, selected.i);
  const start = fly.x;
  play(room, .3, { fix: true });
  assert.equal(selected.caught, null);
  assert.equal(fly.caught, null);
  assert.ok(fly.avoid > 1);
  assert.ok(Math.abs(fly.x - start) > 5);
});

test("cave scene and glows stay on the native pixel grid", () => {
  let pixels = 0;
  const g = {
    save() {}, restore() {},
    fillRect(...p) { assert.ok(p.every(Number.isInteger)); pixels++; },
  };
  createLarvaLuminosa().draw(g, 1);
  drawLarvaLuminosaPreview(g, 1.7);
  assert.ok(pixels > 3000);
});
