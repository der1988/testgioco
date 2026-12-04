import test from "node:test";
import assert from "node:assert/strict";
import {bikeSurface, boatWater, createVehicle, vehicleModes, seaSurface, wakeHeight, wakeWidth} from "../public/circuito/vehicles.js";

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
test("Circuito keeps only the motorcycle and motorboat experiments",()=>{
  assert.deepEqual(vehicleModes.map(x=>x.key),["moto","motoscafo"]);
});
test("Open water has traveling high crests, but the near shore is sheltered",()=>{
  const heights=(x,y)=>Array.from({length:120},(_,i)=>seaSurface(x,y,i/15).z);
  const amplitude=(a)=>Math.max(...a)-Math.min(...a);
  assert.ok(amplitude(heights(341,421))>24);
  assert.ok(amplitude(heights(32,421))<10);
});
test("Even off the throttle the hull pitches, rolls and heaves on the passing swells",()=>{
  const game=createVehicle(mode("motoscafo")),z=[],pitch=[],roll=[];
  for(let i=0;i<500;i++){
    game.step(1/60);
    z.push(game.state.z);pitch.push(game.state.pitch);roll.push(game.state.roll);
  }
  assert.ok(Math.max(...z)-Math.min(...z)>18);
  assert.ok(Math.min(...pitch)<-.15&&Math.max(...pitch)>.15);
  assert.ok(Math.min(...roll)<-.08&&Math.max(...roll)>.08);
});
test("Planing throws a wake with a raised crest which spreads and fades",()=>{
  assert.ok(wakeHeight(.35,120)>7 && wakeHeight(.35,24)<2);
  assert.ok(wakeWidth(1,100)>wakeWidth(.3,100));
  assert.equal(wakeHeight(4,120),0);
});
test("Motoscafo planes, retains sideways momentum and can reverse",()=>{
  const game=createVehicle(mode("motoscafo"));
  advance(game,2,{throttle:1,steer:.30});
  assert.ok(["in planata","sulla cresta"].includes(game.state.surface));
  assert.ok(speed(game.state)>80);
  advance(game,1,{steer:.72});
  assert.ok(game.state.slip>.3);
  assert.ok(speed(game.state)>26);
  advance(game,2,{brake:1});
  const s=game.state;
  const forward=s.vx*Math.cos(s.angle)+s.vy*Math.sin(s.angle);
  assert.ok(forward< -16);
});
test("The same straight throttle takes a different line and speed on a different swell phase",()=>{
  const a=createVehicle(mode("motoscafo")),b=createVehicle(mode("motoscafo"));
  b.state.time=1.5;
  advance(a,2,{throttle:.87});advance(b,2,{throttle:.87});
  assert.ok(Math.abs(a.state.angle-b.state.angle)>.06);
  assert.ok(Math.abs(speed(a.state)-speed(b.state))>4);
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
