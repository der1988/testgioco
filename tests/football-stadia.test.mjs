import test from "node:test";
import assert from "node:assert/strict";
import {clubs} from "../public/football/match-rosters.js";
import {masterClubs} from "../public/football/master-rosters.js";
import {stadiumFor,stadiumVenues,stadiumScene,paintStadium} from "../public/football/stadium-intro.js";

test("the historical teams and current Master League all have the correct stadium mapping",()=>{
  assert.equal(stadiumFor({crest:"milan"}),stadiumFor({crest:"inter"}));
  assert.equal(stadiumFor({crest:"roma"}),stadiumFor({crest:"lazio"}));
  assert.equal(new Set(masterClubs.map(c=>stadiumFor(c).id)).size,13);
  assert.equal(new Set(clubs.map(c=>stadiumFor(c).id)).size,6);
  assert.equal(stadiumFor(clubs.find(c=>c.crest==="barcelona")).name,"Camp Nou");
  assert.equal(stadiumFor(clubs[0],3).name,"Park Grass");
  for(const c of [...clubs,...masterClubs])assert.match(stadiumFor(c).source,/^https:\/\//);
});

test("stadiums differ in geometry, and midpoint/end projections produce no invalid coordinates",()=>{
  const geometry=new Set();
  for(const v of stadiumVenues.filter(Boolean)){
    const world=stadiumScene(v,{color:"#ce5362"},{color:"#4c88b7"},false);
    geometry.add(JSON.stringify([world.faces.map(f=>f.points),world.flat.map(f=>f.points)]));
    for(const phase of [0,.38,.72,1]){
      let ops=0;
      const count=(...args)=>{assert(args.every(Number.isFinite));ops++;};
      paintStadium({fillRect:count,beginPath(){},moveTo:count,lineTo:count,closePath(){},stroke(){},fill(){}},world,phase,4.1);
      assert(ops>=50,"stadium rendered "+v.name);
    }
  }
  assert.equal(geometry.size,stadiumVenues.length-1);
});
