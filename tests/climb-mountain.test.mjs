import { test } from "node:test";
import assert from "node:assert/strict";
import { FLOOR, TOP, checkpoints, holds, drawMountain } from "../public/atletica/climb-mountain.js";

test("mountain climbs through exactly ten ordered checkpoints and reaches the summit",()=>{
  assert.equal(FLOOR,354);
  assert.equal(TOP,-2670);
  assert.deepEqual(checkpoints.map(p=>p.m),Array.from({length:10},(_,i)=>(i+1)*100));
  assert.deepEqual(checkpoints.map(p=>p.y),Array.from({length:10},(_,i)=>FLOOR-24-(i+1)*300));
  assert.equal(checkpoints.at(-1).sector,"Vetta");
  assert.ok(new Set(checkpoints.map(p=>p.sector)).size===10);
  assert.ok(checkpoints.every(p=>p.x>120&&p.x<265));
});

test("there is a reachable hold-to-hold route for each hand past the final checkpoint",()=>{
  for(const name of ["left","right"]){
    const row=holds.filter(h=>h.route===name);
    assert.ok(row.length>=130&&row[0].y<245&&row.at(-1).y<TOP);
    assert.ok(row.every((h,i)=>!i||Math.hypot(h.x-row[i-1].x,h.y-row[i-1].y)<=25));
    assert.ok(Object.isFrozen(row[0]));
  }
  assert.ok(holds.some(h=>h.kind==="loose")&&holds.some(h=>h.kind==="ice"&&h.y<-2200));
  assert.ok(Object.isFrozen(holds));
});

test("painting includes different altitude palettes without growing work with mountain height",()=>{
  function record(cam){
    const seen=[];
    let fillStyle=""; 
    const ctx={
      set fillStyle(v){fillStyle=v;},save(){},restore(){},beginPath(){},clip(){},moveTo(){},lineTo(){},closePath(){},
      fill(){seen.push(fillStyle);},stroke(){},fillRect(){seen.push(fillStyle);},
    };
    drawMountain(ctx,cam);
    return seen;
  }
  const low=record(170), mid=record(-1300), summit=record(-2770);
  assert.ok(Math.max(low.length,mid.length,summit.length)<650);
  assert.notDeepEqual(low,mid);
  assert.notDeepEqual(mid,summit);
  assert.ok(summit.includes("#d7e2e4"), "the summit snow handrail silhouette is drawn");
  assert.deepEqual(summit,record(-2770));
});
