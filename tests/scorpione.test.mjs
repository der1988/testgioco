import assert from "node:assert/strict";
import test from "node:test";
import { createScorpione, drawScorpionePreview } from "../public/insect/scorpione.js";
const advance = (g,n,input) => {for(let i=0;i<n;i++)g.step(1/120,input);};
test("scorpion grasps, carries and releases the two pieces independently",()=>{
  const g=createScorpione(), s=g.state;
  advance(g,12,{secondary:1});
  assert.deepEqual(s.claws,[0,null]);
  advance(g,12,{secondary:1,pressure:1});
  assert.deepEqual(s.claws,[0,1]);
  const positions=s.props.slice(0,2).map(p=>p.x);
  advance(g,40,{x:1,secondary:1,pressure:1});
  assert(s.props[0].x>positions[0]+3&&s.props[1].x>positions[1]+3);
  assert.notEqual(s.props[0].y,s.props[1].y);
  const oldX=s.props[1].x;
  advance(g,40,{x:1,secondary:1});
  assert.deepEqual(s.claws,[0,null]);
  assert.equal(s.props[1].x,oldX);
  assert(s.props[0].x>oldX+5);
});
test("partial compression does not grab and pincers cannot steal the same object",()=>{
  const g=createScorpione(),s=g.state;
  advance(g,22,{secondary:.39});
  assert.deepEqual(s.claws,[null,null]);
  assert(Math.abs(s.grips[0]-.39)<.02);
  s.props[0].y=87;
  s.props[1].x=240;
  advance(g,20,{secondary:1,pressure:1});
  assert(s.claws[0]!==s.claws[1]||s.claws[0]===null);
});
test("scorpion draws the habitat and both pincers on the pixel grid",()=>{
  const canvas={fillRect(...values){assert(values.every(Number.isInteger));}};
  createScorpione().draw(canvas,1);
  drawScorpionePreview(canvas,2);
});
