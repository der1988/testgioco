import test from "node:test";
import assert from "node:assert/strict";
import { createCollembolo, drawCollemboloPreview } from "../public/insect/collembolo.js";

const frame = 1 / 120;

function advance(room, predicate, input, cap = 600) {
  for (let i = 0; i < cap && !predicate(room.state); i++) room.step(frame, input);
  assert.ok(predicate(room.state));
}

test("holding pressure crouches without leaving the ground; the peak sets the jump on release", () => {
  const weak = createCollembolo(), strong = createCollembolo();
  for (const room of [weak, strong]) advance(room, (s) => s.x >= 90, { x: 1 });
  for (let i = 0; i < 10; i++) {
    weak.step(frame, { pressure: 0.19 });
    strong.step(frame, { pressure: i < 5 ? 0.86 : 0.5 });
  }
  assert.equal(weak.state.charge, 0.19);
  assert.equal(strong.state.charge, 0.86);
  assert.notEqual(weak.state.contact, null);
  assert.notEqual(strong.state.contact, null);
  for (const room of [weak, strong]) room.step(frame);
  assert.equal(weak.state.contact, null);
  assert.equal(strong.state.contact, null);
  assert.ok(strong.state.vy < weak.state.vy - 100);
  assert.ok(Math.abs(strong.state.vx) < 0.001);
  assert.equal(strong.state.charge, 0);
});

test("crawling onto the sloped facing establishes contact and launches distinctly outward", () => {
  const room = createCollembolo();
  advance(room, (s) => s.x > 128, { x: 1 });
  assert.equal(room.state.contact, 5);
  assert.ok(room.state.y < 130);
  room.step(frame, { pressure: 0.7 });
  const start = { x: room.state.x, y: room.state.y };
  room.step(frame);
  assert.equal(room.state.contact, null);
  assert.ok(room.state.vx < -140 && room.state.vy < -60);
  assert.ok(room.state.x < start.x && room.state.y < start.y);
  assert.equal(room.state.launches.length, 1);
  advance(room, (s) => s.contact !== null, {});
  assert.ok(room.state.y > start.y);
  assert.ok(room.state.x >= 8 && room.state.x <= 312);
});

test("digital hold acts as a progressive trigger, and releasing in midair cannot double jump", () => {
  const room = createCollembolo();
  for (let i = 0; i < 48; i++) room.step(frame, { action: true });
  assert.ok(room.state.charge > 0.7);
  room.step(frame);
  const count = room.state.launches.length;
  assert.equal(count, 1);
  for (let i = 0; i < 8; i++) room.step(frame, { action: true });
  assert.equal(room.state.contact, null);
  const previous = room.state.vy;
  room.step(frame);
  assert.ok(room.state.vy > previous);
  assert.equal(room.state.launches.length, count);
});

test("native integer pixel safari renders an animation as well as a playable view", () => {
  let total = 0;
  const ctx = { fillRect(...p) { assert.ok(p.every(Number.isInteger)); total++; } };
  const room = createCollembolo();
  room.draw(ctx, 1.3);
  assert.ok(total > 1800);
  const old = total;
  drawCollemboloPreview(ctx, 1.6);
  assert.ok(total > old + 1800);
});
