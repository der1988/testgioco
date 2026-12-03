import { test, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

const server = await createServer({server:{middlewareMode:true,hmr:false}});
after(()=>server.close());
const {createOrbitaLuce,orbitaLuce} = await server.ssrLoadModule("/src/oddities/orbita-luce.ts");
const input=(patch={})=>({x:0,y:0,held:()=>false,pressed:()=>false,...patch});
const dt=1/120;
const tick=(g,n,i)=>{for(let j=0;j<n;j++)g.step(dt,input(i));};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

test("analog gravity acts on the inertial lamp, not on the moth or field source",()=>{
  const pull=createOrbitaLuce(), faint=createOrbitaLuce(), push=createOrbitaLuce();
  const calm=createOrbitaLuce(), cancel=createOrbitaLuce();
  tick(pull,1,{rightTrigger:1});
  tick(faint,1,{rightTrigger:0.45});
  tick(push,1,{leftTrigger:1});
  tick(calm,1,{});
  tick(cancel,1,{rightTrigger:0.76,leftTrigger:0.76});
  assert(pull.state.lamp.vx<faint.state.lamp.vx && faint.state.lamp.vx<0);
  assert(push.state.lamp.vx>0);
  assert.deepEqual(cancel.state.lamp,calm.state.lamp);
  assert.equal(cancel.state.net,0);
  assert.deepEqual(pull.state.core,calm.state.core);
  assert(Math.abs(pull.state.moth.vx-calm.state.moth.vx)<Math.abs(pull.state.lamp.vx)*0.02,
    "moth only sees the tiny immediate change in the lamp’s position");
  const x=pull.state.lamp.x, vx=pull.state.lamp.vx;
  tick(pull,6,{});
  assert(pull.state.lamp.x<x && pull.state.lamp.vx>vx,"lamp retains inertial motion while settling");
});

test("the lamp carries a real gust of momentum past the core after release",()=>{
  const g=createOrbitaLuce();
  tick(g,77,{x:1,y:.3});
  tick(g,40,{rightTrigger:1});
  const launch={...g.state.lamp};
  const speed=Math.hypot(launch.vx,launch.vy);
  assert(speed>75);
  tick(g,90,{});
  const travelled=dist(launch,g.state.lamp);
  const oldDragDistance=speed*(1-Math.exp(-2.15*.75))/2.15;
  assert.equal(g.state.net,0);
  assert(travelled>oldDragDistance*1.6,"releasing preserves substantially more travel");
  assert(g.state.lamp.x>g.state.core.x+17,"the lamp coasts past the attraction point without an added shove");
  assert(Math.hypot(g.state.lamp.vx,g.state.lamp.vy)<speed,"release adds no velocity");
});

test("walls stop real movement; a lamp hitting one remains retrievable",()=>{
  const g=createOrbitaLuce();
  Object.assign(g.state.core,{x:58,y:73});
  Object.assign(g.state.lamp,{x:76,y:73,vx:0,vy:0});
  let target=0;
  for(let j=0;j<180;j++){
    tick(g,1,{leftTrigger:1});
    target=Math.max(target,g.state.lamp.x);
  }
  assert(target>91 && target<=95+1e-8);
  assert(g.state.lamp.x<=95+1e-8);
  tick(g,156,{rightTrigger:1});
  assert(g.state.lamp.x<72);
  for(let j=0;j<106;j++)tick(g,1,{x:1});
  assert(g.state.core.x<=95+1e-8);
});

test("the three flowers can be reached with ordinary stick movement and R2 along opposite wall gaps",()=>{
  const g=createOrbitaLuce();
  function guide(x,y,wait=180){
    for(let n=0;n<460;n++){
      const dx=x-g.state.core.x,dy=y-g.state.core.y,r=Math.hypot(dx,dy);
      if(r<1.6)break;
      g.step(dt,input({ x:dx/Math.max(1,r),y:dy/Math.max(1,r),rightTrigger:1 }));
    }
    assert(dist(g.state.core,{x,y})<2);
    tick(g,wait,{rightTrigger:1});
  }
  guide(74,129); assert.equal(g.state.lit,1);
  guide(86,137,135); guide(131,137,135);
  guide(152,66); assert.equal(g.state.lit,2);
  guide(176,57,120); guide(228,57,140);
  guide(269,125,225);
  assert.equal(g.state.lit,3);
  assert.equal(g.outcome(),"win");
  assert.equal(g.score(),300);
});

test("the new Basic cartridge advertises the same analog and digital controls it consumes",()=>{
  assert.equal(orbitaLuce.name,"ORBITA DI LUCE");
  assert.match(orbitaLuce.controls,/R2 \/ A ATTIRA/);
  assert.match(orbitaLuce.controls,/L2 \/ S RESPINGI/);
  const g=orbitaLuce.create({effect(){},sound(){}});
  g.step(dt,input({held:button=>button==="a"}));
  assert.match(g.hud(),/R2 100%/);
  assert.equal(g.outcome(),undefined);
});

test("the moth has a distinct changing silhouette and the lamp retains a separate warm light",()=>{
  const g=createOrbitaLuce();
  function raster(draw){
    const marks=new Map();
    draw({rect(x,y,w,h,color){
      for(let j=0;j<Math.round(h);j++)for(let i=0;i<Math.round(w);i++)
        marks.set([Math.round(x)+i,Math.round(y)+j].join(","),color);
    }});
    return marks;
  }
  const lamp=[g.state.lamp.x,g.state.lamp.y].join(",");
  const a=raster(ctx=>g.draw(ctx));
  g.state.clock=.08;
  const b=raster(ctx=>g.draw(ctx));
  const wing="#f2dec0",head="#f7e6cb";
  const wings=map=>[...map].filter(([,color])=>color===wing).map(([at])=>at);
  assert.notDeepEqual(wings(a),wings(b));
  assert(wings(a).length>3&&wings(b).length>3);
  assert([...b.values()].includes(head));
  assert.equal(a.get(lamp),"#fff1c6");
  assert([...raster(ctx=>orbitaLuce.preview(ctx,1)).values()].includes(head));
});

test("obstruction blocks visible lamp motes rather than suggesting light through solid bark",()=>{
  const g=createOrbitaLuce();
  Object.assign(g.state.lamp,{x:91,y:72});
  const motes=[];
  g.draw({rect(x,y,w,h,c){if(c==="#9d916d"||c==="#536a58")motes.push({x,y});}});
  assert(motes.length>6);
  assert(motes.every(p=>p.x<100),"no rays or motes pass through the first physical obstacle");
});

test("a flying moth uses restrained flutter and hush callbacks",()=>{
  const sounds=[];
  const g=createOrbitaLuce({effect(){},sound(tone){sounds.push(tone);}});
  tick(g,42,{x:1,rightTrigger:1});
  tick(g,360,{x:-1,rightTrigger:1});
  const flutters=sounds.filter(x=>x==="flutter").length;
  assert(flutters>=1&&flutters<=2);
  assert.equal(sounds.filter(x=>x==="night").length,1);
});

test("the swaying leaf’s visible position controls a real lamp collision",()=>{
  function brush(phase){
    const g=createOrbitaLuce();
    g.state.clock=phase;
    Object.assign(g.state.lamp,{x:150,y:151,vx:100,vy:0});
    tick(g,4);
    let at;
    g.draw({rect(x,y,w,h,c){if(c==="#71845d"&&w===12)at={x,y};}});
    assert(at);
    return {at,x:g.state.lamp.x,vx:g.state.lamp.vx};
  }
  const inReach=brush(0), shiftedAway=brush(1.15);
  assert(shiftedAway.at.x>inReach.at.x+6);
  assert(inReach.vx<0,"the lamp brushes and bounces off the leftmost leaf position");
  assert(inReach.x<=inReach.at.x-5);
  assert(shiftedAway.vx>0&&shiftedAway.x>inReach.x+1,
    "the moved leaf opens the same route");
});
