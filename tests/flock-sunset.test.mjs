import { test } from "node:test";
import assert from "node:assert/strict";
import { cloudPose, makeReflection, mirrorY, paintCloud, paintSunset, sunsetClouds, sunsetFrame } from "../src/games/flock-sunset.ts";
import { createFlockWake } from "../src/games/flock-wake.ts";

const record = () => {
  const calls = [];
  return { calls, rect: (...args) => calls.push(args) };
};

test("the calm sea mirrors the sky and sun without wind-driven animation", () => {
  const camera = { x: 54, y: -70 }, a = record(), b = record();
  const { horizon, sunX, sunY } = sunsetFrame(camera);
  paintSunset(a,0,camera);
  paintSunset(b,30,camera);
  assert.deepEqual(a.calls,b.calls);
  const surface = a.calls.filter(([, y]) => y > horizon);
  assert(surface.some(([x,y,w,,c]) =>
    y===mirrorY(sunY,horizon) && Math.abs(x+w/2-sunX)<1 && parseInt(c.slice(1,3),16)>210));
  assert.equal(surface.filter(([x,,w]) => x===0&&w===320).length,179-horizon);
});

test("birds and clouds keep their horizontal position in a tinted upside-down reflection",()=>{
  const canvas=record(), horizon=135;
  const mirror=makeReflection(canvas,horizon,.46);
  mirror.rect(107,80,3,1,"#302940");
  mirror.rect(114,95,9,4,"#e6afb0");
  assert.deepEqual(canvas.calls[0].slice(0,4),[107,mirrorY(80,horizon),3,1]);
  assert.notEqual(canvas.calls[0][4],"#302940");
  assert(canvas.calls.slice(1).every(([x,y,w,h,c])=>
    x===114 && y<mirrorY(80,horizon) && y>horizon && w===9 && h===1 && c!=="#e6afb0"));
  assert(mirrorY(80,horizon)>mirrorY(110,horizon));
});

test("clouds are world-fixed with depth parallax, never cycling through the horizon", () => {
  const far = sunsetClouds[0], near = sunsetClouds.at(-1), origin = { x: 0, y: 0 };
  const n = cloudPose(near,0,origin,43), f = cloudPose(far,0,origin,43);
  const nm = cloudPose(near,0,{x:40,y:25},43), fm = cloudPose(far,0,{x:40,y:25},43);
  assert(n.x - nm.x > (f.x - fm.x) * 4);
  assert(n.y - nm.y > (f.y - fm.y) * 4);
  assert(cloudPose(near,0,origin,120).scale - 1 > (cloudPose(far,0,origin,120).scale - 1) * 4);
  assert.deepEqual(cloudPose(near,0,origin,43),cloudPose(near,900,origin,43));
  for (const y of [-19000,-800,0,800,19000]){
    const a=record(), b=record(), camera={x:-1800,y};
    for (const layer of sunsetClouds){
      paintCloud(a,layer,98,camera,120);
      paintCloud(b,layer,400,camera,120);
    }
    if(y>=-800)assert(a.calls.length > 0);
    assert.deepEqual(a.calls,b.calls);
    assert(a.calls.every(([,y,,h])=>y>=0&&y+h<=sunsetFrame(camera).horizon-2));
  }
});

test("only fast low passes lift the water; ripples rise and subside locally",()=>{
  const wake=createFlockWake(), camera={x:0,y:0}, fly={x:0,z:30,vx:45,vy:16,vz:0};
  const get=()=>{const art=record();wake.draw(art,camera,135);return art.calls;};
  wake.step(.07,fly,27);
  wake.step(.07,{...fly,vx:0,vy:0},1);
  assert.equal(get().length,0);
  wake.step(.07,fly,2);
  wake.step(.09,fly,27);
  const ripples=get();
  assert(ripples.some(([,y])=>y<135),"water rises into the air");
  assert(ripples.some(([,y,w])=>y>135&&w>1),"brief surface rings");
  assert(ripples.every(([x])=>Math.abs(x-160)<13));
  wake.step(.54,fly,27);
  assert.equal(get().length,0);
});


test("on ascent the horizon and the sea leave the view; higher cloud banks enter from above",()=>{
  const sea={x:0,y:0}, above={x:0,y:-250}, high={x:0,y:-750}, extreme={x:0,y:-100000};
  assert(sunsetFrame(sea).horizon<180);
  assert(sunsetFrame(above).horizon>180);
  assert(sunsetFrame(high).horizon>sunsetFrame(above).horizon);
  const a=record();paintSunset(a,0,extreme);
  assert.equal(a.calls.length,180,"clear sky, no extended loops or mirrored water");
  assert(a.calls.every(([x,y,w,h])=>x===0&&y>=0&&y+h<=180&&w===320));
  const upper=sunsetClouds.find(layer=>layer.y===-83);
  const b=record(),c=record();
  paintCloud(b,upper,0,sea,43);
  paintCloud(c,upper,0,high,43);
  assert.equal(b.calls.length,0);
  assert(c.calls.length>20);
  assert(c.calls.every(([,y,,h])=>y>=0&&y+h<=180));
});
