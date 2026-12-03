import test from "node:test";
import assert from "node:assert/strict";
import {createMillepiedi,drawMillepiediPreview} from "../public/insect/millepiedi.js";
const advance=(w,count,input)=>{for(let i=0;i<count;i++)w.step(.016,input);};

test("Millepiedi slows over bark gaps and can launch past them with R2",()=>{
  const w=createMillepiedi();
  advance(w,100,{x:1});
  assert(w.state.pin>.8 && w.state.x<55);
  const old=w.state.x;
  advance(w,42,{x:1,action:true});
  assert(!w.state.grounded && w.state.x>old+42 && w.state.pin===0);
  advance(w,95,{});
  assert(w.state.grounded && w.state.x>old+42);
});

test("Millepiedi reads both axes in the air; held landing does not relaunch",()=>{
  const w=createMillepiedi();
  advance(w,20,{action:true});
  const launch={...w.state};
  assert(!launch.grounded && launch.y<120);
  advance(w,14,{x:.7,y:-.74,action:true});
  assert(w.state.y<launch.y-7 && w.state.x>launch.x+6);
  const turn=w.state.x;
  advance(w,23,{x:-.7,y:1,action:true});
  assert(w.state.x<turn-6 && w.state.y>launch.y);
  advance(w,95,{y:1,action:true});
  assert(w.state.grounded);
  advance(w,30,{action:true});
  assert(w.state.grounded);
  w.step(.016,{});
  w.step(.016,{action:true});
  assert(!w.state.grounded);
});

test("Millepiedi release initiates descent, and preview uses integer coordinates",()=>{
  const w=createMillepiedi();
  advance(w,28,{y:-1,action:true});
  assert(w.state.y<102);
  advance(w,14,{});
  assert(w.state.vy<10 && !w.state.grounded);
  advance(w,45,{});
  assert(w.state.grounded);
  let n=0;
  const g={fillRect(...a){n++;assert(a.every(Number.isInteger));}};
  drawMillepiediPreview(g,1.3);
  assert(n>200);
});
