import {test} from "node:test";
import assert from "node:assert/strict";
import {localGrounds,localFormations,localPlans} from "../public/football/local-grounds.js";

test("Local Grounds offers only concrete, synthetic and park grass",()=>{
  assert.deepEqual(localGrounds.map(({id,kind})=>[id,kind]),[[1,"concrete"],[2,"turf"],[3,"park"]]);
});

test("Local Grounds offers five genuinely five-a-side shapes",()=>{
  assert.deepEqual(localFormations.map(f=>f.name.split(" · ")[0]),["1-2-1","2-2","3-1","4-0","1-1-2"]);
  for(const f of localFormations){
    assert.equal(f.lines.reduce((a,b)=>a+b),4);
    assert.ok(f.note);
  }
  assert.deepEqual(localPlans.map(([name])=>name),["Equilibrata","Pressing alto","Blocco basso"]);
});
