import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

test("right-stick map movement, marker targeting and the pixel arrow and automatic menus", async () => {
  const vite = await createServer({ server: { middlewareMode: true, hmr: false } });
  try {
    const { advanceMapCursor, mapTarget, drawMapCursor, mapChromeHidden, mapStickActive } = await vite.ssrLoadModule("/src/lab-pointer.ts");
    const start = { x: 240, y: 135 }, dt = .05;
    assert.deepEqual(advanceMapCursor(start, .08, .08, dt), start);
    const shallow = advanceMapCursor(start, .42, 0, dt);
    const full = advanceMapCursor(start, 1, 0, dt);
    assert.ok(start.x < shallow.x && shallow.x < full.x && shallow.y === start.y);
    const cross = advanceMapCursor(start, 1, 1, dt);
    assert.ok(Math.abs(Math.hypot(cross.x - 240, cross.y - 135) - (full.x - 240)) < 1e-8);
    assert.deepEqual(advanceMapCursor({ x: 476, y: 266 }, 1, 1, dt), { x: 480, y: 270 });
    assert.deepEqual(advanceMapCursor({ x: 3, y: 2 }, -1, -1, dt), { x: 0, y: 0 });

    assert.equal(mapStickActive(.10,.10),false);
    assert.equal(mapStickActive(.14,.14),true);
    assert.equal(mapStickActive(1,0),true); // active even when the pointer hits a screen edge
    assert.equal(mapChromeHidden(false,true,1,false),false);
    assert.equal(mapChromeHidden(true,true,1,false),true);
    assert.equal(mapChromeHidden(true,false,-1,false),true);
    assert.equal(mapChromeHidden(true,false,0,false),false);
    assert.equal(mapChromeHidden(true,false,0,true),true);
    const markers = [{ x: 43, y: 20 }, { x: 39, y: 20 }, { x: 115, y: 75 }];
    assert.equal(mapTarget({ x: 33, y: 20 }, markers), 1);
    assert.equal(mapTarget({ x: 26, y: 20 }, markers), 1);
    assert.equal(mapTarget({ x: 25.9, y: 20 }, markers), -1);
    assert.equal(mapTarget({ x: 41, y: 20 }, markers), 0);
    assert.equal(mapTarget({ x: 41, y: 20 }, markers, 1), -1);

    const cells = [];
    const ctx = {
      clearRect() { cells.length = 0; },
      fillRect(x, y, w, h) { cells.push({ x, y, w, h, color: this.fillStyle }); },
    };
    const canvas = { width: 0, height: 0, getContext: () => ctx };
    drawMapCursor(canvas);
    assert.equal(canvas.width, 16);
    assert.equal(canvas.height, 17);
    assert.equal(ctx.imageSmoothingEnabled, false);
    assert.ok(cells.length > 60);
    assert.deepEqual(cells[0],{x:0,y:0,w:1,h:1,color:"#f6e2a8"});
    assert.ok(cells.every(({ x, y, w, h }) => [x, y].every(Number.isInteger) &&
      x >= 0 && x < 16 && y >= 0 && y < 17 && w === 1 && h === 1));
    for (const ink of ["#f6e2a8", "#172d24"])
      assert.ok(cells.some(({ color }) => color === ink));
  } finally { await vite.close(); }
});
