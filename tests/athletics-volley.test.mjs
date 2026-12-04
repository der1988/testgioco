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

function contactFixture({contacts=2,x=-23,y=0,z=36,air=12}={}){
  const game=volley[0].create(),s=game.state;
  game.step(1/120,{...neutral,ap:true});
  for(let n=0;n<27;n++)game.step(1/120,neutral);
  Object.assign(s,{phase:"rally",receiving:0,expected:0,contacts,lastHit:1});
  Object.assign(s.players[0],{x,y,z:air,jv:0,dx:0,dy:0});
  Object.assign(s.ball,{x,y,z,vx:0,vy:0,vz:-4});
  return game;
}
const floor=b=>{
  const seconds=(b.vz+Math.sqrt(b.vz*b.vz+252*b.z))/126;
  return {x:b.x+b.vx*seconds,y:b.y+b.vy*seconds};
};

test("right stick separates short, deep and both aimed spike corners",()=>{
  function spike(rx,ry){
    const game=contactFixture();
    game.step(1/120,{...neutral,ap:true,rx,ry});
    assert.equal(game.state.call,"Schiacciata");
    const result=floor(game.state.ball);
    for(let i=0;i<42;i++)game.step(1/120,neutral);
    assert.notEqual(game.state.last?.reason,"Rete");
    return result;
  }
  const short=spike(-1,0),deep=spike(1,0);
  assert(short.x<30 && deep.x>88);
  assert(spike(1,-1).y<-39);
  assert(spike(1,1).y>39);
});

test("aimed sets traverse the player's half and preserve the direction of a buffered press",()=>{
  const game=contactFixture({contacts:0,x:-57,y:0,z:25,air:0});
  game.step(1/120,{...neutral,bp:true,rx:-.8,ry:1});
  assert.equal(game.state.lastHit,1,"the ball is still above contact height");
  for(let n=0;n<26&&game.state.lastHit!==0;n++)game.step(1/120,neutral);
  assert.equal(game.state.call,"Palleggio");
  assert.equal(game.state.receiving,0);
  assert.equal(game.state.expected,1);
  const ball=game.state.ball,t=(ball.vz+Math.sqrt(ball.vz**2+252*(ball.z-21)))/126;
  assert(ball.x+ball.vx*t<-90);
  assert(ball.y+ball.vy*t>40);
});

test("sand keeps alternating grounded prints, leaves a pair on landing, and fades",()=>{
  const game=volley[0].create(),s=game.state;
  for(let n=0;n<80;n++)game.step(1/120,{...neutral,x:1});
  assert(s.tracks.length>=3);
  assert(s.tracks[0].y!==s.tracks[1].y);
  const count=s.tracks.length;
  const p=s.players[0];Object.assign(p,{z:8,jv:8,dx:0,dy:0});
  for(let n=0;n<10;n++)game.step(1/120,{...neutral,x:1});
  assert.equal(s.tracks.length,count);
  for(let n=0;n<120&&p.z>0;n++)game.step(1/120,neutral);
  assert.equal(s.tracks.filter(f=>f.landed).length,2);
  let fillStyles=new Set();
  const ctx=new Proxy({},{get:(target,key)=>target[key]??(()=>{}),set:(target,key,value)=>{if(key==="fillStyle")fillStyles.add(value);target[key]=value;return true;}});
  game.draw(ctx);
  assert(fillStyles.has("#98704d"));
  for(let n=0;n<420;n++)game.step(1/20,neutral);
  assert.equal(s.tracks.length,0);
});
