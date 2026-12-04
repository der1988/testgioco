import {ridesAt} from "../public/insect/collembolo-creatures.js";
import test from "node:test";
import assert from "node:assert/strict";
import { createCollembolo, drawCollemboloPreview } from "../public/insect/collembolo.js";

const frame = 1 / 120;

function advance(room, predicate, input, cap = 600) {
  for (let i = 0; i < cap && !predicate(room.state); i++) room.step(frame, input);
  assert.ok(predicate(room.state));
}

test("holding pressure crouches without leaving the ground; the peak sets the jump on release", () => {
  const weak = createCollembolo(), strong = createCollembolo();
  for (const room of [weak, strong]) advance(room, (s) => s.x >= 90, { x: 1 });
  for (let i = 0; i < 10; i++) {
    weak.step(frame, { pressure: 0.19 });
    strong.step(frame, { pressure: i < 5 ? 0.86 : 0.5 });
  }
  assert.equal(weak.state.charge, 0.19);
  assert.equal(strong.state.charge, 0.86);
  assert.notEqual(weak.state.contact, null);
  assert.notEqual(strong.state.contact, null);
  for (const room of [weak, strong]) room.step(frame);
  assert.equal(weak.state.contact, null);
  assert.equal(strong.state.contact, null);
  assert.ok(strong.state.vy < weak.state.vy - 100);
  assert.ok(Math.abs(strong.state.vx) < 0.001);
  assert.equal(strong.state.charge, 0);
});

test("crawling onto the sloped facing establishes contact and launches distinctly outward", () => {
  const room = createCollembolo();
  advance(room, (s) => s.x > 128, { x: 1 });
  assert.equal(room.state.contact, 5);
  assert.ok(room.state.y < 130);
  room.step(frame, { pressure: 0.7 });
  const start = { x: room.state.x, y: room.state.y };
  room.step(frame);
  assert.equal(room.state.contact, null);
  assert.ok(room.state.vx < -140 && room.state.vy < -60);
  assert.ok(room.state.x < start.x && room.state.y < start.y);
  assert.equal(room.state.launches.length, 1);
  advance(room, (s) => s.contact !== null, {});
  assert.ok(room.state.y > start.y);
  assert.ok(room.state.x >= -465 && room.state.x < 38);
});

test("digital hold acts as a progressive trigger, and releasing in midair cannot double jump", () => {
  const room = createCollembolo();
  for (let i = 0; i < 48; i++) room.step(frame, { action: true });
  assert.ok(room.state.charge > 0.7);
  room.step(frame);
  const count = room.state.launches.length;
  assert.equal(count, 1);
  for (let i = 0; i < 8; i++) room.step(frame, { action: true });
  assert.equal(room.state.contact, null);
  const previous = room.state.vy;
  room.step(frame);
  assert.ok(room.state.vy > previous);
  assert.equal(room.state.launches.length, count);
});

test("native integer pixel safari renders an animation as well as a playable view", () => {
  let total = 0;
  const ctx = { fillRect(...p) { assert.ok(p.every(Number.isInteger)); total++; } };
  const room = createCollembolo();
  room.draw(ctx, 1.3);
  assert.ok(total > 1800);
  const old = total;
  drawCollemboloPreview(ctx, 1.6);
  assert.ok(total > old + 1800);
});

test("the path scrolls left and right across the old room edges without seams", () => {
  const east=createCollembolo(),west=createCollembolo();
  advance(east,s=>s.x>673,{x:1},2400);
  advance(west,s=>s.x< -402,{x:-1},2200);
  assert(east.state.camera>400&&west.state.camera< -425);
  assert(east.state.contact!==null&&west.state.contact!==null);
  const xEast=east.state.x,xWest=west.state.x;
  advance(east,s=>s.x<xEast-80,{x:-1},520);
  advance(west,s=>s.x>xWest+80,{x:1},520);
  assert(east.state.y<171&&west.state.y<171);
});

test("extended bark allows a floor route, a top landing, and repels from the underside", () => {
  const under=createCollembolo(),over=createCollembolo();
  advance(under,s=>s.x>=410,{x:1},1800);
  assert(under.state.y>152);
  under.step(frame,{pressure:.65});
  under.step(frame);
  advance(under,s=>s.contact!==null,{},240);
  assert(under.state.y>104&&under.state.y<119&&Math.abs(under.state.angle)>2.3);
  const x=under.state.x;
  advance(under,s=>s.x>x+5,{x:1},100);
  under.step(frame,{pressure:.48});under.step(frame);
  assert(under.state.contact===null&&under.state.vy>50);
  advance(under,s=>s.contact!==null,{},180);
  assert(under.state.y>145);

  advance(over,s=>s.x>=320,{x:1},1300);
  over.step(frame,{pressure:.89});over.step(frame,{x:1});
  advance(over,s=>s.contact!==null,{x:1},300);
  assert(over.state.x>375&&over.state.y<91);
});

