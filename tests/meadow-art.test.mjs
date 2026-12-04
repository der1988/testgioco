import test from "node:test";
import assert from "node:assert/strict";
import { drawGrasshopper, grasshopperPose } from "../public/insect/art.js";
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
      assert.deepEqual(newer.calls.slice(-(base.calls.length + 1), -1), base.calls);
      const tip = Math.min(...base.calls.map((pixel) => pixel[1]));
      assert.ok(Math.abs(newer.calls.at(-1)[1] - tip) <= 1);
    }
  }
});


test("surface shadow is anchored to the material and clipped to a shelf or enclosure edge", () => {
  const cases=[
    [{x:16, y:161, support:"floor", angle:0}, "y", [165,166], 10,310],
    [{x:14, y:94, support:"left", angle:Math.PI/2}, "x", [8,9], 9,165],
    [{x:306, y:94, support:"right", angle:-Math.PI/2}, "x", [310,311], 9,165],
    [{x:160, y:13, support:"ceiling", angle:Math.PI}, "y", [7,8], 10,310],
    [{x:41, y:122, support:"right", angle:-Math.PI/2, ledge:0}, "x", [45,46],120,125],
    [{x:47, y:129, support:"ceiling", angle:Math.PI, ledge:0}, "y", [123,124],45,110],
  ];
  for (const [support, axis, planes, lo, hi] of cases) {
    const ctx = pixelContext();
    drawMeadowHopper(ctx, {...support, facing:1},0,0);
    const marks = ctx.calls.filter(([, , , , c]) => ["#595f42","#505f43","#747a51","#75825b"].includes(c));
    assert.equal(marks.length,3);
    for(const [x,y,w,h] of marks){
      if(axis==="x") assert.ok(w===1 && planes.includes(x) && y>=lo && y+h<=hi);
      else assert.ok(h===1 && planes.includes(y) && x>=lo && x+w<=hi);
    }
  }
});

test("charging compresses the hopper at its feet and briefly marks the launch direction", () => {
  const hop = {x:146,y:161,support:"floor",angle:0,facing:1,aim:{x:.8,y:-.6}};
  const neutral = grasshopperPose({...hop,charge:0},0);
  const loaded = grasshopperPose({...hop,charge:.9},0);
  assert(loaded.compression<neutral.compression);
  assert(Math.abs(neutral.pixel(10,16)[1]+neutral.compression-loaded.pixel(10,18)[1]-loaded.compression)<1e-8);
  const paint=(state)=>{
    const ctx = pixelContext();
    drawMeadowHopper(ctx,state,0,0);
    return ctx.calls.filter(([, , , ,c])=>c==="#e8d9a2"||c==="#d5c795");
  };
  assert.deepEqual(paint({...hop,charge:0}),[]);
  assert.deepEqual(paint({...hop,charge:.9,support:undefined}),[]);
  const marks = paint({...hop,charge:.9});
  assert.equal(marks.length,2);
  assert(marks.every(([x,y])=>x>hop.x&&y<hop.y));
  const [short] = paint({...hop,charge:.9,lowJump:true});
  assert(short[0]<marks[0][0]);
});
