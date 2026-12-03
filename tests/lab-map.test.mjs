import test from "node:test";
import assert from "node:assert/strict";
import { labMapPoints, renderLabMap } from "../src/lab-map.ts";

import { habitatOf, fieldGames } from "../src/lab-guide.ts";
import { specimenKinds } from "../public/insect/specimens.js";

const keys = ["stagno","acqua","prato","suolo","montagna","grotta","notte","micro"];
const roster = Array.from({length:45},(_,i)=>keys[i%keys.length]);

function paint(key,t,index,entries=roster,options) {
  const calls = [], text = [];
  let depth=0, transforms=[];
  const ctx = {
    fillStyle:"",
    save(){ depth++; }, restore(){ depth--; },
    setTransform(...p){ transforms.push(p); },
    fillRect(...p) { calls.push([this.fillStyle,...p]); },
    fillText(label,x,y) { text.push([this.fillStyle,label,x,y]); },
  };
  renderLabMap({width:480,height:270,getContext:k=>(assert.equal(k,"2d"),ctx)},key,t,index,entries,options);
  assert.equal(depth,0,"drawing must not leak canvas state");
  assert.deepEqual(transforms,[[1,0,0,1,0,0]]);
  return {calls,text};
}
const marker = result => {
  const cells=result.calls.filter(([ink])=>ink==="#fff4cd");
  assert.equal(cells.length,1,"only the selected specimen gets the light marker");
  return cells[0].slice(1,3);
};

test("the diorama retains eight named habitats as a crisp 480x270 pixel scene",()=>{
  const {calls,text}=paint("montagna",1,4);
  assert.deepEqual(calls[0],["#0e2429",0,0,480,270]);
  assert(calls.length>1000);
  assert(calls.every(([,x,y,w,h])=>[x,y,w,h].every(Number.isInteger)&&w>0&&h>0));
  assert.deepEqual(text.map(([,label])=>label).sort(),keys.map(k=>k.toUpperCase()).sort());
  assert.equal(text.filter(([ink])=>ink==="#eef3d8").length,1);
  assert.equal(text.find(([ink])=>ink==="#eef3d8")[1],"MONTAGNA");
});

test("all 45 specimens have distinct pinned locations that stay still as their habitat animates",()=>{
  const positions=new Set();
  for(const [i,key] of roster.entries()){
    const first=marker(paint(key,0,i));
    const later=marker(paint(key,2,i));
    assert.deepEqual(later,first,`specimen ${i} location must not move`);
    positions.add(first.join(","));
  }
  assert.equal(positions.size,45);
});

test("wind, water and habitat pulses advance on discrete animation frames",()=>{
  const idle=paint("stagno",2,8);
  assert.deepEqual(paint("stagno",2.05,8).calls,idle.calls);
  assert.notDeepEqual(paint("stagno",2.26,8).calls,idle.calls);
});


test("the published roster uses well-spaced native centers for clickable DOM icons",()=>{
  const keys = [...specimenKinds.map(habitatOf),...Object.values(fieldGames).map(game=>game.habitat)];
  const points = labMapPoints(keys);
  assert.equal(points.length,keys.length);
  for(const [i,p] of points.entries()) {
    assert(p.x>24&&p.x<456&&p.y>44&&p.y<250);
    assert.deepEqual(marker(paint(keys[i],0,i,keys)),[p.x,p.y]);
    for(const q of points.slice(i+1)) assert(Math.hypot(p.x-q.x,p.y-q.y)>=19);
  }
  assert.deepEqual(labMapPoints(keys),points);
});

test("DOM-overlay render keeps the habitat focus but does not duplicate pin artwork",()=>{
  const pure=paint("grotta",1,5,roster,{markers:false});
  assert.equal(pure.text.find(([ink])=>ink==="#eef3d8")[1],"GROTTA");
  assert(pure.calls.some(([ink])=>ink==="#d5b393"));
  assert(!pure.calls.some(([ink])=>["#fff4cd","#efebae","#f4e69e"].includes(ink)));
});
