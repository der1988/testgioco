import test from "node:test";
import assert from "node:assert/strict";
import {masterClubs, masterKits, masterRosterSnapshot} from "../public/football/master-rosters.js";
import {masterPrice,createMasterLeague,masterNext} from "../public/football/master-league.js";
import {teamOverall} from "../public/football/match-overall.js";

const overall=club=>teamOverall(club.starters.map(i=>club.roster[i]));

test("Master League ships a weak fictional Milan and fourteen dated, sourced Serie A clubs",()=>{
  assert.match(masterRosterSnapshot,/^2026-12-/);
  const [milan,...rivals]=masterClubs;
  assert.equal(milan.label,"Milan");
  assert.equal(rivals.length,14);
  assert(milan.roster.every(p=>p.fictional));
  assert(overall(milan)<Math.min(...rivals.map(overall)));
  assert(rivals.every(c=>c.edition==="2026/27"&&c.source.startsWith("https://www.legaseriea.it/team/")&&c.roster.every(p=>!p.fictional)));
  for(const club of masterClubs){
    assert.equal(club.roster.length,21);
    assert.equal(new Set(club.roster.map(p=>p.number)).size,21);
    assert.equal(club.roster[club.starters[0]].role,"POR");
    assert(club.roster.filter(p=>p.role==="POR").length>=2);
    assert(masterKits(milan,club).every(k=>Number.isInteger(k)&&k>=0&&k<=18));
  }
  assert.equal(new Set(masterClubs.flatMap(c=>c.roster.map(p=>p.id))).size,315);
  const first=masterNext(createMasterLeague(masterClubs));
  assert(first.opponentIndex>0&&!first.bye);
  const prices=rivals.flatMap(c=>c.roster.map(masterPrice));
  assert(new Set(prices).size>=10);
});
