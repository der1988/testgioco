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

test("L2 curls the articulated chain, carries momentum through the gaps and unfolds back to walking",()=>{
  const w=createMillepiedi();
  advance(w,72,{secondary:1,x:1});
  assert(w.state.x>100&&w.state.curl>.9&&w.state.angular< -2);
  const chain=w.pose();
  assert(chain.every(({x,y})=>Math.hypot(x-w.state.x,y-w.state.rollY)<10));
  const before=w.state.x;
  advance(w,12,{secondary:1});
  assert(w.state.x>before+5);
  advance(w,165,{secondary:1,x:1});
  assert(w.state.x>235);
  advance(w,50,{});
  assert(w.state.curl===0&&w.pose().every(part=>!part.rolled&&Number.isFinite(part.z)));
});

test("in roll downhill gains speed, uphill resists, and slopes render below the shell",()=>{
  const down=createMillepiedi(), up=createMillepiedi();
  down.state.x=95; up.state.x=128;
  advance(down,18,{secondary:1});advance(up,18,{secondary:1});
  assert(down.state.velocity>0&&up.state.velocity<0);
  assert(down.state.rollY>119&&up.state.rollY>119);
  let count=0;
  down.draw({fillRect(...a){count++;assert(a.every(Number.isInteger));}},1);
  assert(count>250);
});
