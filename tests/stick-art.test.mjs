import test from "node:test";
import assert from "node:assert/strict";
import { drawStickRoom, drawStickAnimal, drawStickRoomPreview } from "../public/insect/stick-art.js";
import { branches, stickWorld } from "../public/insect/simulation.js";

const raster = () => ({
  pixels: new Map(),
  fillRect(x, y, w, h) {
    assert([x, y, w, h].every(Number.isInteger));
    assert(w > 0 && h > 0 && x >= 0 && x + w <= 320 && y >= 0 && y + h <= 180);
    this.pixels.set([x, y, w, h].join(","), this.fillStyle);
  },
});
test("painted stick branches run along the precise camouflage lines", () => {
  const ctx = raster();
  drawStickRoom(ctx, 1);
  for (const [k, [x, y, X, Y]] of branches.entries()) {
    const f = .42;
    const px = Math.round(x + (X - x) * f), py = Math.round(y + (Y - y) * f);
    const marks = [...ctx.pixels].filter(([key, color]) => {
      const [u,v] = key.split(",").map(Number);
      return Math.hypot(u-px,v-py)<=2 &&
        [["#5d6543","#4c513b"],["#796f4b","#5a5338"],["#586244","#454f38"]][k].includes(color);
    });
    assert(marks.length > 0);
    const g = stickWorld();
    Object.assign(g.state,{x:x+(X-x)*f,y:y+(Y-y)*f,angle:Math.atan2(Y-y,X-x)});
    g.step(1/120,{x:0,y:0});
    assert(g.state.camouflaged);
  }
  drawStickRoomPreview(raster(), 2);
});
test("idle redraw holds the legs; gait animates only during movement", () => {
  function pose(options,t) {
    const ctx = raster();
    drawStickAnimal(ctx, {x:160,y:90,angle:0,...options},t);
    return ctx.pixels;
  }
  assert.deepEqual(pose({stride:2},1),pose({stride:4},1));
  assert.notDeepEqual(pose({stride:2},0),pose({stride:2},1));
  assert.notDeepEqual(pose({stride:2,walking:true},1),pose({stride:4,walking:true},1));
  assert.notDeepEqual(pose({},1),pose({camouflaged:true},1));
});
