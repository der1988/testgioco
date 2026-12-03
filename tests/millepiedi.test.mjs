import test from "node:test";
import assert from "node:assert/strict";
import {createMillepiedi,drawMillepiediPreview} from "../public/insect/millepiedi.js";
const advance=(w,count,input)=>{for(let i=0;i<count;i++)w.step(.016,input);};

test("R2 raises only the front and never displaces the still rear",()=>{
  const w=createMillepiedi(), ground=w.pose();
  advance(w,28,{action:true});
  const elevated=w.pose();
  assert.deepEqual(elevated.slice(0,8),ground.slice(0,8));
  assert(elevated.slice(8).every(part=>part.raised));
  assert(elevated.at(-1).y<ground.at(-1).y-6);
  advance(w,30,{});
  assert.deepEqual(w.pose(),ground);
});

test("left stick raises, curls, then lowers the free end without reversing the planted body",()=>{
  const w=createMillepiedi(), ground=w.pose();
  advance(w,27,{action:true,y:-1});
  const raised=w.pose().at(-1);
  assert(raised.y<ground.at(-1).y-11);
  advance(w,27,{action:true,x:-1,y:-1});
  const curved=w.pose().at(-1);
  assert(curved.x<raised.x-2);
  assert.equal(w.state.facing,1);
  assert.deepEqual(w.pose().slice(0,8),ground.slice(0,8));
  advance(w,30,{action:true,y:1});
  assert.deepEqual(w.pose(),ground);
  advance(w,24,{action:false,x:-1});
  assert.equal(w.state.facing,-1);
});

test("rear feet stay on the bark while the raised front inches over a gap",()=>{
  const w=createMillepiedi();
  advance(w,100,{x:1});
  assert(w.state.pin>.8&&w.state.x<55);
  const old=w.state.x;
  for(let i=0;i<170;i++){
    w.step(.016,{x:1,y:-.45,action:true});
    const rear=w.pose().slice(0,8);
    assert(rear.every(part=>!part.raised));
    assert(rear.some(({x})=>[[7,72],[83,138],[154,217],[233,312]].some(([lo,hi])=>x>=lo&&x<=hi)));
  }
  assert(w.state.x>old+42);
});

test("preview uses integer coordinates",()=>{
  let n=0;
  const g={fillRect(...a){n++;assert(a.every(Number.isInteger));}};
  drawMillepiediPreview(g,1.3);
  assert(n>200);
});
