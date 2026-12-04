import test from "node:test";
import assert from "node:assert/strict";
import {bikeSurface, boatWater, createVehicle, vehicleModes} from "../public/circuito/vehicles.js";

const mode = key => vehicleModes.find(x=>x.key===key);
const speed = ({vx,vy}) => Math.hypot(vx,vy);
const advance = (game, seconds, controls = {}, fps = 60) => {
  for (let n=0;n<Math.round(seconds*fps);n++) game.step(1/fps,controls);
  return game.state;
};
test("Moto inclines under steering load and pitches forward as speed falls under braking",()=>{
  const game=createVehicle(mode("moto"));
  assert.equal(bikeSurface(game.state.x,game.state.y),"asfalto");
  advance(game,1,{throttle:1});
  assert.ok(speed(game.state)>60);
  advance(game,.75,{throttle:1,steer:.65});
  const turningSpeed=speed(game.state);
  assert.ok(game.state.lean>.4&&game.state.yaw>.5);
  advance(game,.5,{brake:1});
  assert.ok(game.state.transfer>.65);
  assert.ok(speed(game.state)<turningSpeed-.3*turningSpeed);
});
test("Moto and Motoscafo preserve an independent short physics trail and reset it",()=>{
  for(const key of ["moto","motoscafo"]){
    const game=createVehicle(mode(key));
    advance(game,2,{throttle:1,steer:.21});
    assert.ok(game.trace.length>8);
    assert.ok(game.trace.every((point,i,array)=>!i||point.t>array[i-1].t));
    game.reset();
    assert.equal(game.trace.length,0);
    assert.equal(game.state.x,game.mode.x);
    assert.equal(speed(game.state),0);
  }
});
test("Elicottero needs the collective to lift, gains inertia in cyclic flight, and lands without going underground",()=>{
  const game=createVehicle(mode("elicottero"));
  const home=advance(game,1,{pitch:1});
  assert.equal(home.z,0);
  const x0=home.x,y0=home.y;
  advance(game,1,{throttle:.83});
  assert.ok(game.state.z>14&&game.state.vz>26);
  advance(game,2,{pitch:.85,steer:.29});
  assert.ok(game.state.z>40&&speed(game.state)>38);
  assert.ok(Math.hypot(game.state.x-x0,game.state.y-y0)>55);
  advance(game,9,{brake:.49});
  assert.equal(game.state.z,0);
  assert.equal(game.state.vz,0);
  assert.ok(speed(game.state)<1);
});
test("Motoscafo planes, retains sideways momentum and can reverse",()=>{
  const game=createVehicle(mode("motoscafo"));
  advance(game,2,{throttle:1,steer:.30});
  assert.equal(game.state.surface,"in planata");
  assert.ok(speed(game.state)>85);
  advance(game,1,{steer:.72});
  assert.ok(game.state.slip>.3);
  assert.ok(speed(game.state)>26);
  advance(game,2,{brake:1});
  const s=game.state;
  const forward=s.vx*Math.cos(s.angle)+s.vy*Math.sin(s.angle);
  assert.ok(forward< -16);
});
test("Motoscafo cannot drive through an island even when entering it head-on at speed",()=>{
  const game=createVehicle(mode("motoscafo"));
  Object.assign(game.state,{x:420,y:335,vx:110,vy:0,angle:0});
  assert.equal(boatWater(548,336),false);
  for(let i=0;i<240;i++){
    game.step(1/120,{throttle:1});
    assert.ok(boatWater(game.state.x,game.state.y,6));
  }
  assert.ok(game.state.x<462);
});
test("Circuit vehicles have the same physics at 30 Hz and 120 Hz rendering",()=>{
  for(const config of vehicleModes){
    const a=createVehicle(config), b=createVehicle(config), controls={steer:.34,throttle:.72,pitch:.42,handbrake:.13};
    advance(a,3,controls,30);advance(b,3,controls,120);
    assert.deepEqual(a.state,b.state);
    assert.deepEqual(a.trace,b.trace);
  }
});
