import test from "node:test";
import assert from "node:assert/strict";
import { createStanzaBuio, drawStanzaBuioPreview } from "../public/insect/stanza-buio.js";

const frame = 1 / 120;

function steer(a, b) {
  const x = b.x - a.x, y = b.y - a.y, n = Math.hypot(x, y) || 1;
  return { x: x / n, y: y / n };
}

function pulse(room, pressure, aim = steer(room.state.bat, room.state.fly)) {
  room.step(frame, { pressure, aim });
  room.step(frame);
}

function picture(room) {
  const points = [];
  const labels = [];
  room.draw({
    fillRect(...p) {
      assert.ok(p.every(Number.isInteger));
      points.push([this.fillStyle, ...p]);
    },
    fillText(label) { labels.push(label); },
  }, 1.21);
  return { points, labels };
}

function becomeFly(room) {
  pulse(room, 0.72);
  for (let i = 0; i < 180 && room.state.role === "bat"; i++)
    room.step(frame, steer(room.state.bat, room.state.fly));
  assert.equal(room.state.role, "fly");
}

test("analog sonar releases on trigger-up and the physical fly becomes visible only after a directional hit", () => {
  const wrong = createStanzaBuio(), near = createStanzaBuio(), far = createStanzaBuio();
  assert.ok(!picture(near).points.some(([ink]) => ink === "#ecc8aa"));
  wrong.step(frame, { pressure: 0.85, aim: { x: -1, y: 0 } });
  assert.equal(wrong.state.echoes.length, 0);
  wrong.step(frame);
  pulse(near, 0.3);
  pulse(far, 0.85);
  assert.ok(near.state.echoes[0].reach < far.state.echoes[0].reach);
  assert.ok(near.state.echoes[0].angle > far.state.echoes[0].angle);
  for (let i = 0; i < 50; i++) {
    wrong.step(frame);
    near.step(frame);
    far.step(frame);
  }
  assert.equal(wrong.state.fly.revealed, 0);
  assert.ok(far.state.fly.revealed > 0);
  assert.ok(picture(far).points.some(([ink]) => ink === "#ecc8aa"));
});

test("capture changes perspective without teleporting the shared room or replacing the playable target", () => {
  const room = createStanzaBuio();
  const originalFly = room.state.fly;
  const before = picture(room);
  becomeFly(room);
  assert.equal(room.state.fly, originalFly);
  assert.ok(room.state.effect);
  assert.ok(Math.hypot(room.state.fly.x - room.state.effect.x, room.state.fly.y - room.state.effect.y) < 27);
  const after = picture(room);
  assert.ok(before.labels.includes("PIPISTRELLO"));
  assert.ok(after.labels.includes("MOSCA"));
  assert.ok(after.labels.includes("ADESSO SEI LA MOSCA"));
  assert.notEqual(before.points[0][0], after.points[0][0]);
});

test("folding wings evades active enemy sonars by dropping to a surface; relaunch can return control to the bat", () => {
  const room = createStanzaBuio();
  const { state } = room;
  becomeFly(room);
  room.step(frame, { fix: true });
  const start = state.fly.y;
  let echoed = false;
  for (let i = 0; i < 230; i++) {
    room.step(frame);
    echoed ||= state.echoes.length > 0;
    assert.equal(state.fly.revealed, 0);
  }
  assert.ok(echoed);
  assert.equal(state.role, "fly");
  assert.ok(state.fly.y > start + 10);
  assert.ok(state.fly.perched && !state.fly.wings);
  assert.ok(picture(room).labels.includes("R1/Z: RIAPRI LE ALI"));
  room.step(frame, { fix: true });
  assert.equal(state.fly.wings, true);
  assert.equal(state.fly.perched, false);
  for (let i = 0; i < 900 && state.role === "fly"; i++) {
    room.step(frame, state.fly.revealed ? steer(state.fly, state.bat) : { y: -0.18 });
  }
  assert.equal(state.role, "bat");
  assert.ok(state.effect);
  assert.ok(state.handover > 1);
});

test("preview renders both perceptions as native integer pixels", () => {
  let total = 0;
  const ctx = { fillRect(...p) { assert.ok(p.every(Number.isInteger)); total++; } };
  drawStanzaBuioPreview(ctx, 1.24);
  assert.ok(total > 1000);
  let dark = total;
  drawStanzaBuioPreview(ctx, 3.74);
  assert.ok(total > dark + 1000);
});
