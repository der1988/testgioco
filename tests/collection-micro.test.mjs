import test from "node:test";
import assert from "node:assert/strict";
import {entries} from "../public/insect/collections/micro.js";

const make=id=>entries.find(e=>e.id===id).animal.create();
const ticks=(g,n,input={})=>{for(let i=0;i<n;i++)g.step(1/120,input);};
const near=(x,y,n=1e-8)=>Math.abs(x-y)<n;

test("magnetic field rotates, thrust advances and analog level changes speed",()=>{
  const weak=make(130),strong=make(130);
  for(const g of [weak,strong]) ticks(g,65,{aim:{x:0,y:-1}});
  assert.equal(weak.state.y,96);
  assert(near(weak.state.a,-Math.PI/2,.03));
  ticks(weak,70,{pressure:.26});ticks(strong,70,{pressure:1});
  assert(strong.state.y<weak.state.y-15 && weak.state.y<90);
});
test("soil swimmer runs, tumbles without running, then uses its new heading",()=>{
  const g=make(131);
  ticks(g,90,{pressure:1}); assert(g.state.x>102);
  ticks(g,45,{secondary:1}); const {a,x,y}=g.state;
  assert(a>.65);
  ticks(g,65,{pressure:1});
  assert.equal(g.state.a,a);
  assert(g.state.x>x && g.state.y>y+8);
});
test("the yogurt brush locally raises and erases a persistent editable texture",()=>{
  const g=make(132),before=[...g.state.levels];
  ticks(g,120,{pressure:1});
  const high=Math.max(...g.state.levels),first=g.state.levels[0];
  assert(high>.9);
  assert.equal(first,before[0]);
  ticks(g,80);
  assert.equal(Math.max(...g.state.levels),high);
  ticks(g,140,{secondary:1});
  assert(Math.max(...g.state.levels)<.2);
});
test("cianobatterio points grow and curve toward the aimed light",()=>{
  const a=make(133),b=make(133);
  ticks(a,360,{aim:{x:-.82,y:-.62}});
  ticks(b,360,{aim:{x:.83,y:-.62}});
  assert(a.state.length>38 && a.state.points.length>4);
  assert(a.state.points.at(-1).x<151 && b.state.points.at(-1).x>170);
  assert.deepEqual(a.state.points[0],{x:155,y:151});
});
test("luminous particles track the moved vortex rather than just changing color",()=>{
  const a=make(134),b=make(134);
  ticks(a,78,{pressure:.8}); ticks(b,78);
  assert(a.state.particles.some(p=>p.glow>.3));
  assert(b.state.particles.every(p=>p.glow===0));
  assert(a.state.particles.some((p,i)=>Math.hypot(p.x-b.state.particles[i].x,p.y-b.state.particles[i].y)>7));
  ticks(a,55,{x:1,pressure:.8});
  assert(a.state.x>174);
  assert(a.state.trails.length>1,"dragging leaves a short-lived second vortex");
  ticks(a,15);
  assert(a.state.trails.length&&a.state.particles.some(p=>p.glow>.12));
  ticks(a,210);
  assert.equal(a.state.trails.length,0);
});
test("diatom grips a corner, banks at fixed radius, then coasts while released",()=>{
  const g=make(135);
  ticks(g,1,{pressure:1});
  assert.equal(g.state.anchor,0);
  const a=g.state.orbit,r=g.state.radius;
  ticks(g,43,{x:1,y:-1,pressure:1});
  assert(g.state.orbit>a+.5);
  assert(near(Math.hypot(g.state.x-149,g.state.y-91),r));
  const {x,y}=g.state;
  ticks(g,15);
  assert.equal(g.state.anchor,-1);
  assert(Math.hypot(g.state.x-x,g.state.y-y)>1);
});
test("paramecium chooses a side for turning and remains bounded at the droplet rim",()=>{
  const g=make(136);
  ticks(g,65,{aim:{x:0,y:1},pressure:.85});
  assert(g.state.a>.95);
  Object.assign(g.state,{x:220,y:97,a:.6,vx:0,vy:0});
  ticks(g,90,{aim:{x:1,y:.3},pressure:1});
  assert(g.state.rim);
  assert(g.state.slip>.4);
  assert(g.state.wakes.length>0);
  assert(g.state.y>103);
  assert(Math.hypot(g.state.x-160,g.state.y-90)<=62+1e-7);
});
test("amoeba transfers a conserved volume and only a narrow body can cross the gap",()=>{
  const weak=make(137),strong=make(137);
  ticks(weak,800,{aim:{x:1,y:0},pressure:.35});
  assert(weak.state.x<147);
  ticks(strong,340,{aim:{x:1,y:0},pressure:1});
  assert(strong.state.x>180);
  assert(strong.state.radius<7);
  assert(near(strong.state.bodyVolume+strong.state.extensionVolume,1));
  assert(near(strong.state.radius**2/121,strong.state.bodyVolume));
});
test("imaginary shell needs both halves to mate, then explicitly reopens",()=>{
  const g=make(138);
  const x=.9,y=-.38,aim={x:-.9,y:-.38};
  ticks(g,120,{x,y});
  assert(!g.state.latched);
  ticks(g,160,{x,y,aim});
  assert(g.state.latched);
  ticks(g,65,{x:-1,y:0,aim:{x:1,y:0}});
  assert(g.state.latched);
  ticks(g,1,{fix:true});
  assert(!g.state.latched);
});
test("the invented tail changes how the bead drifts",()=>{
  const flexible=make(139),stiff=make(139);
  ticks(flexible,130,{pressure:1});
  ticks(stiff,130,{pressure:1,secondary:1});
  assert(flexible.state.bend>.6 && stiff.state.bend<.05);
  assert(flexible.state.thrust>42 && stiff.state.thrust<2);
  assert(flexible.state.beat>stiff.state.beat*2);
  assert(flexible.state.wakes.length>0);
  assert(Math.hypot(flexible.state.x-stiff.state.x,flexible.state.y-stiff.state.y)>9);
});
test("all ten distinct game entries and previews paint the native pixel grid",()=>{
  assert.deepEqual(entries.map(e=>e.id),Array.from({length:10},(_,i)=>130+i));
  assert.equal(new Set(entries.map(e=>e.specimen[0])).size,10);
  for(const e of entries){
    const c=[];
    const g={fillRect(...a){c.push(a);}};
    e.animal.create().draw(g,1.3);
    assert.deepEqual(c[0],[0,0,320,180],e.specimen[0]);
    assert(c.length>80);
    c.length=0;
    e.animal.preview(g,1.3);
    assert(c.every(p=>p.every(Number.isInteger)),e.specimen[0]);
  }
});
