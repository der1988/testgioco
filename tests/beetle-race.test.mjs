import {test} from "node:test";
import assert from "node:assert/strict";
import {beetleRace} from "../public/insect/nature.js";
import {drawBeetleRoom} from "../public/insect/beetle-art.js";

const idle={x:0,y:0,action:false}, dt=1/120;
// The same digital game input as a stick, no coordinate writes.
function routeInput(w){
  const n=w.race.progress[0], k=n%w.race.gates.length;
  const g=w.race.gates[k],v=w.race.tangent(0);
  const target=n>=w.race.gates.length?{x:g.x+v.x*14,y:g.y+v.y*14}:g;
  const b=w.ball,a=w.state;
  const d=Math.hypot(target.x-b.x,target.y-b.y)||1;
  const vx=(target.x-b.x)/d,vy=(target.y-b.y)/d,px=a.x-b.x,py=a.y-b.y;
  const cos=(px*vx+py*vy)/(Math.hypot(px,py)||1),push=cos<-.92;
  let tx=b.x+(push?25:-19)*vx,ty=b.y+(push?25:-19)*vy;
  if(!push&&cos>-.8){const turn=Math.sign(px*vy-py*vx)||1;tx-=vy*turn*22;ty+=vx*turn*22;}
  const l=Math.hypot(tx-a.x,ty-a.y)||1;
  return {x:(tx-a.x)/l,y:(ty-a.y)/l,action:false};
}
function complete(w,guide=()=>idle){for(let i=0;i<50*120&&!w.race.result;i++)w.step(dt,guide(w));}
test("a full physical figure-eight is playable; the CPU completes without a player",()=>{
  const played=beetleRace(), unattended=beetleRace(), spawn={...unattended.ball};
  complete(played,routeInput);complete(unattended);
  assert.equal(played.race.result,"player");
  assert.equal(played.race.progress[0],25);
  assert(played.race.elapsed>10 && played.race.elapsed<unattended.race.elapsed);
  assert.equal(unattended.race.result,"enemy");
  assert.equal(unattended.race.progress[1],25);
  assert.equal(unattended.ball.x,spawn.x);assert.equal(unattended.ball.y,spawn.y);
  assert.match(played.status(),/vinto/);
});
test("crossing the finish or center out of sequence does not advance through another lobe",()=>{
  const w=beetleRace(), p=w.race.path[0],v=w.race.tangent(0);
  Object.assign(w.state,{x:p.x+v.x*5,y:p.y+v.y*5});
  Object.assign(w.ball,{x:p.x-v.x*.1,y:p.y-v.y*.1,vx:v.x*30,vy:v.y*30});
  w.step(dt,idle);
  assert.equal(w.race.progress[0],1);assert.equal(w.race.result,null);
  Object.assign(w.ball,{x:160,y:90,vx:0,vy:0});
  w.step(dt,idle);
  assert.equal(w.race.progress[0],1);assert.equal(w.race.result,null);
});
test("R2 still brakes at contact, and rematch resets both balls and all gates",()=>{
  const a=beetleRace(), b=beetleRace();
  for(let i=0;i<420;i++){
    a.step(dt,routeInput(a));
    b.step(dt,{...routeInput(b),action:true});
  }
  assert(a.race.progress[0]>b.race.progress[0]);
  complete(a,routeInput);
  const round=a.race.round;
  for(let i=0;i<362;i++)a.step(dt,idle);
  assert.equal(a.race.round,round+1);assert.deepEqual(a.race.progress,[1,1]);
  assert.equal(a.status(),"");
});
test("figure-eight art uses the physically defined path and paints a winning marker",()=>{
  const w=beetleRace();complete(w,routeInput);
  const calls=[];
  drawBeetleRoom({fillRect(...p){assert(p.every(Number.isInteger));calls.push([this.fillStyle,...p]);}},1.4,w);
  const left=w.race.path.reduce((a,b)=>a.x<b.x?a:b),right=w.race.path.reduce((a,b)=>a.x>b.x?a:b);
  assert(left.x<53&&right.x>265);
  assert(w.race.path.filter(p=>Math.hypot(p.x-160,p.y-90)<5).length>=2);
  assert(calls.some(([ink])=>ink==="#f2dfad"));
  assert(calls.some(([ink])=>ink==="#ecbe65"));
});
