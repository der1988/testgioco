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
  const cos=(px*vx+py*vy)/(Math.hypot(px,py)||1);
  let tx=b.x+25*vx,ty=b.y+25*vy;
  if(cos>=-.95){
    const angle=Math.atan2(py,px),ring=b.radius+8;
    const turn=Math.sign(px*vy-py*vx)||1;
    const orbit=direction=>({x:b.x+ring*Math.cos(angle-direction*.67),y:b.y+ring*Math.sin(angle-direction*.67)});
    let way=orbit(turn);
    if(way.x<15||way.x>305||way.y<16||way.y>163)way=orbit(-turn);
    tx=way.x;ty=way.y;
  }
  const l=Math.hypot(tx-a.x,ty-a.y)||1;
  return {x:(tx-a.x)/l,y:(ty-a.y)/l,action:false};
}
function complete(w,guide=()=>idle){for(let i=0;i<50*120&&!w.race.result;i++)w.step(dt,guide(w));}
test("a full physical figure-eight is playable; the CPU completes without a player",()=>{
  const played=beetleRace(), unattended=beetleRace();
  complete(played,routeInput);complete(unattended);
  assert.equal(played.race.result,"player");
  assert.equal(played.race.progress[0],25);
  assert(played.race.elapsed>10 && played.race.elapsed<unattended.race.elapsed);
  assert.equal(unattended.race.result,"enemy");
  assert.equal(unattended.race.progress[1],25);
  assert.equal(unattended.race.progress[0],1);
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
  for(const w of [a,b]){
    Object.assign(w.state,{x:85.5,y:80});
    Object.assign(w.ball,{x:100,y:80,vx:8,vy:0});
    Object.assign(w.enemy.state,{x:265,y:135});
    Object.assign(w.enemy.ball,{x:250,y:135});
  }
  for(let i=0;i<40;i++){
    a.step(dt,{...idle,x:1});
    b.step(dt,{...idle,x:1,action:true});
  }
  assert(a.ball.vx>b.ball.vx+8);
  a.reset();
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


function arrange(w,p,e,pb,eb){
  Object.assign(w.state,{x:p[0],y:p[1]});
  Object.assign(w.enemy.state,{x:e[0],y:e[1]});
  Object.assign(w.ball,{x:pb[0],y:pb[1],vx:pb[2]??0,vy:0,z:pb[3]??0});
  Object.assign(w.enemy.ball,{x:eb[0],y:eb[1],vx:eb[2]??0,vy:0,z:eb[3]??0});
}
test("a beetle pushing into its rival moves both bodies, not through them",()=>{
  const w=beetleRace();
  arrange(w,[100,85],[112.1,85],[55,135],[245,135]);
  w.step(dt,{...idle,x:1});
  assert(w.enemy.state.x>112.1);
  assert(w.state.x<100+64*dt);
  assert(Math.hypot(w.enemy.state.x-w.state.x,w.enemy.state.y-w.state.y)>11.98);
  const displaced=w.enemy.state.x;
  w.step(dt,idle);
  assert(w.enemy.state.x>displaced);
});
test("either cargo can deflect the other, while a high ball clears the contact",()=>{
  for(const reverse of [false,true]){
    const w=beetleRace();
    arrange(w,[50,135],[260,135],reverse?[140,85]:[140,85,40],reverse?[157.1,85,-40]:[157.1,85]);
    w.step(dt,idle);
    const struck=reverse?w.ball:w.enemy.ball,source=reverse?w.enemy.ball:w.ball;
    assert(reverse?struck.vx<-15:struck.vx>15);
    assert(Math.abs(source.vx)<20);
    assert(w.enemy.ball.x-w.ball.x>16.98);
  }
  for(const [z,contact] of [[3,true],[24,false]]){
    const w=beetleRace();
    arrange(w,[50,135],[260,135],[140,85,40,z],[156.8,85]);
    w.step(dt,idle);
    assert.equal(w.enemy.ball.vx>15,contact);
  }
});
test("a racer can bump the other ball at low height, and the CPU recovers",()=>{
  const w=beetleRace(),p=w.race.path[0],v=w.race.tangent(0);
  const ball=w.enemy.ball,initial={...ball};
  Object.assign(w.state,{x:ball.x+v.y*14.1,y:ball.y-v.x*14.1});
  Object.assign(w.ball,{x:260,y:146});
  for(let n=0;n<40;n++)w.step(dt,{...idle,x:-v.y,y:v.x});
  assert(Math.hypot(ball.x-initial.x,ball.y-initial.y)>6);
  complete(w);
  assert.equal(w.race.result,"enemy");
  assert.equal(w.race.progress[1],25);
});

test("an opponent running into a low ball transfers momentum but passes under it at height",()=>{
  for(const [z,bumps] of [[0,true],[2,true],[24,false]]){
    const w=beetleRace();
    // Aim the CPU at its own cargo, with the player ball in its path.
    arrange(w,[245,140],[135,80],[135,91.1,0,z],[135,114]);
    Object.assign(w.race.gates[1],{x:135,y:140});
    w.step(dt,idle);
    assert.equal(w.ball.vy>5,bumps);
  }
});
