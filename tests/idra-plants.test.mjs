import test from "node:test";
import assert from "node:assert/strict";
import { createIdra } from "../public/insect/idra.js";

function frames(w, n, input = {}) {
  for (let i=0; i<n; i++) w.step(1/60,input);
}
function transfer(w,x,y) {
  frames(w,42,{x,y});
  assert(w.state.candidate, "selected end should find support");
  w.step(1/60,{x,y,action:true});
  assert(w.state.flip, "the previous end should release into a somersault");
  frames(w,24);
}

test("idra reaches the ceiling along either of two interior groves", () => {
  const west=createIdra(), east=createIdra();
  for(let i=0;i<3;i++) transfer(east,1,0);
  for(const [w,min,max] of [[west,90,135],[east,200,245]]) {
    let attached=0;
    for(let i=0;i<4;i++) {
      transfer(w,0,-1);
      const {x,plant}=w.state.base;
      assert(x>min && x<max, "stays well clear of both walls");
      if(plant) attached++;
    }
    assert(attached>=2,"actually climbed animated foliage");
    assert.equal(w.state.base.y,24);
    assert.equal(w.state.base.ny,1);
  }
});

test("idra's rooted end moves with the visible stem instead of sliding", () => {
  const w=createIdra();
  transfer(w,0,-1);
  const old={...w.state.base};
  assert(old.plant);
  frames(w,73);
  const live=w.state.base;
  assert.deepEqual(live.plant,old.plant);
  assert(Math.hypot(live.x-old.x,live.y-old.y)>.2);
  let plantPixel=false;
  const ctx={fillRect(x,y){
    if(["#abc487","#98b176"].includes(this.fillStyle) && Math.hypot(x-live.x,y-live.y)<1.9)
      plantPixel=true;
  }};
  w.draw(ctx,9);
  assert(plantPixel);
});
