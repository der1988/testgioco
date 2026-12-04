import test from "node:test";
import assert from "node:assert/strict";
import { createIdra } from "../public/insect/idra.js";

function frames(w, n, input = {}) {
  for (let i=0; i<n; i++) w.step(1/60,input);
}
function transfer(w,x,y) {
  frames(w,42,{x,y});
  assert(w.state.candidate, "selected end should find support");
  w.step(1/60,{x,y,fix:true});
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

test("R2 opens the crown while R1 alone transfers support", () => {
  const w=createIdra();
  frames(w,42,{y:-1});
  assert(w.state.candidate);
  frames(w,24,{y:-1,action:true,pressure:1});
  assert.equal(w.state.anchor,0);
  assert(w.state.aperture>.96);
  w.step(1/60,{y:-1,action:true,pressure:1,fix:true});
  assert.equal(w.state.anchor,1);
  assert(w.state.flip);
  frames(w,34,{fix:true});
  assert.equal(w.state.anchor,1,"holding the shoulder only triggers one transfer");
  assert(w.state.aperture<.01);
});

test("feeding current draws drifting food inward and swallowed particles return", () => {
  const closed=createIdra(), open=createIdra();
  for(const w of [closed,open]) {
    const p=w.state.motes[0];
    Object.assign(p,{x:115,y:107,vx:0,vy:0,phase:0});
  }
  frames(closed,105);
  frames(open,105,{pressure:1});
  assert.equal(closed.state.motes[0].cool,0);
  assert(open.state.motes[0].cool>0);
  assert(open.state.swallow>0||open.state.motes[0].cool>1);
  frames(open,160);
  assert(open.state.motes.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));
  assert.equal(open.state.motes[0].cool,0);
  assert(open.state.motes[0].fresh>.1);
  assert(Math.hypot(open.state.motes[0].x-109,open.state.motes[0].y-132)>1);
});
