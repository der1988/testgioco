import { test } from "node:test";
import assert from "node:assert/strict";
import { clubs, bodyLabel, clubPlayer } from "../public/football/match-rosters.js";

test("all starters and reserves have two bounded silhouette ratings",()=>{
  for(const club of clubs){
    const combinations=new Set(club.roster.map(p=>p.body.join()));
    assert.ok(combinations.size>=6,club.label+" "+club.edition);
    for(const player of club.roster){
      assert.equal(player.body.length,2);
      assert.ok(player.body.every(n=>Number.isInteger(n)&&n>=-1&&n<=1),player.name);
      assert.equal(clubPlayer(player.id),player);
      assert.ok(!bodyLabel(player.body).includes("undefined"));
    }
  }
});

test("representative physiques contrast, and a player retains his build between editions",()=>{
  const roster=clubs.flatMap(c=>c.roster);
  const known=name=>roster.find(p=>p.name===name);
  assert.deepEqual(known("Lionel Messi").body,[-1,0]);
  assert.deepEqual(known("Marco van Basten").body,[1,-1]);
  assert.deepEqual(known("Ruud Gullit").body,[1,1]);
  assert.deepEqual(known("Sergio Busquets").body,[1,-1]);
  const seen=new Map();
  for(const p of roster){
    if(seen.has(p.name))assert.deepEqual(seen.get(p.name),p.body,p.name);
    seen.set(p.name,p.body);
  }
});


test("three independent labels on each axis give nine combinations",()=>{
  const levels=[-1,0,1];
  assert.equal(new Set(levels.flatMap(h=>levels.map(b=>bodyLabel([h,b])))).size,9);
  assert.equal(bodyLabel([1,-1]),"Alto · Magro");
  assert.equal(bodyLabel([-1,1]),"Basso · Robusto");
});
