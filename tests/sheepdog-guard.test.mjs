import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

const idle = {x:0,y:0,held:()=>false,pressed:()=>false};
const dt=1/120;
const tick = (world,n,extra={})=>{
  for(let i=0;i<n;i++) world.step(dt,{...idle,...extra});
};
const delta = (a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));

test("Sheepdog keeps a moving gate lock and drives the black wolf away by barking",async t=>{
  const vite=await createServer({server:{middlewareMode:true,hmr:false}});
  try{
    const {createSheepdogWorld,sheepPen,sheepdog}=await vite.ssrLoadModule("/src/oddities/sheepdog.ts");
    const gate={x:sheepPen.left,y:(sheepPen.gateTop+sheepPen.gateBottom)*.5};
    const radius=dog=>Math.hypot(dog.x-gate.x,dog.y-gate.y);
    const bearing=dog=>Math.atan2(gate.y-dog.y,gate.x-dog.x);
    await t.test("LS can orbit without turning the muzzle or drifting from the gate",()=>{
      const world=createSheepdogWorld(undefined,()=>.5),s=world.state;
      const before=radius(s.dog), initial=s.dog.y;
      tick(world,90,{x:1,rightTrigger:.9});
      assert(s.locked && Math.abs(s.dog.y-initial)>40);
      assert(Math.abs(radius(s.dog)-before)<1.6);
      assert(Math.abs(delta(s.heading,bearing(s.dog)))<1e-8);
      tick(world,45,{y:-1,rightTrigger:1});
      assert(radius(s.dog)<before-24);
      tick(world,60,{y:-1,rightTrigger:0});
      assert(!s.locked && Math.abs(delta(s.heading,bearing(s.dog)))>.6);
      assert(/\bS\b/.test(sheepdog.controls));
    });
    await t.test("A far bark does not work; one nearby is enough and the flock stays intact",()=>{
      const calls=[],world=createSheepdogWorld({effect(){},sound(tone){calls.push(tone);}},()=>.5),s=world.state;
      tick(world,Math.ceil(s.nextWolf/dt)+1);
      const wolf=s.wolf;
      assert(wolf && wolf.retreatAt===undefined);
      const before={x:wolf.x,y:wolf.y};
      tick(world,1,{pressed:key=>key==="a"});
      tick(world,86);
      assert(wolf.retreatAt===undefined);
      assert(Math.hypot(before.x-wolf.x,before.y-wolf.y)>21);
      assert(s.flock.length===9);
      assert(s.total===0&&s.completed===0&&s.barks===1);
      Object.assign(s.dog,{x:wolf.x-30,y:wolf.y,vx:0,vy:0});
      tick(world,1,{pressed:key=>key==="a"});
      tick(world,38);
      assert(wolf.retreatAt!==undefined);
      const fleeFrom={x:wolf.x,y:wolf.y};
      tick(world,36);
      assert(Math.hypot(wolf.x-fleeFrom.x,wolf.y-fleeFrom.y)>12 || !s.wolf);
      tick(world,720);
      assert(!s.wolf && s.nextWolf>s.time);
      assert.equal(s.barks,2);
      assert(s.flock.length===9 && !s.completed);
      assert(calls.includes("night")&&calls.includes("bounce"));
      tick(world,Math.ceil((s.nextWolf-s.time)/dt)+1);
      assert(s.wolf&&s.wolf!==wolf&&s.wolf.retreatAt===undefined);
    });
    await t.test("render distinguishes a black wolf and holds the sandbox outcome",()=>{
      const game=sheepdog.create({effect(){},sound(){}});
      for(let f=0;f<2530;f++)game.step(dt,idle);
      const pixels=[];
      game.draw({rect(x,y,w,h,color){ assert([x,y,w,h].every(Number.isFinite));pixels.push(color); }});
      assert(pixels.includes("#232832"));
      assert.equal(game.outcome(),undefined);
    });
  }finally{await vite.close();}
});
