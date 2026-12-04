import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mappy,flicky} from '../public/cover/games/platform.js';
const tick=(g,n,i={})=>{for(let k=0;k<n;k++)g.step(1/120,i);};

test('a trampoline physically lifts the mouse through the well to the top floor',()=>{
  const g=mappy.create(),s=g.state;
  for(let n=0;n<125&&!s.bounces.some(b=>b.kick>.4);n++){
    const x=Math.max(-1,Math.min(1,(108-s.p.x)*.11));
    g.step(1/120,{x});
  }
  assert.ok(s.p.vy < -320 && s.left < s.gems.length);
  const height=s.p.y;
  for(let n=0;n<145;n++){
    const x=s.p.y>94&&s.p.vy<0?Math.max(-1,Math.min(1,(108-s.p.x)*.13)):
      Math.max(-1,Math.min(1,(152-s.p.x)*.10));
    g.step(1/120,{x});
    if(s.p.floor===69)break;
  }
  assert.ok(height-s.p.y>110,JSON.stringify(s.p));
  assert.equal(s.p.floor,69);
  assert.ok(s.gems.find(a=>a.x===152).taken);
});

test('nearby doors emit a traveling wave, stun a custodian and have a cooldown',()=>{
  const g=mappy.create(),s=g.state,e=s.cats[0],d=s.doors[0];
  Object.assign(s.p,{x:d.x-10,y:d.y,floor:d.y,face:1,grace:5});
  Object.assign(e,{x:d.x+35,y:d.y,home:1,d:1});
  g.step(1/120,{ap:true});
  assert.equal(s.waves.length,1);
  assert.ok(d.cool>1);
  g.step(1/120,{ap:true});
  assert.equal(s.waves.length,1);
  tick(g,42);
  assert.ok(e.stun>1 && s.score>=75);
});

test('collecting all relics advances each depot and ends with a complete win',()=>{
  const g=mappy.create(),s=g.state;
  for(let stage=1;stage<=3;stage++){
    assert.equal(s.stage,stage);
    for(const a of s.gems){
      Object.assign(s.p,{x:a.x,y:a.y+8,vy:0,floor:a.y+8,grace:2});
      g.step(1/120,{});
    }
    assert.equal(s.left,0);
    if(stage<3)tick(g,110);
  }
  assert.equal(g.status().phase,'won');
  assert.ok(g.status().score>=2400);
});

test('the bird jumps onto a shelf, acquires a chick and drops to the nest',()=>{
  const g=flicky.create(),s=g.state;
  for(let n=0;n<106;n++){
    const x=Math.max(-1,Math.min(1,(76-s.p.x)*.1));
    g.step(1/120,{x,a:true,ap:n===0});
    if(s.p.floor===151&&s.chain.length)break;
  }
  assert.ok(s.chain.length>0,JSON.stringify(s.p));
  assert.equal(s.p.floor,151);
  for(let n=0;n<170&&!s.saved;n++){
    g.step(1/120,{y:1,x:Math.max(-1,Math.min(1,(35-s.p.x)*.1))});
  }
  assert.ok(s.saved>0);
  assert.ok(s.chicks.some(v=>v.mode==='saved'));
});

test('a guard can break the tail without touching the parent, and a bubble stuns the guard',()=>{
  const g=flicky.create(),s=g.state;
  for(const [k,v] of s.chicks.entries())if(k<2)Object.assign(v,{mode:'follow',safe:0,x:116+k*9,y:193});
  s.chain=[0,1];
  Object.assign(s.p,{x:93,y:193,floor:193,grace:0});
  Object.assign(s.cats[0],{x:126,y:193,d:1});
  g.step(1/120,{});
  assert.ok(s.chain.length<2);
  assert.ok(s.chicks.some(v=>v.mode==='scatter'));
  assert.equal(s.lives,3);
  g.step(1/120,{bp:true});
  tick(g,38);
  assert.ok(s.cats[0].stun>0);
});

test('a complete delivery across three vivariums pays chain bonuses and eventually wins',()=>{
  const g=flicky.create(),s=g.state;
  for(let stage=1;stage<=3;stage++){
    assert.equal(s.stage,stage);
    const ids=s.chicks.map(v=>v.id);
    for(const v of s.chicks)Object.assign(v,{mode:'follow',safe:2});
    s.chain=ids.slice();
    Object.assign(s.p,{x:s.exit.x,y:s.exit.y,floor:s.exit.y,grace:2});
    g.step(1/120,{});
    assert.equal(s.saved,ids.length);
    if(stage<3)tick(g,110);
  }
  assert.equal(g.status().phase,'won');
  assert.ok(g.status().score>2200);
});

test('each cover has loss, clean restart, and a finite pixel scene',()=>{
  for(const d of [mappy,flicky]){
    const g=d.create(),s=g.state,e=s.cats[0];s.lives=1;
    Object.assign(s.p,{x:e.x,y:e.y,floor:e.y,grace:0});
    g.step(1/120,{});
    assert.equal(g.status().phase,'lost');
    assert.equal(d.create().state.lives,3);
    const samples=[];
    const c=new Proxy({},{get:(target,k)=>target[k]??((...args)=>{
      assert(args.every(Number.isFinite));
      if(k==='fillRect')samples.push(args);
    })});
    d.create().draw(c);g.draw(c);
    assert.ok(samples.length>200);
  }
});
