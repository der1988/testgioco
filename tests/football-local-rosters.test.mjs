import assert from "node:assert/strict";
import { test } from "node:test";
import { localNations,localKits,localPlayer } from "../public/football/local-rosters.js";

test("ten national squads field exactly five players and one goalkeeper",()=>{
  assert.equal(new Set(localNations.map(c=>c.code)).size,10);
  assert.equal(new Set(localNations.map(c=>c.kit)).size,10);
  const seen=new Set();
  for(const c of localNations){
    assert.equal(c.starters.length,5);
    assert.deepEqual(c.starters.map(i=>c.roster[i].role),["POR","DC","ES","ED","ATT"]);
    assert(c.roster.some((p,i)=>!c.starters.includes(i)&&p.role==="POR"));
    assert(c.badge.startsWith("data:image/svg+xml,"));
    assert(new Set(c.starters.map(i=>c.roster[i].body.join(","))).size>=3);
    assert(new Set(c.starters.map(i=>c.roster[i].look[2])).size>=3);
    for(const p of c.roster){
      assert(!seen.has(p.id));
      seen.add(p.id);
      assert.equal(localPlayer(p.id),p);
      assert(p.id%100<32,"native substitutions use bitsets");
      assert(p.ratings.every(n=>n>=0&&n<=100));
      assert(p.look.every(n=>n>=0&&n<=5));
      assert(p.body.every(n=>[-1,0,1].includes(n)));
    }
  }
  assert.equal(localPlayer(1),undefined);
});

test("kit selection keeps home colours and resolves every same or similar pairing",()=>{
  for(const home of localNations)for(const away of localNations){
    const [a,b]=localKits(home,away);
    assert.equal(a,home.kit);
    assert.notEqual(a,b);
    assert(b===away.kit||b===7||b===8);
  }
  assert.deepEqual(localKits(localNations[0],localNations[4]),[9,7]);
  assert.deepEqual(localKits(localNations[3],localNations[9]),[12,8]);
  assert.deepEqual(localKits(localNations[6],localNations[3]),[15,12]);
});
