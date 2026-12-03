import test from "node:test";
import assert from "node:assert/strict";
import {createSetaAria,drawSetaAriaPreview} from "../public/insect/seta-aria.js";

const dt=1/60;
function frames(w,n,input={}) { for(let i=0;i<n;i++)w.step(dt,input); }

test("full bubble can't be pushed underwater until silk anchors a reel to the bell",()=>{
  const w=createSetaAria();
  frames(w,20);
  assert.equal(w.state.air,1);
  frames(w,190,{y:1});
  assert(w.state.y<58);
  assert.equal(w.state.air,1);

  w.step(dt,{aim:{x:1,y:0},fix:true});
  assert.equal(w.state.thread,undefined);
  w.step(dt,{});
  w.step(dt,{aim:{x:1,y:1},fix:true});
  assert(w.state.thread);
  assert(w.state.gripped);
  frames(w,145,{y:1});
  assert.equal(w.state.progress,1);
  assert.equal(w.state.y,134);
  assert.equal(w.state.air,1);
  frames(w,30,{pressure:.32});
  const partial=w.state.bellAir;
  assert(partial>.1 && partial<.2);
  assert(Math.abs(w.state.air+partial-1)<1e-8);
  frames(w,66,{pressure:1});
  assert(w.state.bellAir>.95);
  frames(w,105,{y:-1});
  assert(w.state.y<54);
  frames(w,90);
  assert.equal(w.state.air,1);
});

test("releasing a strand frees the spider; air away from the bell vents into water",()=>{
  const w=createSetaAria();
  w.step(dt,{aim:{x:1,y:1},fix:true});
  frames(w,120,{y:1});
  assert(w.state.y>115 && w.state.y<127);
  frames(w,36,{pressure:.5});
  assert.equal(w.state.bellAir,0);
  assert(w.state.puffs.every(p=>!p.retained));
  w.step(dt,{fix:true});
  assert.equal(w.state.gripped,false);
  assert(w.state.thread);
  const oldY=w.state.y;
  frames(w,75);
  assert(w.state.y<oldY-30);
});

test("habitat and preview emit integer pixel art drawing coordinates",()=>{
  const w=createSetaAria();let n=0;
  const g={fillRect(...a){n++;assert(a.every(Number.isInteger));}};
  w.draw(g,1.3);
  drawSetaAriaPreview(g,1.3);
  assert(n>1000);
});
