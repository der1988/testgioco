import {test} from 'node:test';
import assert from 'node:assert/strict';
import {jump,windAt,windsockPose,rampWindsocks,SKIER_SCALE,START,LIP,skierPose,landingPitch,landingSurface} from '../public/atletica/jump.js';
const neutral={x:0,y:0,rx:0,ry:0,r2:0,l2:0,a:false,b:false,ap:false,bp:false};
const pulse=(g,n,i={})=>{for(let k=0;k<n;k++)g.step(1/120,{...neutral,...i});};
const liftPosition={rx:.8,ry:.20,x:.19,y:-.18};
const run=(options={})=>{
  const game=jump.create(), gust=[];
  let airFrames=0,rampFrames=0;
  for(let f=0;f<2500&&game.state.distance===null;f++){
    const s=game.state, i={...neutral};
    if(s.phase==='ramp'){
      rampFrames++;
      if(options.charge)Object.assign(i,{r2:.70,y:.22,ap:s.x>LIP-10});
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
const clean=()=>run({charge:true,fly:s=>s.vy>0&&landingSurface(s.x)-s.y<84?
  {rx:-.8,ry:(landingPitch(s.x)-.06)/.75,x:.05,y:.62,r2:.58}:liftPosition});
test('longer inrun and timed jump leave room for aerodynamic posture and real gust effects',()=>{
  const poor=run();
  const flow=run({charge:true,fly:()=>liftPosition});
  const stall=run({charge:true,fly:()=>({rx:.88,x:-1,y:1,ry:-1})});
  assert(LIP-START>=350 && poor.rampFrames>=4.2*120);
  assert(flow.game.state.distance>poor.game.state.distance+30);
  assert(flow.airFrames>stall.airFrames+85);
  assert(flow.game.state.distance>stall.game.state.distance+30);
  const mid=flow.gust[Math.floor(flow.airFrames/2)];
  assert(mid.pressure>0 && mid.sense>.3 && mid.sense<=1);
  assert(Math.max(...flow.gust.map(p=>p.wind))-Math.min(...flow.gust.map(p=>p.wind))>12);
});
test('left stick controls torso lean and elevation; right stick changes the skis alone',()=>{
  const seeded=()=>{
    const game=jump.create();
    Object.assign(game.state,{phase:'air',x:LIP+80,y:100,vx:140,vy:0});
    return game;
  };
  const neutralPose=seeded(),fore=seeded(),aft=seeded(),up=seeded(),down=seeded(),nose=seeded();
  pulse(neutralPose,32);
  pulse(fore,32,{x:1});pulse(aft,32,{x:-1});
  pulse(up,32,{y:-1});pulse(down,32,{y:1});
  pulse(nose,32,{ry:1,rx:-1});
  const poses=[neutralPose,fore,aft,up,down,nose].map(g=>skierPose(g.state));
  const [base,f,b,u,d,n]=poses;
  assert(base.shoulder[0]>base.hip[0]+10 && base.head[0]>base.shoulder[0]+2);
  assert(f.shoulder[0]>b.shoulder[0]+10);
  assert(u.hip[1]<d.hip[1]-7);
  assert(Math.abs(f.pitch-b.pitch)<.005);
  assert(n.pitch>base.pitch+.65 && n.spread<base.spread-.32);
  assert(Math.abs(n.shoulder[0]-base.shoulder[0])<.01);
});
test('a parallel, cushioned landing keeps sliding and leaves ski tracks instead of stopping',()=>{
  const {game}=clean(),s=game.state;
  assert.equal(s.phase,'glide');
  assert.match(game.status(),/Atterraggio pulito/);
  assert(s.landingAngle<.10 && s.landingImpact<60);
  assert(s.telemark>.5);
  const landingX=s.x;
  pulse(game,360);
  assert(s.x>landingX+100 && s.vx>16 && s.tracks.length>12);
  pulse(game,1,{ap:true});
  assert.equal(s.phase,'ramp');assert.equal(game.status(),'');
});
test('bad ski angle ruins even a gentle touch; parallel skis do not save a hard impact',()=>{
  const hit=(angleOffset,fallSpeed)=>{
    const g=jump.create(), x=690, v=110;
    Object.assign(g.state,{phase:'air',x,y:landingSurface(x)-.35,vx:v,vy:fallSpeed,
      skiAngle:landingPitch(x)+angleOffset,knee:.1,spread:.24,body:.9,preLand:.75});
    pulse(g,3,{ry:(landingPitch(x)+angleOffset-.06)/.75,rx:-.25});
    return g.state;
  };
  const unaligned=hit(-.63,102), hard=hit(0,200),soft=hit(0,102);
  assert.equal(unaligned.phase,'fallen');assert(unaligned.landingAngle>.45 && unaligned.landingImpact<45);
  assert.equal(hard.phase,'fallen');assert(hard.landingAngle<.04 && hard.landingImpact>70);
  assert.equal(soft.phase,'glide');
});
test('all scenes use finite coordinates and wind feedback is bounded',()=>{
  const scales=[];
  const c=new Proxy({scale:(x,y)=>scales.push([x,y])},{
    get(target,key){return target[key]??((...args)=>{for(const n of args)if(typeof n==='number')assert(Number.isFinite(n))})},
  });
  const g=jump.create();
  for(let n=0;n<1700;n++){
    g.step(1/120,{...neutral,x:Math.sin(n*.018),rx:Math.cos(n*.11),ry:Math.cos(n*.083),r2:.5,ap:n===240});
    if(n%22===0)g.draw(c);
    assert(g.sensation()>=0&&g.sensation()<=1);
  }
  assert(scales.length>30&&scales.every(([x,y])=>x===SKIER_SCALE&&y===SKIER_SCALE));
  assert(SKIER_SCALE>=.64&&SKIER_SCALE<.73);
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
    const game=jump.create(), s=game.state, x=LIP, dt=1/120;
    Object.assign(s,{phase:'air',t,x,y:130,vx:110});
    const sock=windsockPose(x,t+dt);
    game.step(dt,neutral);
    assert.equal(s.wind,sock.wind);
    assert.equal(s.airSpeed,110+sock.wind);
  }
});
