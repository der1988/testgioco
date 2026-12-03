import test from "node:test";
import assert from "node:assert/strict";
import { createFarfalla, drawFarfallaPreview } from "../public/insect/farfalla.js";

const frame = 1 / 120;

test("one action edge gives two separate wingbeats, and holding does not repeat", () => {
  const { state, step } = createFarfalla();
  step(frame, { action: true });
  assert.equal(state.pendingBeat, 0.19);
  assert.ok(state.vy < -30);
  for (let i = 0; i < 21; i++) step(frame, { action: true });
  const firstFade = state.vy;
  assert.ok(state.pendingBeat > 0);
  for (let i = 0; i < 2; i++) step(frame, { action: true });
  assert.equal(state.pendingBeat, null);
  assert.ok(state.vy < firstFade - 35);
  for (let i = 0; i < 80; i++) step(frame, { action: true });
  assert.equal(state.pendingBeat, null);
  assert.equal(state.flap, 0);
  step(frame, {});
  step(frame, { action: true });
  assert.notEqual(state.pendingBeat, null);
});

test("release glides under gravity; steering up extends the glide without giving powered lift", () => {
  const relaxed = createFarfalla(), gliding = createFarfalla(), diving = createFarfalla();
  const origin = { x: relaxed.state.x, y: relaxed.state.y };
  for (let i = 0; i < 60; i++) {
    relaxed.step(frame);
    gliding.step(frame, { y: -1 });
    diving.step(frame, { y: 1 });
  }
  assert.ok(relaxed.state.x > origin.x);
  assert.ok(gliding.state.y > origin.y);
  assert.ok(gliding.state.y < relaxed.state.y);
  assert.ok(relaxed.state.y < diving.state.y);
});

test("the moving air column can raise the butterfly without pressing action", () => {
  const calm = createFarfalla(), gust = createFarfalla();
  Object.assign(calm.state, { x: 65, y: 99, vx: 0, vy: 0, clock: 1.3 });
  Object.assign(gust.state, { x: 211, y: 99, vx: 0, vy: 0, clock: 1.3 });
  for (let i = 0; i < 32; i++) {
    calm.step(frame);
    gust.step(frame);
  }
  assert.ok(calm.state.y > 99 && calm.state.vy > 0);
  assert.ok(gust.state.y < 99 && gust.state.vy < 0);
  assert.equal(gust.state.pendingBeat, null);
  assert.equal(gust.state.flap, 0);
});

test("ground contact ends the glide and a button press takes off from the perch", () => {
  const { state, step } = createFarfalla();
  for (let i = 0; i < 350; i++) step(frame, { x: -1, y: 1 });
  assert.ok(state.grounded);
  assert.deepEqual([state.y, state.vy], [157, 0]);
  step(frame, { action: true, x: -1 });
  assert.equal(state.grounded, false);
  assert.ok(state.y < 157 && state.facing === -1);
});

test("scene and tile preview paint integer pixel coordinates", () => {
  let pixels = 0;
  const ctx = {
    fillRect(...coordinates) {
      assert.ok(coordinates.every(Number.isInteger));
      pixels++;
    },
  };
  const habitat = createFarfalla();
  habitat.step(frame, { action: true });
  habitat.draw(ctx, 10.1);
  assert.ok(pixels > 1000);
  const old = pixels;
  drawFarfallaPreview(ctx, 1.05);
  assert.ok(pixels > old + 1000);
});
