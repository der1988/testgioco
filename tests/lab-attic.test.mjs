import {test} from "node:test";
import assert from "node:assert/strict";
import {attic,atticStations,atticMonitor,atticTabNames} from "../src/lab-attic.ts";

test("the drawn attic keeps five physical stations outside the actual monitor hitbox",()=>{
  assert.equal(attic.visibleHeight,216);
  const values=Object.values(atticStations);
  assert.deepEqual(Object.keys(atticStations).sort(),Object.keys(atticTabNames).sort());
  assert.equal(values.length,5);
  for(const [i,p] of values.entries())for(const q of [...values.slice(i+1),atticMonitor]){
    const overlaps=Math.abs(p.x-q.x)<(p.width+q.width)/2&&Math.abs(p.y-q.y)<(p.height+q.height)/2;
    assert(!overlaps,"interactive benches and CRT frames must not overlap");
  }
  assert(values.every(p=>p.y+p.height/2<attic.visibleHeight));
  assert(atticMonitor.width>=144&&atticMonitor.height>=84);
});
