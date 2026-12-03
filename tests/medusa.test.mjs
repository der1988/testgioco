import test from "node:test";
import assert from "node:assert/strict";
import { createMedusa, drawMedusaPreview } from "../public/insect/medusa.js";

function advance(room, seconds, input) {
  for (let i = 0; i < Math.round(60 * seconds); i++) room.step(1 / 60, input);
}

test("medusa proportional squeeze does not propel until the bell opens", () => {
  const full = createMedusa(), half = createMedusa();
  advance(full, 0.6, { pressure: 1 });
  advance(half, 0.6, { pressure: 0.5 });
  assert.ok(full.state.squeeze > 0.9);
  assert.ok(Math.abs(full.state.squeeze - half.state.squeeze * 2) < 1e-10);
  assert.ok(full.state.vy > 0);
  assert.ok(Math.abs(full.state.vy - half.state.vy) < 1e-10);
  advance(full, 0.2, { pressure: 0 });
  advance(half, 0.2, { pressure: 0 });
  assert.ok(full.state.vy < half.state.vy - 25);
  assert.ok(full.state.wake.length > 0);
});

test("medusa aims gradually, drifts without input and gains distance from timed strokes", () => {
  const room = createMedusa();
  const idle = createMedusa();
  advance(idle, 1, {});
  assert.notEqual(idle.state.x, 144);
  assert.ok(idle.state.y > 110);
  advance(room, 0.2, { x: 1, pressure: 1 });
  assert.ok(room.state.nx > 0 && room.state.nx < 0.9);
  advance(room, 0.5, { x: 1, pressure: 1 });
  advance(room, 0.3, { x: 1, pressure: 0 });
  assert.ok(room.state.x > idle.state.x + 8);
  assert.ok(room.state.vx > 30);
});

test("medusa preview uses a pixel lattice", () => {
  let writes = 0;
  drawMedusaPreview({ fillRect(...p) { assert.ok(p.every(Number.isInteger)); writes++; } }, 1.2);
  assert.ok(writes > 250);
});
