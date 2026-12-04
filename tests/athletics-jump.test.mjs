import {test} from 'node:test';
import assert from 'node:assert/strict';
import {jump,windAt,windsockPose,rampWindsocks,SKIER_SCALE} from '../public/atletica/jump.js';
const neutral={x:0,y:0,rx:0,ry:0,r2:0,l2:0,a:false,b:false,ap:false,bp:false};
const run=(options={})=>{
  const game=jump.create(), gust=[];
  let airFrames=0,rampFrames=0;
  for(let f=0;f<1200&&game.state.distance===null;f++){
    const s=game.state, i={...neutral};
    if(s.phase==='ramp'){
      rampFrames++;
      if(options.charge)Object.assign(i,{r2:.82,ap:s.x>202});
    }
    if(s.phase==='air'){
      airFrames++;
      gust.push({wind:s.wind,pressure:s.airSpeed-s.vx,spread:s.spread,lift:s.lift,sense:game.sensation()});
      if(options.fly)Object.assign(i,options.fly(s));
    }
    game.step(1/120,i);
  }
  return {game,gust,airFrames,rampFrames};
};
test('timed jump and aerodynamic posture sustain glide instead of the default fall',()=>{
  const poor=run();
  const flow=run({charge:true,fly:()=>({rx:.88})});
  const stall=run({charge:true,fly:()=>({rx:.88,y:-1,ry:-1})});
  assert(flow.game.state.distance>poor.game.state.distance+20);
  assert(flow.airFrames>stall.airFrames+40);
  assert(flow.game.state.distance>stall.game.state.distance+10);
  const mid=flow.gust[Math.floor(flow.airFrames/2)];
  assert(mid.pressure>0 && mid.sense>.3 && mid.sense<=1);
  assert(Math.max(...flow.gust.map(p=>p.wind))-Math.min(...flow.gust.map(p=>p.wind))>12);
});
test('parallel skis and knees absorb landing independently of the jump distance',()=>{
  const clean=run({charge:true,fly:s=>s.y>250?{rx:-.95,ry:.66,y:.5,r2:1}:{rx:.94,ry:.18,y:.1}});
  assert.equal(clean.game.state.phase,'glide');
  assert.match(clean.game.status(),/Atterraggio pulito/);
  const fall=run({charge:true,fly:()=>({rx:1,ry:1,x:1})});
  assert.equal(fall.game.state.phase,'fallen');
  assert.match(fall.game.status(),/Atterraggio duro/);
  for(let n=0;n<40;n++)clean.game.step(1/120,neutral);
  clean.game.step(1/120,{...neutral,ap:true});
  assert.equal(clean.game.state.phase,'ramp');
  assert.equal(clean.game.status(),'');
});
test('all scenes use finite coordinates and wind feedback is bounded',()=>{
  const c=new Proxy({},{
    get(target,key){return target[key]??((...args)=>{for(const n of args)if(typeof n==='number')assert(Number.isFinite(n))})},
  });
  const g=jump.create();
  for(let n=0;n<960;n++){
    g.step(1/120,{...neutral,x:Math.sin(n*.018),rx:Math.cos(n*.11),ry:Math.cos(n*.083),r2:.5,ap:n===240});
    if(n%22===0)g.draw(c);
    assert(g.sensation()>=0&&g.sensation()<=1);
  }
});

test('the three ramp windsocks sample the same gusts as lift and lean with the wind',()=>{
  const poses=[];
  for(const x of rampWindsocks)for(let t=0;t<40;t+=.2){
    const sock=windsockPose(x,t);
    assert.equal(sock.wind,windAt(x,t));
    assert(Math.abs(sock.wind)<1e-8||Math.sign(sock.tipX)===-Math.sign(sock.wind));
    poses.push(sock);
  }
  assert(poses.some(p=>p.tipX>15)&&poses.some(p=>p.tipX<-15));
  const calm=poses.find(p=>Math.abs(p.wind)<1), strong=poses.find(p=>p.wind>40);
  assert(calm.tipY>19&&strong.tipY<5);
  for(const t of [0,18]){
    const game=jump.create(), s=game.state, x=214, dt=1/120;
    Object.assign(s,{phase:'air',t,x,y:130,vx:110});
    const sock=windsockPose(x,t+dt);
    game.step(dt,neutral);
    assert.equal(s.wind,sock.wind);
    assert.equal(s.airSpeed,110+sock.wind);
  }
});


test('longer inrun and valley sustain flight with a visibly smaller skier',()=>{
  const poor=run();
  const good=run({charge:true,fly:s=>s.y>250?{rx:-.95,ry:.66,y:.5,r2:1}:{rx:.94,ry:.18,y:.1}});
  assert(poor.rampFrames>=3*120 && poor.airFrames>=3.2*120);
  assert(good.airFrames>=5*120 && good.game.state.distance>135);
  assert.equal(good.game.state.phase,'glide');
  const scales=[];
  const ctx=new Proxy({scale:(x,y)=>scales.push([x,y])},{
    get(target,key){return target[key]??(()=>{});},
  });
  good.game.draw(ctx);
  assert.deepEqual(scales,[[SKIER_SCALE,SKIER_SCALE]]);
  assert(SKIER_SCALE>=.65&&SKIER_SCALE<=.8);
});
