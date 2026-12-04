import test from "node:test";
import assert from "node:assert/strict";
import { createGerride, drawGerridePreview } from "../public/insect/gerride.js";

test("the gerride rests, rows in two axes, and keeps gliding after release", () => {
  const { state, step } = createGerride();
  step(1 / 60, {});
  assert.deepEqual([state.x, state.y, state.rings.length], [152, 78, 0]);
  const start = [state.x, state.y];
  for (let i = 0; i < 12; i++) step(1 / 60, { x: 0.6, y: -0.8 });
  assert.ok(state.x > start[0]);
  assert.ok(state.y < start[1]);
  const [x, y, speed, age] = [state.x, state.y, Math.hypot(state.vx, state.vy), state.rings[0].age];
  for (let i = 0; i < 10; i++) step(1 / 60, {});
  assert.ok(state.x > x && state.y < y);
  assert.ok(Math.hypot(state.vx, state.vy) < speed);
  assert.ok(state.rings.every((ring) => ring.age > age));
  for (let i = 0; i < 120; i++) step(1 / 60, {});
  assert.equal(state.rings.length, 0);
});

test("pressing action adds one stronger stroke; holding the input does not auto-fire", () => {
  const { state, step } = createGerride();
  const ordinary = createGerride();
  step(1 / 60, { x: 1, action: true });
  ordinary.step(1 / 60, { x: 1 });
  assert.ok(state.vx > ordinary.state.vx * 2);
  assert.equal(state.rings.length, 2);
  assert.ok(state.rings.every((ring) => ring.burst));
  for (let i = 0; i < 30; i++) step(1 / 60, { action: true });
  assert.equal(state.rings.length, 2);
  step(1 / 60, {});
  step(1 / 60, { action: true });
  assert.equal(state.rings.length, 4);
});

test("a rock deflects the gerride and the bank bounds its movement", () => {
  const { state, step } = createGerride();
  Object.assign(state, { x: 200, y: 57, vx: 90, angle: 0 });
  for (let i = 0; i < 10; i++) step(1 / 60, {});
  assert.ok(state.x <= 207.001);
  assert.ok(state.vx < 0);
  for (let i = 0; i < 600; i++) {
    step(1 / 60, { x: 1, y: -1 });
    assert.ok(Math.hypot((state.x - 160) / 141, (state.y - 90) / 71) < 1.00001);
  }
});

test("the habitat and its preview only paint integer pixel coordinates", () => {
  let pixels = 0;
  const ctx = {
    fillRect(...coordinates) {
      assert.ok(coordinates.every(Number.isInteger));
      pixels++;
    },
  };
  const habitat = createGerride();
  habitat.step(1 / 60, { action: true });
  habitat.draw(ctx, 10.1);
  assert.ok(pixels > 1000);
  const old = pixels;
  drawGerridePreview(ctx, 1.25);
  assert.ok(pixels > old + 1000);
});

test("one stroke leaves fading wake segments while the skater coasts", () => {
  const g=createGerride();
  g.step(.016,{action:true});
  const first=g.state.wake[0];
  assert.ok(first&&g.state.rings.length===2);
  for(let n=0;n<12;n++)g.step(.016,{});
  assert.equal(g.state.rings.length,2);
  assert.ok(g.state.wake.length>2);
  assert.notEqual(g.state.wake.at(-1).x,first.x);
  for(let n=0;n<155;n++)g.step(.016,{});
  assert.equal(g.state.wake.length,0);
});
