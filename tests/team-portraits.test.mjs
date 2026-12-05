import {test} from "node:test";
import assert from "node:assert/strict";
import {playerPortrait} from "../public/team-portraits.js";
import {localNations} from "../public/football/local-rosters.js";
import {beachNations} from "../public/beach-volley/tournament.js";

test("all national starting portraits are stable and individual",()=>{
  const roster=localNations.flatMap(c=>c.starters.map(i=>({...c.roster[i],color:c.color})));
  const arts=roster.map(p=>playerPortrait(p.name,p));
  assert.equal(arts.length,50);
  assert.equal(new Set(arts).size,50);
  for(const [i,p] of roster.entries()){
    assert.match(arts[i],/^<svg.*viewBox="0 0 54 56"/);
    assert.equal(playerPortrait(p.name,p),arts[i]);
  }
});
test("beach doubles have distinct faces and palette inputs cannot inject markup",()=>{
  for(const c of beachNations){
    const portraits=c.players.map((name,index)=>playerPortrait(name,{index,color:c.colors[0],accent:c.colors[1]}));
    assert.notEqual(portraits[0],portraits[1]);
  }
  assert.doesNotMatch(playerPortrait('<script>alert(1)</script>',{color:'" onload="bad()',accent:'url(https://example.com)'}),/script|onload|https:\/\/example/);
  assert.doesNotThrow(()=>playerPortrait("__proto__",{look:[Infinity,4,43],body:[0,Infinity]}));
});
