import test from "node:test";
import assert from "node:assert/strict";
import { drawGrasshopper } from "../public/insect/art.js";
import {
  drawMeadowRoom, drawMeadowLedge, drawMeadowForeground, drawMeadowHopper,
} from "../public/insect/meadow-art.js";
import { grassPatches, hopperBounds, ledges, ledgeHeight } from "../public/insect/jump.js";

function pixelContext() {
  const calls = [];
  return {
    calls,
    fillRect(...p) { calls.push([...p, this.fillStyle]); },
    save() {}, restore() {}, translate() {}, rotate() {}, scale() {},
  };
}

test("all refreshed ledge pixels occupy exactly the shared collision rectangles", () => {
  for (const [x, y, w] of ledges) {
    const ctx = pixelContext();
    drawMeadowLedge(ctx, { x, y, w, h: ledgeHeight }, 3.14);
    const occupied = new Set();
    for (const [px, py, width, height] of ctx.calls) {
      assert.ok([px, py, width, height].every(Number.isInteger));
      assert.ok(px >= x && px + width <= x + w && py >= y && py + height <= y + ledgeHeight);
      for (let a = px; a < px + width; a++) for (let b = py; b < py + height; b++)
        occupied.add(`${a},${b}`);
    }
    assert.equal(occupied.size, w * ledgeHeight);
  }
});

test("backdrop is native pixel art; supplemental foreground never hides the insect", () => {
  const ctx = pixelContext();
  drawMeadowRoom(ctx, 3.14);
  assert.ok(ctx.calls.length > 800);
  assert.ok(ctx.calls.every((call) => call.slice(0, 4).every(Number.isInteger)));
  assert.ok(ctx.calls.some(([x, y, w]) => x === hopperBounds.left && y === hopperBounds.floor &&
    w === hopperBounds.right - hopperBounds.left));
  ctx.calls.length = 0;
  drawMeadowForeground(ctx, 3.14);
  assert.ok(ctx.calls.length > 18);
  for (const [x, y, w] of ctx.calls) {
    assert.ok(y > hopperBounds.floor);
    assert.ok(grassPatches.some(([left, right]) => x >= left && x + w <= right));
  }
});

test("antenna microanimation adds one pixel without changing any sprite or foot pixel", () => {
  for (const [support, angle] of [["floor", 0], ["left", Math.PI / 2], ["ceiling", Math.PI], ["right", -Math.PI / 2], [undefined, 0.3]]) {
    for (const charge of [0, 0.5]) {
      const pose = { x: 97, y: 48, support, angle, charge, facing: -1 };
      const base = pixelContext(), newer = pixelContext();
      drawGrasshopper(base, pose, 0.3);
      drawMeadowHopper(newer, pose, 0.3, 1.4);
      assert.deepEqual(newer.calls.slice(0, -1), base.calls);
      const tip = Math.min(...base.calls.map((pixel) => pixel[1]));
      assert.ok(Math.abs(newer.calls.at(-1)[1] - tip) <= 1);
    }
  }
});
