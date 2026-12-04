import test from "node:test";
import assert from "node:assert/strict";
import {lunarLander,thrust} from "../public/cover/games/gravity.js";

const clip=(v,l,h)=>Math.max(l,Math.min(v,h));
const angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
function drive(p,x,y,g,maximum,vertical){
  const wantedY=clip((y-p.y)*1.38,-vertical,vertical);
  const ax=clip((x-p.x)*.84-p.vx*2.04,-44,44),ay=(wantedY-p.vy)*3.1;
  const gain=clip(g-ay,1,maximum);
  const desired=clip(Math.atan2(ax,gain),-.69,.69);
  return {x:clip(angle(desired-p.angle)*3.2-p.w*.15,-1,1),
    r2:clip(gain/maximum/Math.max(.7,Math.cos(p.angle)),0,1)};
}

test("all three lunar fields are landable using rotation and throttle only",()=>{
  const game=lunarLander.create(), s=game.state, pads=[[193,179],[201,186],[327,172]];
  for(let n=0;n<60*95&&s.phase==="play";n++){
    const [x,y]=pads[s.index];
    const goalY=Math.abs(s.ship.x-x)<23?y-2:Math.min(68,y-37);
    game.step(1/60,drive(s.ship,x,goalY,27+5*s.index,85,31));
  }
  assert.equal(s.phase,"won");
  assert.equal(game.status().stage,3);
  assert.ok(s.score>=720);
});

test("lunar abuse burns fuel; after three crashes the mission ends",()=>{
  const game=lunarLander.create(),s=game.state;
  const start=s.fuel;
  game.step(1/60,{r2:1,bp:true});
  assert.ok(s.fuel<start-14);
  assert.ok(s.ship.vy<0);
  for(let n=0;n<60*45&&s.phase==="play";n++)game.step(1/60);
  assert.equal(s.lives,0);
  assert.equal(game.status().phase,"lost");
  assert.equal(lunarLander.create().state.lives,3);
});

test("the extraction craft must be close to the pod, and the pod has independent inertia",()=>{
  const game=thrust.create(),s=game.state;
  game.step(1/60,{ap:true});
  assert.equal(s.tether,false);
  Object.assign(s.ship,{x:s.pod.x,y:s.pod.y-24,vx:0,vy:0});
  game.step(1/60,{ap:true,r2:1});
  assert.equal(s.tether,true);
  const y=s.pod.y;
  for(let n=0;n<15;n++)game.step(1/60,{r2:1});
  assert.ok(s.pod.y<y);
  assert.notEqual(s.ship.vy,s.pod.vy);
  game.step(1/60,{bp:true});
  assert.equal(s.tether,false);
});

test("fly, collect and tow all three cores via real controls, with no simulation state edits",()=>{
  const game=thrust.create(),s=game.state;
  const exits=[[323,44],[313,45],[69,45]], alt=[87,104,97];
  for(let k=0;k<60*155&&s.phase==="play";k++){
    const p=s.ship,q=s.pod,[ex,ey]=exits[s.index],a=alt[s.index];
    const near=Math.abs(p.x-q.x)<15&&Math.abs(p.vx)<14;
    const goalX=s.tether?ex:q.x;
    const goalY=s.tether?Math.abs(p.x-ex)<30&&Math.abs(p.vx)<13?ey-5:a:near?q.y-24:a;
    const g=[24,30,35][s.index]+(s.tether?[37,58,79][s.index]:0);
    const c=drive(p,goalX,goalY,g,130+s.index*9,34);
    c.ap=!s.tether&&Math.hypot(p.x-q.x,p.y-q.y)<33;
    game.step(1/60,c);
  }
  assert.equal(game.status().phase,"won");
  assert.equal(game.status().stage,3);
  assert.equal(s.lives,3);
  assert.ok(s.score>=1500);
});

test("both previews paint a populated canvas with finite pixel coordinates",()=>{
  for(const entry of [lunarLander,thrust]){
    let count=0;
    const ctx=new Proxy({},{
      get(o,k){return o[k]??((...args)=>{
        count++;
        for(const v of args)if(typeof v==="number")assert.ok(Number.isFinite(v));
      });}
    });
    entry.create().draw(ctx);
    assert.ok(count>400);
  }
});
