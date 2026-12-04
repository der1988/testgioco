import test from "node:test";
import assert from "node:assert/strict";
import { drawRallyHabitat, drawRallyObstacle, drawRallySurface } from "../public/circuito/rally-art.js";

function recorder(){
  const marks=[];
  const painter={left:0,top:0,w:430,h:300};
  for(const name of ["rect","line","poly","oval"]) painter[name]=(...args)=>marks.push([name,...args]);
  return {marks,painter};
}

const lot={
  width:430, height:300, roadWidth:36,
  track:[{x:82,y:71},{x:352,y:68},{x:364,y:227},{x:93,y:226}],
  water:[{x:161,y:70,rx:14,ry:8}],
  ramps:[{x:265,y:68,width:28,length:20,height:5,angle:0}],
  start:{x:105,y:71,angle:0}, spawn:{x:110,y:71,width:9,length:14},
};

test("the arcade arena paints geometry from the layout and is deterministic when cached",()=>{
  const {painter,marks}=recorder();
  drawRallyHabitat(painter,lot,0);
  const a=marks.slice();
  marks.length=0;
  drawRallyHabitat(painter,lot,0);
  assert.deepEqual(marks,a);
  assert.ok(marks.some(([shape,x,y,rx,ry,c])=>shape==="oval"&&x===161&&y===70&&rx===14&&ry===8&&c==="#3b4669"));
  assert.ok(marks.some(([shape,points,c])=>shape==="poly"&&c==="#ffe0a4")||
    marks.some(([shape,...args])=>shape==="line"&&args.includes("#ffe0a4")));
  assert.ok(marks.some(([shape,points,c])=>shape==="poly"&&c==="#fbe3b6"));
  const dry={...lot,water:[]};
  marks.length=0;
  drawRallyHabitat(painter,dry,0);
  assert.ok(!marks.some(([shape,x,y,rx,ry,c])=>shape==="oval"&&x===161&&y===70&&c==="#3b4669"));
});

test("wet glints and physical tire stacks render separately from the static surface",()=>{
  const {painter,marks}=recorder();
  drawRallySurface(painter,lot,1.3);
  assert.ok(marks.length>0&&marks.every(([name])=>name==="rect"));
  marks.length=0;
  assert.equal(drawRallyObstacle(painter,{kind:"tires",x:46,y:59,length:28,width:12,angle:0}),true);
  assert.equal(marks.filter(([name,...args])=>name==="oval"&&args.at(-1)==="#292631").length,4);
  assert.equal(drawRallyObstacle(painter,{kind:"car",x:46,y:59,length:28,width:12,angle:0}),false);
});
