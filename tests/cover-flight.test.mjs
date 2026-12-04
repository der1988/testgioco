import {test} from 'node:test';
import assert from 'node:assert/strict';
import {choplifter,timePilot} from '../public/cover/games/flight.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const delta=(a,b,w)=>((a-b+w*1.5)%w)-w*.5;
function rescuePilot(s){
  const target=s.riding?0:s.pads.findIndex(p=>p.n);
  if(s.ground===target)return {ap:true};
  const p=s.pads[target];
  if(!p)return {};
  const d=p.x-s.x;
  const travel=Math.abs(d)>21||Math.abs(s.vx)>26;
  const y=travel?29:p.y-9;
  return {x:clamp(d*.035-s.vx*.028,-1,1),y:-clamp((s.y-y)*.12-s.vy*.14,-.28,1)};
}
function timeController(s){
  const vec=o=>[delta(o.x,s.x,384),delta(o.y,s.y,216)];
  const distance=o=>Math.hypot(...vec(o));
  if(s.gate){
    const [x,y]=vec(s.gate), len=Math.hypot(x,y);
    return {x:x/len,y:y/len};
  }
  const r=s.rivals.slice().sort((a,b)=>distance(a)-distance(b))[0];
  let angle=s.angle, aim=0;
  if(r){
    const [x,y]=vec(r), len=Math.hypot(x,y), lead=len/233*.89;
    angle=Math.atan2(y,x)+(len<90?2.16:.98);
    aim=Math.atan2(y+Math.sin(r.angle)*lead*54,x+Math.cos(r.angle)*lead*54);
  }
  const obstacle=s.hazards.find(o=>distance(o)<23);
  if(obstacle){const [x,y]=vec(obstacle);angle=Math.atan2(-y,-x);}
  return {x:Math.cos(angle),y:Math.sin(angle),rx:Math.cos(aim),ry:Math.sin(aim),a:!!r,r2:.26};
}
test('cover rescue uses the same controls for liftoff, embarkation and every safe delivery',()=>{
  const game=choplifter.create(), s=game.state, levels=new Set();
  for(let n=0;n<60*230&&game.status().phase==='play';n++){
    levels.add(s.stage);
    game.step(1/60,rescuePilot(s));
    assert.ok(s.riding<=3&&Number.isFinite(s.y));
  }
  assert.deepEqual([...levels],[1,2,3]);
  assert.equal(game.status().phase,'won');
  assert.equal(s.rescued,s.total);
  assert.equal(s.riding,0);
  assert.ok(s.score>=4500);
  assert.deepEqual(choplifter.create().status(),{phase:'play',stage:1,score:0,
    objective:'Atterra su una piazzola e premi ✕ per imbarcare.',summary:''});
});
test('holding the action at the wrong place cannot load and an actual ditching loses',()=>{
  const game=choplifter.create(), s=game.state;
  game.step(1/60,{ap:true});
  assert.equal(s.riding,0);
  // Fly out of base, then descend steadily into open water instead of landing.
  for(let n=0;n<50;n++)game.step(1/60,{r2:1,x:.78,ap:true});
  assert.ok(s.y<168 && s.ground===-1);
  while(s.x<132&&s.phase==='play')game.step(1/60,{x:.9,r2:.1,ap:true});
  for(let n=0;n<130&&s.phase==='play';n++)game.step(1/60,{l2:.75});
  assert.equal(s.riding,0);
  assert.equal(game.status().phase,'lost');
  assert.match(game.status().summary,/Ammaraggio/);
});
test('time cover navigates full circle, resolves three waves and enters all three gates',()=>{
  const game=timePilot.create(), s=game.state, levels=new Set(), gate=new Set();
  for(let n=0;n<60*125&&game.status().phase==='play';n++){
    levels.add(s.stage);
    if(s.gate)gate.add(s.stage);
    game.step(1/60,timeController(s));
    assert.ok(s.x>=0&&s.x<384&&s.y>=0&&s.y<216);
  }
  assert.deepEqual([...levels],[1,2,3]);
  assert.deepEqual([...gate],[1,2,3]);
  assert.equal(game.status().phase,'won');
  assert.ok(game.status().score>3200);
});
test('flight deadline ends a round and a new flight starts with a fresh timer and shield',()=>{
  const a=timePilot.create();
  a.state.clock=.01;
  a.step(1/60,{});
  assert.equal(a.status().phase,'lost');
  const b=timePilot.create();
  assert.equal(b.status().phase,'play');
  assert.equal(b.state.hp,4);
  assert.ok(b.state.clock>60);
});
test('both covers draw native-pixel previews without invalid numeric coordinates',()=>{
  const counts=[];
  for(const entry of [choplifter,timePilot]){
    let count=0;
    const valid=(...args)=>{assert.ok(args.every(v=>typeof v!=='number'||Number.isFinite(v)));count++;};
    const c={fillRect:valid,fillText:valid,beginPath:valid,closePath:valid,moveTo:valid,lineTo:valid,fill:valid};
    const game=entry.create();
    game.draw(c);
    for(let n=0;n<110;n++)game.step(1/60,{x:.42,y:-.54,a:true});
    game.draw(c);
    counts.push(count);
  }
  assert.ok(counts.every(n=>n>150));
});
