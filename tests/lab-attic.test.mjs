import {test} from "node:test";
import assert from "node:assert/strict";
import {attic,atticStations,atticMonitor,atticCurios} from "../src/lab-attic.ts";

test("the drawn attic keeps five physical stations outside the actual monitor hitbox",()=>{
  assert.equal(attic.width/attic.height,16/9);
  for(const p of [atticMonitor,...atticCurios]){
    assert(p.y-p.height/2>=0 && p.y+p.height/2<=attic.height);
    assert(p.x-p.width/2>=0 && p.x+p.width/2<=attic.width);
  }
  const values=Object.values(atticStations);
  assert.equal(values.length,5);
  for(const [i,p] of values.entries())for(const q of [...values.slice(i+1),atticMonitor]){
    const overlaps=Math.abs(p.x-q.x)<(p.width+q.width)/2&&Math.abs(p.y-q.y)<(p.height+q.height)/2;
    assert(!overlaps,"interactive benches and CRT frames must not overlap");
  }
  assert(values.every(p=>p.y+p.height/2<attic.height));
  assert(atticMonitor.width>=144&&atticMonitor.height>=84);
});

test("every monitor frame occupies a distinct whole capture cell",async()=>{
  const {monitorFrames,monitorFrameSize}=await import("../src/lab-monitor-frames.ts");
  assert.equal(monitorFrames.size,27);
  assert(!monitorFrames.has("Bici da fermo"));
  assert.deepEqual(monitorFrameSize,{w:320,h:180});
  const positions=[...monitorFrames.values()];
  assert.equal(new Set(positions.map(offset=>offset.join(","))).size,27);
  assert(positions.every(([x,y])=>x%320===0&&y%180===0&&x>=0&&x<1280&&y>=0&&y<1260));
  for (const name of ["Ragno","FLOCK","Stadio","Stadio Atletica","Circuito"]) assert(monitorFrames.has(name));
});
