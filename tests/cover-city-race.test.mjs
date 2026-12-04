import test from "node:test";
import assert from "node:assert/strict";
import {rampage,superSprint} from "../public/cover/games/city-race.js";

const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const step=(g,n,i)=>{for(let j=0;j<n;j++)g.step(1/60,i);};
const angle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
test("Colossale climbs, breaks individual machine bays and can detach even with Up held",()=>{
 const g=rampage.create(),s=g.state;
 step(g,42,{x:-.7,y:-.88,a:true});
 assert.ok(s.attached);
 assert.ok(s.y<168);
 assert.ok(s.score>0&&s.blocks[0].cells.some(c=>c.life===0));
 const y=s.y;
 g.step(1/60,{y:-1,bp:true});
 assert.equal(s.attached,null);assert.ok(s.y<y);
});

test("Colossale completes three destructible districts using normal moves and attacks",()=>{
 const g=rampage.create(),s=g.state;
 for(let i=0;i<60*140&&s.phase==="play";i++){
   const building=s.attached??s.blocks.find(x=>!x.fall&&!x.gone);
   const p={a:true};
   if(building){
     const dist=c=>Math.hypot(c.x+c.w/2-s.x,c.y+19-s.y);
     const cell=building.cells.filter(c=>c.life>0).sort((a,b)=>dist(a)-dist(b))[0];
     const x=cell?cell.x+cell.w/2:building.x+building.w/2, y=cell?cell.y+19:building.top+11;
     p.x=clamp((x-s.x)/12,-1,1);
     p.y=s.attached?clamp((y-s.y)/12,-1,1):Math.abs(x-s.x)<18?-1:0;
   }
   g.step(1/60,p);
 }
 assert.equal(s.phase,"won");assert.equal(s.stage,3);assert.ok(s.score>1000);
 assert.ok(s.blocks.every(b=>b.gone));
 const retry=rampage.create();
 retry.state.clock=.08;
 step(retry,8,{});
 assert.equal(retry.status().phase,"lost");
 assert.equal(rampage.create().state.energy,100);
});

function raceInput(g){
 const c=g.state.cars[0],t=g.course,n=t.nearest(c.x,c.y);
 const aim=t.at(n.arc+10+c.speed*.11),look=t.at(n.arc+22+c.speed*.28);
 const steering=angle(c.angle,Math.atan2(aim.y-c.y,aim.x-c.x));
 const speed=clamp(86-Math.abs(angle(n.angle,look.angle))*32-Math.abs(steering)*14,24,90);
 return {x:clamp(steering*2.35,-1,1),r2:clamp((speed-c.speed)*.065+.40,.10,1),
   l2:c.speed>speed+9?clamp((c.speed-speed-9)*.055,0,.62):0};
}
test("Micro Sprint opens a standing start, completes all three courses and validates full laps",()=>{
 const g=superSprint.create(),s=g.state,car=s.cars[0],x=car.x;
 step(g,110,{r2:1});
 assert.equal(car.x,x);assert.ok(s.countdown>0);
 let moved=false;
 for(let i=0;i<60*210&&s.phase==="play";i++){
   g.step(1/60,raceInput(g));
   if(Math.abs(s.cars[1].vx)+Math.abs(s.cars[1].vy)>25)moved=true;
 }
 assert.equal(g.status().phase,"won");assert.equal(s.stage,3);
 assert.ok(s.cars[0].laps===4&&moved&&s.rank<=2&&s.score>900);
});

test("Micro Sprint cannot claim a lap by crossing the start without the preceding gates",()=>{
 const g=superSprint.create(),s=g.state;step(g,127,{});
 const car=s.cars[0],gate=g.course.gates[0];
 Object.assign(car,{x:gate.x-2*Math.cos(gate.angle),y:gate.y-2*Math.sin(gate.angle),angle:gate.angle,
   vx:57*Math.cos(gate.angle),vy:57*Math.sin(gate.angle)});
 step(g,6,{r2:.7});
 assert.equal(car.laps,0); assert.equal(car.gate,1);
 s.clock=129.99;g.step(1/60,{});
 assert.equal(g.status().phase,"lost");
});

test("both games draw real independently styled frames without loading assets",()=>{
 for(const cover of [rampage,superSprint]){
   const calls=new Map();
   const c=new Proxy({},{
     get(obj,key){return obj[key]??((...args)=>{for(const n of args)if(typeof n==="number")assert.ok(Number.isFinite(n));
       calls.set(key,(calls.get(key)??0)+1);});},
   });
   const g=cover.create();g.draw(c);
   assert.ok(calls.get("fillRect")>100);assert.ok(calls.get("fillText")>=2);
 }
});
