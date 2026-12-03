import test from "node:test";
import assert from "node:assert/strict";
import { drawRasbora, drawAquariumRoomPreview } from "../public/insect/aquarium-art.js";
import { aquarium } from "../public/insect/nature.js";

const ink = () => ({
  pixels: new Map(),
  fillRect(x, y, w, h) {
    assert([x,y,w,h].every(Number.isInteger));
    for (let j=0;j<h;j++) for(let i=0;i<w;i++) this.pixels.set(`${x+i},${y+j}`,this.fillStyle);
  },
});
test("Rasbora tail deforms at idle without shifting its head or changing simulation state", () => {
  const fish = aquarium(), a = ink(), b = ink();
  const {x,y} = fish.state;
  const before = {...fish.state};
  drawRasbora(a, fish.state);
  assert.deepEqual(fish.state,before);
  for (let i=0;i<17;i++) fish.step(1/60,{x:0,y:0});
  assert.equal(fish.state.x,x);
  assert.equal(fish.state.y,y);
  drawRasbora(b,fish.state);
  assert.notDeepEqual(a.pixels,b.pixels);
  assert.equal(a.pixels.get(`${x+5},${y-1}`),"#283f43");
  assert.equal(a.pixels.get(`${x+5},${y-1}`),b.pixels.get(`${x+5},${y-1}`));
});
test("Rasbora rotates its pixel silhouette with aim; the aquarium preview is pixel art", () => {
  const g=ink(), reversed=ink();
  drawRasbora(g,{x:30,y:30,angle:0,stride:.3});
  drawRasbora(reversed,{x:30,y:30,angle:Math.PI,stride:.3,mouth:.2});
  assert.equal(g.pixels.get("35,29"),"#283f43");
  assert.equal(reversed.pixels.get("25,31"),"#283f43");
  assert.equal(reversed.pixels.get("22,30"),"#eee5c3");
  drawAquariumRoomPreview(ink(),2);
});
