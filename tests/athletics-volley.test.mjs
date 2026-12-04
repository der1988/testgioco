import test from "node:test";
import assert from "node:assert/strict";
import {volley} from "../public/atletica/volley.js";
const neutral = {x:0,y:0,rx:0,ry:0,l2:0,r2:0,a:false,b:false,ap:false,bp:false};

test("beach volley plays 2v2 from serve to an aimed point and a rematch",()=>{
  const game=volley[0].create(), s=game.state, calls=new Set();
  assert.deepEqual(s.players.map(p=>p.team),[0,0,1,1]);
  assert.match(game.status(), /X · Batti/);
  let playerPoint=false, reset=false;
  for(let n=0;n<16000&&!reset;n++){
    const i={...neutral}, [p]=s.players, b=s.ball;
    if(s.phase==="serve" && s.server===0)i.ap=true;
    if(s.phase==="match"){i.ap=true;reset=true;}
    if(s.phase==="rally"&&s.receiving===0&&s.expected===0){
      const h=s.contacts===0?10:17;
      const t=(b.vz+Math.sqrt(Math.max(0,b.vz*b.vz+252*(b.z-h))))/126;
      i.x=Math.max(-1,Math.min(1,(b.x+t*b.vx-p.x)/8));
      i.y=Math.max(-1,Math.min(1,(b.y+t*b.vy-p.y)/8));
      if(s.contacts===2&&b.vz<0&&t<.42&&t>.16)i.r2=1;
      if(t<.2&&n%3===0)i.ap=true;
      if(s.contacts===2){i.rx=.92;i.ry=-1;}
    }
    game.step(1/60,i);
    if(s.score[0]>0)playerPoint=true;
    calls.add(s.call);
    for(const v of [b.x,b.y,b.z,b.vx,b.vy,b.vz,...s.players.flatMap(p=>[p.x,p.y,p.z])]) assert(Number.isFinite(v));
  }
  for(const name of ["Battuta","Bagher","Palleggio","Schiacciata"])assert(calls.has(name),name);
  assert(playerPoint,"The player can find a corner with an aimed spike");
  assert(reset,"The game supports a completed set and a rematch");
  assert.deepEqual(s.score,[0,0]);
  const ctx=new Proxy({},{get:(target,key)=>target[key]??(()=>{}),set:(target,key,value)=>(target[key]=value,true)});
  game.draw(ctx);
});

test("pressing R2 on a near-net return blocks with the raised hand",()=>{
  const game=volley[0].create(),s=game.state;
  game.step(1/60,{...neutral,ap:true});
  for(let n=0;n<16;n++)game.step(1/60,neutral);
  s.phase="rally";s.receiving=0;s.contacts=0;s.expected=0;s.lastHit=3;
  Object.assign(s.players[0],{x:-7,y:0,z:10,jv:0});
  Object.assign(s.ball,{x:-5,y:0,z:29,vx:-7,vy:0,vz:-4});
  game.step(1/60,{...neutral,r2:1});
  assert.equal(s.call,"Muro");assert.equal(s.receiving,1);assert.equal(s.lastHit,0);
});
