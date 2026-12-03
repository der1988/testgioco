import test from "node:test";
import assert from "node:assert/strict";
import { createPipistrello, drawPipistrelloPreview } from "../public/insect/pipistrello.js";

const frame = 1 / 120;

test("echo travels toward the last independent aim, not the flight direction", () => {
  const { state, step } = createPipistrello();
  for (let i = 0; i < 24; i++)
    step(frame, { x: -1, aim: { x: 0, y: 1 }, pressure: 0.3 });
  assert.equal(state.echoes.length, 0);
  assert.ok(state.x < 143 && state.facing < 0);
  const releaseX = state.x;
  step(frame, { x: -1 });
  assert.equal(state.echoes.length, 1);
  assert.deepEqual(state.echoes[0].direction, { x: 0, y: 1 });
  assert.equal(state.echoes[0].power, 0.3);
  assert.equal(state.echoes[0].x, releaseX);
  assert.ok(state.x < releaseX);
  for (let i = 0; i < 130; i++) step(frame);
  assert.equal(state.echoes.length, 0);
});

test("analog trigger peak controls distance and angle; digital duration substitutes for pressure", () => {
  const low = createPipistrello(), high = createPipistrello();
  low.step(frame, { pressure: 0.24 });
  high.step(frame, { pressure: 0.86 });
  high.step(frame, { pressure: 0.4 });
  low.step(frame); high.step(frame);
  assert.equal(high.state.echoes[0].power, 0.86);
  assert.ok(low.state.echoes[0].reach < high.state.echoes[0].reach);
  assert.ok(low.state.echoes[0].halfAngle > high.state.echoes[0].halfAngle);

  const short = createPipistrello(), long = createPipistrello();
  short.step(frame, { action: true });
  for (let i = 0; i < 71; i++) long.step(frame, { action: true });
  short.step(frame); long.step(frame);
  assert.ok(short.state.echoes[0].reach < long.state.echoes[0].reach);
  assert.equal(long.state.echoes[0].power, 1);
});

test("flying into the roof stays within the attic and render uses integer pixels", () => {
  const bat = createPipistrello();
  for (let i = 0; i < 800; i++) bat.step(frame, { x: 1, y: -1 });
  assert.ok(bat.state.x <= 297);
  assert.ok(bat.state.y >= 120);
  let pixels = 0;
  const ctx = { fillRect(...p) { assert.ok(p.every(Number.isInteger)); pixels++; } };
  bat.draw(ctx, 3.2);
  assert.ok(pixels > 600);
  drawPipistrelloPreview(ctx, 3.2);
  assert.ok(pixels > 1200);
});
