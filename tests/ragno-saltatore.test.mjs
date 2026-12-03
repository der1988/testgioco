import test from "node:test";
import assert from "node:assert/strict";
import {createRagnoSaltatore,drawRagnoSaltatorePreview} from "../public/insect/ragno-saltatore.js";
const advance=(w,count,input={})=>{for(let i=0;i<count;i++)w.step(1/120,input);};
function finish(w){
  for(let i=0;i<240&&!w.state.grounded;i++)w.step(1/120,{});
  assert(w.state.grounded);
}

test("R2 slows the stalk progressively and does not jump until released",()=>{
  const free=createRagnoSaltatore(),glide=createRagnoSaltatore(),careful=createRagnoSaltatore();
  advance(free,70,{x:1});
  advance(glide,70,{pressure:.47,x:1});
  advance(careful,70,{pressure:.94,x:1});
  assert(free.state.x>glide.state.x+8 && glide.state.x>careful.state.x+7);
  assert(careful.state.grounded && careful.state.peak>glide.state.peak);
  const old=careful.state.z;
  advance(careful,1,{pressure:0});
  assert(!careful.state.grounded && careful.state.z>old && careful.state.anchor);
});

test("launch strength determines a genuine landing on an independently elevated slab",()=>{
  const aim={x:1,y:0};
  const small=createRagnoSaltatore(),middle=createRagnoSaltatore(),long=createRagnoSaltatore();
  advance(small,16,{pressure:1,aim});advance(small,1);finish(small);
  advance(middle,40,{pressure:1,aim});advance(middle,1);finish(middle);
  advance(long,100,{pressure:1,aim});advance(long,1);finish(long);
  assert.equal(small.state.z,0);
  assert(middle.state.surface===1 && middle.state.z===17 && middle.state.x>119 && middle.state.x<168);
  assert.equal(long.state.z,0);
  assert(long.state.x>middle.state.x+25);
});

test("right stick directs a leap independently of the left and camera follows depth",()=>{
  const w=createRagnoSaltatore();
  advance(w,28,{x:1,aim:{x:0,y:-1},pressure:1});
  const old={...w.state};
  advance(w,10,{});
  assert(w.state.vy<0&&Math.abs(w.state.vx)<.05);
  assert(w.state.x>57 && Math.abs(w.state.x-old.x)<.1);
  assert(w.state.y<old.y-3 && w.state.depthLook<-1);
  finish(w);
  assert(w.state.y<80);
});

test("native perspective and preview render integer pixel primitives",()=>{
  let cells=0;
  const g={fillRect(...values){assert(values.every(Number.isInteger));cells++;}};
  createRagnoSaltatore().draw(g,1.3);
  drawRagnoSaltatorePreview(g,2);
  assert(cells>3000);
});
