import test from "node:test";
import assert from "node:assert/strict";
import { drawFlyAnimal, drawFlyRoom, drawFlyRoomPreview } from "../public/insect/fly-art.js";

function recorder() {
  const calls = [];
  return {
    calls, save() {}, restore() {},
    fillRect(...p) {
      assert.ok(p.every(Number.isInteger));
      calls.push([this.fillStyle, ...p]);
    },
  };
}

test("fly altitude lifts the animal, never its ground shadow", () => {
  const ctx = recorder();
  drawFlyAnimal(ctx, { x: 83, y: 120, z: 40, angle: 0, wings: true }, 0.3);
  assert.deepEqual(ctx.calls[0], ["#a5ac82", 80, 120, 7, 1]);
  assert.ok(ctx.calls.slice(1).every(([, , y]) => y >= 72 && y <= 90));
});

test("folded wings, flapping, walking, and grooming remain visibly distinct", () => {
  const state = { x: 72, y: 118, z: 0, angle: 0, vx: 0, vy: 0 };
  const draws = [
    state, { ...state, wings: true }, { ...state, vx: 25 }, { ...state, grooming: true },
  ].map((s) => {
    const ctx = recorder();
    drawFlyAnimal(ctx, s, 0.29);
    return JSON.stringify(ctx.calls);
  });
  assert.equal(new Set(draws).size, 4);
});

test("fly room light changes across frames but the floor and framing stay fixed", () => {
  const a = recorder(), b = recorder(), preview = recorder();
  drawFlyRoom(a, 0);
  drawFlyRoom(b, 1.7);
  drawFlyRoomPreview(preview, 1.7);
  assert.deepEqual(a.calls.slice(0, 100), b.calls.slice(0, 100));
  assert.notDeepEqual(a.calls, b.calls);
  assert.deepEqual(preview.calls.slice(0, b.calls.length), b.calls);
  assert.ok(preview.calls.length > b.calls.length);
});

const legPixels = draw => draw.calls.filter(([ink]) =>
  ink === "#647052" || ink === "#404b39");

test("all three pairs hang below the fly in every heading, including when it reverses", () => {
  for (let i = 0; i < 16; i++) {
    const ctx = recorder();
    drawFlyAnimal(ctx, { x: 83, y: 120, z: 40, angle: i * Math.PI / 8, wings: true }, .3);
    const legs = legPixels(ctx);
    for (const color of ["#647052", "#404b39"]) {
      const side = legs.filter(([ink]) => ink === color);
      assert(side.length > 12);
      assert(Math.max(...side.map(([, , y]) => y)) >= 86, "both sides reach toward the floor");
      assert(Math.min(...side.map(([, , y]) => y)) >= 79, "no legs fan out above the thorax");
    }
  }
});

test("R2 folds three pairs of legs visibly without changing the wing animation", () => {
  for (const angle of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const out = recorder(), inwards = recorder();
    const state = { x: 83, y: 120, z: 40, angle, wings: true };
    drawFlyAnimal(out, { ...state, tuck: 0 }, 0.3);
    drawFlyAnimal(inwards, { ...state, tuck: 1 }, 0.3);
    const reach = draw => Math.max(...legPixels(draw).map(([, , y]) => y));
    assert(reach(out) >= reach(inwards) + 3);
    const wing = draw => draw.calls.filter(([ink]) => ink === "#e5e6bf");
    assert.deepEqual(wing(out), wing(inwards));
  }
});
