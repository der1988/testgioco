import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { clubPlayer, clubs, formations, roles } from "../public/football/match-rosters.js";

test("the friendly lineup is 11 distinct world players per team with six attributes",()=>{
  assert.equal(roles.length,6);
  assert.deepEqual(clubs.slice(0,2).map(c=>c.edition),["1988/89","2026/27"]);
  const all=clubs.flatMap(c=>c.roster);
  assert.equal(new Set(all.map(p=>p.id)).size,all.length);
  for(const club of clubs){
    assert.equal(new Set(club.starters).size,11);
    assert.equal(club.roster[club.starters[0]].role,"POR");
    assert.equal(club.starters.slice(1).some(i=>club.roster[i].role==="POR"),false);
    assert(club.roster.filter(p=>p.role==="POR").length>=2);
    for(const p of club.roster){
      assert.equal(clubPlayer(p.id),p);
      assert.equal(p.ratings.length,6);
      assert(p.ratings.every(n=>Number.isInteger(n)&&n>=1&&n<=99));
      assert(p.look.every(n=>Number.isInteger(n)&&n>=0&&n<=5));
    }
  }
  for(const form of formations)assert.equal(form.lines.reduce((a,b)=>a+b),10);
});

test("production WASM exports the football match interface but not the QA hook",async()=>{
  const wasm=await WebAssembly.compile(await readFile(new URL("../public/football/football-engine.wasm",import.meta.url)));
  assert(WebAssembly.Module.exports(wasm).length>20);
  const glue=await readFile(new URL("../public/football/football-engine.js",import.meta.url),"utf8");
  for(const name of ["config","player","get","selected","selected_slot","radar","queue","clear_queue","speed","kits","style","switch"])
    assert(glue.includes("_football_lab_match_"+name));
  assert(glue.includes("_football_lab_setpiece_input") && glue.includes("_football_lab_setpiece_active"));
  assert(glue.includes("_football_lab_power") && glue.includes("_football_lab_cancel_kick_charge"));
  assert(!glue.includes("_football_lab_match_qa") && !glue.includes("_football_lab_setpiece_qa_guide"));
});
