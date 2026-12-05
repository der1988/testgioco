import test from "node:test";
import assert from "node:assert/strict";
import { playerOverall,teamOverall } from "../public/football/match-overall.js";
import { clubs } from "../public/football/match-rosters.js";
import { localNations } from "../public/football/local-rosters.js";

test("Overall is the equally weighted average of all six ratings",()=>{
  assert.equal(playerOverall({ratings:[40,50,60,70,80,90]}),65);
  assert.equal(playerOverall({ratings:[0,0,9,0,0,0,99]}),2);
  assert.equal(teamOverall([]),0);
});
test("team Overall rounds once across starters; bench is not in the mean",()=>{
  assert.equal(teamOverall([{ratings:[80,81,81,81,81,81]},{ratings:[80,80,80,80,80,81]}]),81);
  assert.equal(teamOverall([{ratings:[80,80,80,80,80,80]},{ratings:[80,80,80,81,81,81]}]),80);
  for(const c of [...clubs,...localNations]){
    const xi=c.starters.map(i=>c.roster[i]);
    const expected=Math.round(xi.flatMap(p=>p.ratings).reduce((a,b)=>a+b,0)/(6*xi.length));
    assert.equal(teamOverall(xi),expected,c.label);
  }
});
