import { test } from "node:test";
import assert from "node:assert/strict";
import { drawBeetleRoom, drawBeetleRoomPreview } from "../public/insect/beetle-art.js";
import { beetleArena } from "../public/insect/nature.js";

const capture = () => ({
  calls: [],
  fillRect(...p) {
    assert.ok(p.every(Number.isInteger));
    assert.ok(p[2] > 0 && p[3] > 0);
    this.calls.push([this.fillStyle, ...p]);
  },
});

test("beetle habitat paints integer pixels without mutating the arena", () => {
  const g = capture(), world = beetleArena();
  const before = JSON.stringify(world);
  drawBeetleRoom(g, 1.4, world);
  assert.equal(JSON.stringify(world), before);
  assert.ok(g.calls.length > 1000);
  assert.ok(g.calls.some(([ink]) => ink === "#4d6251"));
  assert.ok(g.calls.some(([ink]) => ink === "#855d48"));
  const preview = capture();
  drawBeetleRoomPreview(preview, 1.4);
  assert.ok(preview.calls.length > 1000);
});

test("ball altitude moves the shell upward and leaves its shadow on the ground", () => {
  const g = capture(), world = beetleArena();
  world.ball.z = 12;
  world.crumbs[0].collected = true;
  drawBeetleRoom(g, 0, world);
  assert.ok(g.calls.some(([ink, x, y, w]) =>
    ink === "#5c432e" && x === world.ball.x - world.ball.radius &&
    y === world.ball.y - 12 && w === world.ball.radius * 2 + 1));
  assert.ok(g.calls.some(([ink, , y]) => ink === "#aa946e" && y === world.ball.y + 3));
  assert.equal(g.calls.filter(([ink]) => ink === "#8d5f3f").length, 17);
});
