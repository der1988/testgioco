import test from "node:test";
import assert from "node:assert/strict";
import {beachNations} from "../public/beach-volley/tournament.js";
import {beachSkills,beachProfile} from "../public/beach-volley/scouting.js";

test("Beach Volley has six bounded and deterministic scouting axes for each player",()=>{
  assert.equal(new Set(beachSkills.map(({short})=>short)).size,6);
  for(const n of beachNations){
    const first=beachProfile(n,0),second=beachProfile(n,1);
    for(const [i,arr] of [first,second].entries()){
      assert.equal(arr.length,6);
      assert(arr.every(v=>Number.isInteger(v)&&v>=50&&v<=99));
      assert.deepEqual(arr,beachProfile(n,i));
    }
    assert(first[4]>second[4],"first player blocks better");
    assert(second[5]>first[5],"second player defends better");
  }
});
