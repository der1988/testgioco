import {test} from "node:test";
import assert from "node:assert/strict";
import {createParking} from "../public/circuito/physics.js";
import {createOccupancy} from "../public/circuito/occupancy.js";
import {layout} from "../public/circuito/lot.js";

test("the driver walks to another door, enters and keeps the first vehicle in the lot",()=>{
  const game=createParking(layout), walk=createOccupancy(game,layout);
  const first=game.state.car, {x,y}=first;
  assert.equal(walk.interact(),"exit");
  assert.equal(game.state.inCar,false);
  assert(walk.state.player.x<first.x);
  for(let i=0;i<60;i++)walk.step(1/60,-1,.30);
  assert.equal(walk.state.nearVehicle,"south-suv");
  assert.equal(walk.interact(),"enter");
  assert.equal(game.state.inCar,true);
  assert.equal(game.state.car.id,"south-suv");
  assert.equal(walk.state.player,null);
  assert.deepEqual({x:first.x,y:first.y},{x,y});
  assert(game.solids.includes(first));
});
test("you cannot get out of a moving car or walk through an occupied parking bay",()=>{
  const game=createParking(layout), walk=createOccupancy(game,layout);
  for(let i=0;i<60;i++)game.step(1/120,{throttle:1});
  assert.equal(walk.interact(),"moving");
  assert.equal(game.state.inCar,true);
  game.reset();walk.reset();
  assert.equal(walk.interact(),"exit");
  // Move straight toward the third vehicle, then continue into its body.
  const target=game.state.vehicles.find(v=>v.id==="south-suv");
  for(let i=0;i<160;i++)walk.step(1/60,-1,0);
  assert(Math.abs(walk.state.player.y-target.y)>target.length*.5||
         Math.abs(walk.state.player.x-target.x)>=target.width*.5,
         "the driver cannot stand inside a parked car");
});
