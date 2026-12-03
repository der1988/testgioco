import test from "node:test";
import assert from "node:assert/strict";
import {createPulce,drawPulcePreview} from "../public/insect/pulce.js";
import {createMillepiedi,drawMillepiediPreview} from "../public/insect/millepiedi.js";
import {createTopolino,drawTopolinoPreview} from "../public/insect/topolino.js";
function tick(w,n,input={}) {for(let i=0;i<n;i++) w.step(.016,input);}
function hop(w) {w.step(.016,{x:1,action:true});tick(w,80,{x:1});}
test("Flea lands on a moving blade only at a suitable wind phase",()=>{
  const early=createPulce(), timed=createPulce();
  const x = timed.state.x;
  tick(timed,120);
  assert.notEqual(timed.state.x,x);
  hop(early); hop(timed);
  assert.equal(early.state.anchor,-1);
  assert.equal(timed.state.anchor,1);
  tick(early,100);
  assert(early.state.anchor >= 0);
});
test("Millipede must slow its stride wave to bridge a break in the bark",()=>{
  const w=createMillepiedi();
  tick(w,100,{x:1});
  assert(w.state.pin>.8 && w.state.x<55);
  const old=w.state.x;
  tick(w,160,{x:1,action:true});
  assert(w.state.x>old+34 && w.state.pin<.1);
});
test("Mouse approach sends wildlife retreating only when sprinting noisily",()=>{
  const creep=createTopolino(), sprint=createTopolino();
  tick(creep,160,{x:.35,y:-.09}); tick(sprint,160,{x:1,y:-.09});
  assert.equal(creep.state.wildlife[0].x,157);
  assert(sprint.state.wildlife[0].x>170);
  assert(creep.state.x>100);
});
test("All three previews use integer pixel art drawing coordinates",()=>{
  let n=0;
  const g={fillRect(...a){n++;assert(a.every(Number.isInteger));}};
  for(const draw of [drawPulcePreview,drawMillepiediPreview,drawTopolinoPreview]) draw(g,1.3);
  assert(n>1000);
});
