import test from "node:test";
import assert from "node:assert/strict";
import { createRana, drawRanaPreview, ranaPose } from "../public/insect/rana.js";

function advance(room, seconds, input = {}) {
  for (let i = 0; i < Math.round(seconds * 60); i++) room.step(1 / 60, input);
}

function land(room) {
  room.step(1 / 60, {});
  assert.equal(room.state.airborne, true);
  for (let i = 0; i < 120 && room.state.airborne; i++) room.step(1 / 60, {});
  assert.equal(room.state.airborne, false);
  assert.equal(room.state.z, 0);
}

test("hold charges without jumping and release yields a longer, higher ballistic hop", () => {
  const short = createRana(), long = createRana();
  let distances = [], heights = [];
  for (const [room, hold] of [[short, 0.1], [long, 0.6]]) {
    advance(room, hold, { x: 1, action: true });
    assert.equal(room.state.airborne, false);
    assert.equal(room.state.x, 72);
    assert.ok(room.state.charge > 0);
    room.step(1 / 60, {});
    assert.ok(room.state.vx > 0 && room.state.vz > 0);
    let height = 0;
    for (let i = 0; i < 120 && room.state.airborne; i++) {
      height = Math.max(height, room.state.z);
      room.step(1 / 60, {});
    }
    assert.equal(room.state.z, 0);
    assert.equal(room.state.charging, false);
    distances.push(room.state.x - 72);
    heights.push(height);
  }
  assert.ok(distances[1] > distances[0] * 2);
  assert.ok(heights[1] > heights[0] + 8);
});

test("raised frog has an independent, moving shadow on the unraised ground plane", () => {
  const room = createRana();
  advance(room, 0.55, { x: 1, y: 0.15, action: true });
  const start = ranaPose(room.state);
  advance(room, 0.3);
  assert.ok(room.state.z > 20);
  const pose = ranaPose(room.state);
  assert.ok(pose.shadow.x > start.shadow.x && pose.shadow.y > start.shadow.y);
  assert.equal(pose.shadow.y, Math.round(room.state.y));
  assert.equal(pose.body.y, Math.round(room.state.y - room.state.z));
  const shadowRows = [];
  const ctx = { fillRect(x, y, w, h) {
    if (this.fillStyle === "#3d6259") shadowRows.push({ x, y, w, h });
  } };
  room.draw(ctx, 1);
  assert.ok(shadowRows.some(({ x, y, w }) => y === pose.shadow.y && x + (w - 1) / 2 === pose.shadow.x));
  assert.ok(!shadowRows.some(({ y }) => Math.abs(y - pose.body.y) < 3));
});

test("landing on a lily pad tips it, while water landings splash and permit another jump", () => {
  const padRoom = createRana(), waterRoom = createRana();
  advance(padRoom, 0.6, { action: true, x: 1, y: 0.04 });
  land(padRoom);
  assert.equal(padRoom.state.support, 2);
  assert.ok(padRoom.pads[2].speed > 10);
  advance(padRoom, 0.14);
  assert.ok(padRoom.pads[2].tilt > 1);
  assert.equal(padRoom.ripples.some(({ strong }) => strong), false);

  advance(waterRoom, 0.1, { action: true, x: 1 });
  land(waterRoom);
  assert.equal(waterRoom.state.support, -1);
  assert.equal(waterRoom.ripples.some(({ strong }) => strong), true);
  advance(waterRoom, 1.3);
  assert.equal(waterRoom.ripples.length, 0);
  advance(waterRoom, 0.2, { action: true, aim: { x: 0, y: -1 } });
  waterRoom.step(1 / 60, {});
  assert.ok(waterRoom.state.airborne && waterRoom.state.vy < 0);
});

test("animated frog preview draws the pond and sprite using integer pixel primitives", () => {
  let pixelWrites = 0;
  const ctx = { fillRect(...args) {
    assert.ok(args.every(Number.isInteger));
    pixelWrites++;
  } };
  drawRanaPreview(ctx, 1.0);
  assert.ok(pixelWrites > 1000);
});