test("the springtail grabs a passing beetle's toe, climbs onto its back and rides with it",()=>{
  const k=createCollembolo(),s=k.state,dt=1/120;
  for(let f=0;f<120&&!s.ride;f++)k.step(dt,{x:-1,fix:true});
  assert.equal(s.ride?.id,"beetle-near");
  const from=s.y;
  for(let f=0;f<94;f++)k.step(dt,{x:1});
  assert.equal(s.ride?.kind,"walk");
  assert(s.y<from-24,"climbing the same articulated leg reaches the beetle's body");
  const {x,y}=s;
  for(let f=0;f<50;f++)k.step(dt,{});
  assert(Math.hypot(s.x-x,s.y-y)>4,"a still springtail is carried by the moving contact");
  k.step(dt,{fix:true});
  assert.equal(s.ride,null,"a new R1 press lets go without jumping");
});

test("R2 jumps to the winged insect, and a second charge jumps from its underside with momentum",()=>{
  const k=createCollembolo(),s=k.state,dt=1/120;
  for(let f=0;f<34;f++)k.step(dt,{pressure:1});
  for(let f=0;f<70&&!s.ride;f++)k.step(dt,{fix:f>=35});
  assert.equal(s.ride?.id,"hoverfly-near");
  assert(s.y<115&&s.ride.ny>0,"hanging below the flying insect");
  const x=s.x;
  for(let f=0;f<108;f++)k.step(dt,{});
  assert(s.x>x+22,"riding the flyer crosses a gap at altitude");
  for(let f=0;f<30;f++)k.step(dt,{pressure:.72});
  k.step(dt,{});
  assert.equal(s.ride,null);
  assert(s.vy>75&&s.vx>0,"release springs away from the contact and carries flight momentum");
});

test("the springtail can climb over a hoverfly and reach two successively higher birds",()=>{
  const w=createCollembolo(0x5ca7ac),s=w.state,dt=1/120;
  const n=(frames,input)=>{for(let f=0;f<frames;f++)w.step(dt,input);};
  n(34,{pressure:1});n(35,{});n(22,{fix:true});
  assert.equal(s.ride?.kind,"fly");
  for(let f=0;f<150&&!s.ride?.top;f++)w.step(dt,{y:-1});
  assert(s.ride?.top&&s.ride.ny<-.95,"LS up reaches the dorsal launch surface");
  n(18,{pressure:1});
  for(let f=0;f<140&&s.ride?.kind!=="bird";f++)w.step(dt,{fix:f>14});
  assert.equal(s.ride?.level,0);
  for(let f=0;f<165&&!s.ride?.top;f++)w.step(dt,{y:-1});
  assert(s.ride?.top&&s.y<0&&s.cameraY<-55);
  n(21,{pressure:1});
  for(let f=0;f<140&&s.ride?.level!==1;f++)w.step(dt,{fix:f>20});
  assert.equal(s.ride?.level,1);
  n(30,{});
  assert(s.y<-58&&s.cameraY<-102);
});

test("there is no upper collision plane or vertical camera ceiling",()=>{
  const w=createCollembolo(),s=w.state;
  Object.assign(s,{contact:null,y:-220,vy:-95,cameraY:-255});
  let north=s.y;
  for(let i=0;i<30;i++){
    w.step(1/120,{});
    assert(s.y<north);
    north=s.y;
  }
  assert(s.y<-235&&s.cameraY<-274);
  assert(s.rides.some(r=>r.kind==="bird"&&r.level>=3));
});


test("birds follow independent smooth flights and a new seed changes the layout",()=>{
  const seed=0x5ca7ac, ground=()=>155;
  const pair=(t,key=seed)=>ridesAt(t,ground,0,key).filter(r=>r.id==="hoverfly-near-bird-0"||r.id==="hoverfly-near-bird-1");
  const frames=Array.from({length:160},(_,i)=>pair(i*.17));
  const cross=frames.map(([a,b])=>a.x-b.x);
  const height=frames.map(([a,b])=>a.y-b.y);
  assert(cross.filter(dx=>Math.abs(dx)<9).length<frames.length/3,"birds do not remain in a column");
  assert(Math.min(...cross)<-27&&Math.max(...cross)>27,"birds cross laterally in both directions");
  assert(Math.max(...height)-Math.min(...height)>24,"vertical spacing also changes");
  assert(Math.max(...height)<113,"adjacent altitudes can still be bridged at useful moments");
  assert.notDeepEqual(pair(4,seed),pair(4,seed+1));
  assert.deepEqual(pair(4),pair(4),"visibility or replay does not reroll a bird mid-flight");
  const t=3.48,dt=.001,[left]=pair(t-dt),[right]=pair(t+dt),[bird]=pair(t);
  assert(Math.abs((right.x-left.x)/(2*dt)-bird.v)<.01);
  assert(Math.abs((right.y-left.y)/(2*dt)-bird.vy)<.01);
});
