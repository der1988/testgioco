import { test } from "node:test";
import assert from "node:assert/strict";
import { createClimbEncounters } from "../public/atletica/climb-encounters.js";

const FLOOR=354,TOP=FLOOR-24-3000,dt=1/120;
function game(y=180){
  const s={time:0,x:192,y,vx:0,vy:0,checkpoint:0,hands:[
    {x:176,y:y-24,stamina:30,grip:null,pressure:0},
    {x:207,y:y-24,stamina:45,grip:null,pressure:0},
  ]};
  const encounter=createClimbEncounters({floor:FLOOR,top:TOP});
  function tick(n=1,fn){
    for(let i=0;i<n;i++){
      s.time+=dt;
      encounter.step(s,dt,fn?.()??[]);
    }
  }
  return {s,encounter,tick};
}

test("bonus waits for a real trigger and restores only the hand actually touching it",()=>{
  const {s,encounter,tick}=game();
  tick(680);
  const pouch=encounter.state.bonus;
  assert.ok(pouch);
  assert.equal(pouch.side,0,"guides the tired hand");
  s.hands[1].x=pouch.x;s.hands[1].y=pouch.y;
  tick(2);
  assert.equal(s.hands[1].stamina,45,"contact without grip has no effect");
  s.hands[0].pressure=.9; // remote trigger has no effect
  tick();
  assert.ok(encounter.state.bonus);
  s.hands[1].pressure=.9;
  tick();
  assert.deepEqual(s.hands.map(h=>h.stamina),[30,81]);
  assert.equal(encounter.state.lastEvent.kind,"bonus");
  assert.equal(encounter.state.lastEvent.side,1);
  assert.equal(encounter.state.lastEvent.amount,36);
  assert.equal(encounter.state.bonus,null);
});

test("a real free-hand sweep shooes the bird, a frozen or gripped hand does not",()=>{
  const {s,encounter,tick}=game();
  tick(1130);
  const b=encounter.state.bird;
  assert.ok(b);
  assert.equal(b.phase,"hover");
  const h=s.hands[0];
  Object.assign(h,{x:b.x,y:b.y,grip:{x:b.x,y:b.y}});
  tick(4,()=>[{movement:1}]);
  assert.equal(b.phase,"hover");
  h.grip=null;
  tick(4,()=>[{movement:1}]);
  assert.equal(b.phase,"hover");
  tick(3,()=>{h.x+=.7;return [{movement:.8}];});
  assert.equal(b.phase,"leave");
  assert.equal(encounter.state.lastEvent.kind,"shoo");
  assert.equal(encounter.state.lastEvent.side,0);
  assert.deepEqual(s.hands.map(h=>h.stamina),[30,45]);
});

test("rockfall warns, can be dodged, and is restricted to exposed altitude",()=>{
  const low=game(200);
  low.tick(1730);
  assert.equal(low.encounter.state.stone,null);
  assert.equal(low.encounter.state.stoneIndex,0);
  for(const dodge of [true,false]){
    const {s,encounter,tick}=game(-900);
    tick(1610);
    const r=encounter.state.stone;
    assert.ok(r);
    assert.equal(r.phase,"warning");
    const y=r.y;
    tick(45);
    assert.equal(r.y,y,"warning is stationary");
    if(dodge)s.x=252;
    tick(240);
    const e=encounter.state.lastEvent;
    assert.equal(r.hit,!dodge);
    assert.equal(e.kind==="stone",!dodge);
    if(!dodge)assert.ok(s.vy>=21&&s.vx!==0);
  }
});

test("reset clears transient encounters and reschedules against the current clock",()=>{
  const {s,tick,encounter}=game();
  tick(705);
  assert.ok(encounter.state.bonus);
  encounter.reset(s);
  assert.equal(encounter.state.bonus,null);
  tick(580);
  assert.equal(encounter.state.bonus,null);
  tick(35);
  assert.ok(encounter.state.bonus);
});
