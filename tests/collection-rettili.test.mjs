import test from "node:test";
import assert from "node:assert/strict";
import {entries} from "../public/insect/collections/rettili.js";
const make=i=>entries[i-1].animal.create();
const run=(w,n,i={})=>{for(let k=0;k<n;k++)w.step(1/120,i);};

test("R1 independently opens membranes, banks and trades descent for lift",()=>{
  const left=make(1),right=make(1),closed=make(1),open=make(1);
  run(left,42,{secondary:1});run(right,42,{pressure:1});
  run(closed,42);run(open,42,{secondary:1,pressure:1});
  assert(left.state.left>.9&&left.state.right===0&&left.state.bank<-.5);
  assert(right.state.right>.9&&right.state.left===0&&right.state.bank>.5);
  assert(open.state.y<closed.state.y-3);
});
test("R2 retains traction only across a grounded wave of body nodes",()=>{
  const both=make(2),front=make(2),back=make(2);
  run(both,70,{x:1,pressure:1,secondary:1});
  run(front,70,{x:1,pressure:1});
  run(back,70,{x:1,secondary:1});
  assert(front.state.frontNodes<.01&&front.state.rearNodes===1);
  assert(back.state.rearNodes<.01&&back.state.frontNodes===1);
  assert(front.state.x>both.state.x+15&&back.state.x>both.state.x+15);
});
test("R3 braces the rear shell to lever the twig, then walks through",()=>{
  const w=make(3);
  run(w,300,{x:1});
  assert.equal(w.state.x,145);
  run(w,49,{x:-1});
  run(w,32,{x:1,secondary:1});
  assert(w.state.brace && w.state.twig>=30);
  run(w,150,{x:1});
  assert(w.state.x>170);
  run(w,31,{x:1,pressure:1,secondary:1});
  const old=w.state.x;
  run(w,43,{x:1,pressure:1,secondary:1});
  assert.equal(w.state.x,old);
});
test("R4 leaves a twitching tail and flips velocity more sharply",()=>{
  const light=make(4),old=make(4);
  run(light,70,{x:1,pressure:1});run(old,70,{x:1});
  assert(light.state.tail&&light.state.tail.x<light.state.x-15&&light.state.tail.age>.5);
  const x=light.state.tail.x;
  run(light,12,{x:-1});run(old,12,{x:-1});
  assert(light.state.vx<0&&old.state.vx>0);
  assert.equal(light.state.tail.x,x);
});
test("R5 alternating foot edges stay above water, prolonged paddle sinks",()=>{
  const alternating=make(5),stuck=make(5);
  run(alternating,65,{x:1});run(stuck,65,{x:1});
  for(let i=0;i<8;i++){
    run(alternating,13,{x:1,...(i%2?{secondary:1}:{pressure:1})});
    run(alternating,2,{x:1});
  }
  run(stuck,120,{pressure:1});
  assert(alternating.state.strokes===8&&alternating.state.sink<.35);
  assert(stuck.state.strokes===1&&stuck.state.sink>.8);
});
test("R6 bury evenly using several shakes and clear sand while walking",()=>{
  const w=make(6);
  for(let i=0;i<3;i++){run(w,47,{secondary:1});run(w,1);}
  assert(!w.state.hidden&&w.state.rightSand===0);
  for(let i=0;i<4;i++){run(w,44,{pressure:1,secondary:1});run(w,1);}
  assert(w.state.hidden&&w.state.leftSand>.7&&w.state.rightSand>.7);
  run(w,67,{x:1});
  assert(!w.state.hidden);
});
test("R7 right stick follows the leaf along its axis, without moving the gecko",()=>{
  const w=make(7);
  run(w,104,{x:1,y:-.63});
  const x=w.state.x,y=w.state.y;
  for(let k=0;k<110;k++){
    const a=-1.02+Math.sin(w.state.t*1.32+109*.07)*.28;
    run(w,1,{aim:{x:Math.cos(a),y:Math.sin(a)}});
  }
  assert.equal(w.state.x,x);assert.equal(w.state.y,y);
  assert(w.state.cover && Math.abs(w.state.tail-w.state.leafAngle)<.33);
});
test("R8 measured tongue length catches a droplet; overshooting does not",()=>{
  const careful=make(8),long=make(8);
  run(careful,100,{pressure:.32});run(careful,1);
  run(long,100,{pressure:1});run(long,1);
  assert(careful.state.extension<long.state.extension-30);
  assert(careful.state.taken[0]>2&&long.state.taken[0]===0);
});
test("R9 grip holds on rock while release and a reversing wave carry away",()=>{
  const w=make(9);
  run(w,183,{pressure:1,aim:{x:0,y:1}});
  assert(w.state.attached&&w.state.tail>1);
  const x=w.state.x;
  run(w,70,{});
  assert(!w.state.attached&&w.state.x<x-9);
  assert(w.state.tide>0);
  run(w,175,{});
  assert(w.state.tide<0);
});
test("R10 a tight independent loop extends the head to the next branch",()=>{
  const loose=make(10),tight=make(10);
  run(loose,220,{x:1,y:-.42});
  run(tight,220,{x:1,y:-.42,aim:{x:.8,y:.6}});
  assert(loose.state.anchor===0&&loose.state.span<=35.001);
  assert(tight.state.anchor===1&&tight.state.coil>.97);
});
test("the collection has 10 unique routes and native integer previews",()=>{
  assert.deepEqual(entries.map(a=>a.id),Array.from({length:10},(_,i)=>120+i));
  assert.equal(new Set(entries.map(a=>a.specimen[0])).size,10);
  for(const entry of entries){
    let n=0; const g={fillRect(...values){assert(values.every(Number.isInteger));n++;}};
    entry.animal.preview(g,1.3);
    const w=entry.animal.create();run(w,2,{x:.3,pressure:.5,secondary:.3,aim:{x:1,y:0}});w.draw(g,1);
    assert(n>250,entry.specimen[0]);
  }
});
