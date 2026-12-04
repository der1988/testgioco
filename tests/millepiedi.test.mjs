import test from "node:test";
import assert from "node:assert/strict";
import {createMillepiedi,drawMillepiediPreview} from "../public/insect/millepiedi.js";
const advance=(w,frames,input={})=>{for(let i=0;i<frames;i++)w.step(1/60,input);};

test("R2 pressure lifts more of the chain without shifting the last three plates",()=>{
  const counts=[];
  for(const pressure of [.25,.52,1]){
    const w=createMillepiedi(),ground=w.pose();
    advance(w,70,{pressure,y:-.74});
    const elevated=w.pose();
    assert.deepEqual(elevated.slice(0,3),ground.slice(0,3));
    counts.push(elevated.filter(p=>p.raised).length);
    assert(elevated.at(-1).y<ground.at(-1).y-4);
    for(let i=1;i<elevated.length;i++)
      assert(Math.hypot(elevated[i].x-elevated[i-1].x,elevated[i].y-elevated[i-1].y)<4);
  }
  assert(counts[0]>=3&&counts[0]<counts[1]&&counts[1]<counts[2]);
  assert.equal(counts[2],11);
});

test("steering the lifted head does not reverse or drag its planted tail",()=>{
  const w=createMillepiedi(),ground=w.pose();
  advance(w,55,{pressure:1,y:-1,x:1});
  const right=w.pose().at(-1);
  advance(w,55,{pressure:1,y:-1,x:-1});
  const left=w.pose().at(-1);
  assert(right.x>left.x+15);
  assert.deepEqual(w.pose().slice(0,3),ground.slice(0,3));
  assert.equal(w.state.facing,1);
});

test("release at the first leaf transfers the head and then gradually the entire chain",()=>{
  const w=createMillepiedi(), before=w.pose();
  advance(w,55,{pressure:1,y:-1});
  assert.equal(w.state.candidate?.surface.type,"leaf");
  w.step(1/60);
  assert(w.state.transfer);
  assert.equal(w.state.surface.id,-1);
  const leaving=w.pose();
  assert(Math.hypot(leaving[0].x-before[0].x,leaving[0].y-before[0].y)<1.5);
  advance(w,85);
  assert.equal(w.state.transfer,null);
  assert.equal(w.state.surface.id,7);
  assert(w.pose().every(part=>!part.raised));
  assert(w.pose()[0].y<before[0].y-20);
});

test("walking and repeating reaches higher branches and scrolls the camera vertically",()=>{
  const w=createMillepiedi();
  for(let i=0;i<5;i++){
    advance(w,55,{pressure:1,y:-1});advance(w,85);advance(w,32,{x:1});
  }
  assert(w.state.surface.id>=9);
  assert(w.state.camY< -55);
  const bark=w.state.surface;
  const oldX=w.state.x;
  advance(w,15,{x:-1});
  assert(w.state.surface===bark&&w.state.facing===-1&&w.pose().at(-1).x<oldX);
  advance(w,55,{pressure:.88,y:1}); // the head can also feel for a lower limb
  assert(w.pose().at(-1).y>w.pose()[2].y+14);
});

test("a larger landscape scrolls in both horizontal directions without detaching the rear",()=>{
  for(const x of [-1,1]){
    const w=createMillepiedi(),spawn=w.state.x;
    advance(w,320,{x});
    assert((w.state.x-spawn)*x>200);
    assert(w.state.camX*x>160);
    assert(w.pose().every(p=>!p.raised));
  }
});

test("a proxy can paint both the preview and an elevated scrolling frame on whole pixels",()=>{
  let n=0;
  const g={fillRect(...a){n++;assert(a.every(Number.isInteger));}};
  drawMillepiediPreview(g,1.3);
  const w=createMillepiedi();
  advance(w,55,{pressure:1,y:-1});advance(w,85);
  w.draw(g,1.5);
  assert(n>900);
});
