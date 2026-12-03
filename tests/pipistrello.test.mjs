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
  for (let i = 0; i < 950; i++) bat.step(frame, { x: 1, y: -1 });
  assert.equal(bat.state.x, 542);
  assert.ok(bat.state.y >= 140);
  assert.ok(bat.state.camera.x > 220);
  assert.ok(bat.state.camera.y > 44);
  let pixels = 0;
  const ctx = { fillRect(...p) { assert.ok(p.every(Number.isInteger)); pixels++; } };
  bat.draw(ctx, 3.2);
  assert.ok(pixels > 450);
  drawPipistrelloPreview(ctx, 3.2);
  assert.ok(pixels > 900);
});

function arrange(origin, target) {
  const room = createPipistrello();
  Object.assign(room.state, origin);
  const mosquito = room.state.mosquitoes[0];
  Object.assign(mosquito, {
    x: target.x, y: target.y, homeX: target.x, homeY: target.y,
  });
  return { room, mosquito };
}

function emit(room, pressure, aim = { x: 1, y: 0 }) {
  room.step(frame, { pressure, aim });
  room.step(frame);
}

function picture(room) {
  const colors = new Map();
  const ctx = {
    fillRect(...p) {
      assert.ok(p.every(Number.isInteger));
      const prev = colors.get(this.fillStyle) ?? [];
      prev.push(p);
      colors.set(this.fillStyle, prev);
    },
  };
  room.draw(ctx, 10.1);
  return colors;
}

test("only correctly aimed echoes reveal mosquitoes; analog strength extends detection range", () => {
  const origin = { x: 117, y: 145 };
  const target = { x: 242, y: 145 };
  const near = arrange(origin, { x: 170, y: 145 });
  const soft = arrange(origin, target);
  const strong = arrange(origin, target);
  const wrong = arrange(origin, target);
  assert.ok(!picture(strong.room).has("#e6c6a9"));
  emit(near.room, 0.2);
  emit(soft.room, 0.2);
  emit(strong.room, 0.9);
  emit(wrong.room, 0.9, { x: -1, y: 0 });
  for (let i = 0; i < 68; i++) {
    for (const { room } of [near, soft, strong, wrong]) room.step(frame);
  }
  assert.ok(near.mosquito.revealed > 0);
  assert.equal(soft.mosquito.revealed, 0);
  assert.equal(wrong.mosquito.revealed, 0);
  assert.ok(strong.mosquito.revealed > 0);
  assert.ok(picture(strong.room).has("#e6c6a9"));
  for (let i = 0; i < 360; i++) strong.room.step(frame);
  assert.equal(strong.mosquito.revealed, 0);
  assert.ok(!picture(strong.room).has("#e6c6a9"));
});

test("hidden mosquitoes cannot be caught; revealed ones show feedback and return quietly", () => {
  const hidden = arrange({ x: 143, y: 147 }, { x: 144, y: 141 });
  hidden.room.step(frame);
  assert.ok(Math.hypot(hidden.room.state.x - hidden.mosquito.x, hidden.room.state.y - hidden.mosquito.y) < 7.5);
  assert.equal(hidden.mosquito.respawn, 0);
  assert.equal(hidden.room.state.catches.length, 0);

  const { room, mosquito } = arrange({ x: 117, y: 145 }, { x: 174, y: 145 });
  emit(room, 0.22, { x: 1, y: 0 });
  for (let i = 0; i < 180 && !mosquito.respawn; i++) {
    const dx = mosquito.x - room.state.x;
    const dy = mosquito.y - room.state.y;
    const n = Math.hypot(dx, dy) || 1;
    room.step(frame, { x: dx / n, y: dy / n });
  }
  assert.ok(mosquito.respawn > 1);
  assert.equal(mosquito.revealed, 0);
  assert.equal(room.state.catches.length, 1);
  assert.ok(picture(room).has("#eed6ac"));
  for (let i = 0; i < 300; i++) room.step(frame);
  assert.equal(mosquito.respawn, 0);
  assert.equal(mosquito.revealed, 0);
  assert.equal(mosquito.returnCount, 1);
  assert.equal(room.state.catches.length, 0);
});

test("scaled-down player silhouette spans at most eleven native pixels", () => {
  const room = createPipistrello();
  const colors = picture(room);
  const pixels = ["#9a89a0", "#68617b", "#81738c", "#796c86", "#625a73", "#b8a4b9", "#e1cdaa"]
    .flatMap((color) => colors.get(color) ?? []);
  const spread = Math.max(...pixels.map(([x, , w]) => x + w)) - Math.min(...pixels.map(([x]) => x));
  assert.equal(spread, 11);
});
