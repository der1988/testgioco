import test from "node:test";
import assert from "node:assert/strict";
import { qix,tapper } from "../public/cover/games/territory.js";

const step=(g,input={})=>g.step(1/60,input);
function tick(g,seconds,input={}){
  for(let n=0;n<Math.ceil(seconds*60);n++)step(g,input);
}

test("Qix cut requires commit, collects only the plasma-free partition and leaves core mobile",()=>{
  const g=qix.create(),s=g.state;
  const [x,y]=[s.x,s.y];
  tick(g,.22,{y:-1});
  assert.deepEqual([s.x,s.y],[x,y]);
  tick(g,.15,{y:-1,a:true});
  assert.ok(s.trail.length>0);
  assert.equal(s.claimed,0);
  const a=qix.create(),u=a.state;
  travel(a,27,21);
  travel(a,27,0,true);
  assert.ok(u.claimed>.30&&u.claimed<.50);
  assert.equal(u.trail.length,0);
  assert.ok(u.field[42*Math.round(u.cores[0].y)+Math.round(u.cores[0].x)]===0);
  const core=[u.cores[0].x,u.cores[0].y];
  tick(a,.75);
  assert.notDeepEqual([u.cores[0].x,u.cores[0].y],core);
});

function travel(g,x,y,draw=false){
  for(let n=0;n<245;n++){
    if(g.state.x===x&&g.state.y===y)return;
    step(g,{x:Math.sign(x-g.state.x),y:Math.sign(y-g.state.y),a:draw});
  }
}

test("all three Qix stages can be completed using real input and transitions",()=>{
  const g=qix.create(),s=g.state;
  for(const x of [30,21,15,12,33,15,6,33,24]){
    const end=s.y===0?21:0;
    travel(g,x,s.y);
    travel(g,x,end,true);
    tick(g,4/60);
    if(s.boards.length>=s.stage)tick(g,85/60);
  }
  assert.equal(g.status().phase,"won");
  assert.deepEqual(s.boards,[.8,.825,.8]);
  assert.ok(s.score>3000);
  assert.equal(qix.create().state.stage,1);
});

test("Qix exposes loss when the trail is crossed and lives run out",()=>{
  const g=qix.create(),s=g.state;
  for(let n=0;n<3;n++){
    tick(g,.10,{a:true,y:-1});
    tick(g,.07,{a:true,y:1});
  }
  assert.equal(s.phase,"lost");
  assert.equal(s.trail.length,0);
  assert.match(g.status().summary,/filo/i);
});

test("Tapper can serve every customer and catch glass in all three stages",()=>{
  const g=tapper.create(),s=g.state;
  let lastShot=-99,lastStage=0,change=0;
  const stages=[];
  for(let t=0;t<60*90&&s.phase==="play";t++){
    if(s.stage!==lastStage){stages.push(s.stage);lastStage=s.stage;lastShot=-99;}
    const incoming=s.cups.filter(v=>v.phase==="return").map(v=>({eta:(304-v.x)/v.vx+v.delay,lane:v.lane}))
      .sort((a,b)=>a.eta-b.eta)[0];
    const customer=s.customers.filter(p=>!s.cups.some(v=>v.phase==="serve"&&v.lane===p.lane))
      .sort((a,b)=>b.x-a.x)[0];
    const target=incoming&&incoming.eta<.73?incoming.lane:customer?.lane??incoming?.lane??s.lane;
    const dir=Math.sign(target-s.lane);
    let y=0,ap=false;
    if(dir&&change<=t){y=dir;change=t+3;}
    else if(!dir&&customer?.lane===s.lane&&t-lastShot>22){ap=true;lastShot=t;}
    step(g,{y,ap});
  }
  assert.deepEqual(stages,[1,2,3]);
  assert.equal(g.status().phase,"won");
  assert.equal(s.lives,3);
  assert.equal(s.served,s.tickets);
  assert.ok(s.score>4000);
});

test("unclaimed empties and overserves cost lives, straight restart is available",()=>{
  const empties=tapper.create();
  tick(empties,.5);
  step(empties,{ap:true});
  tick(empties,.10,{y:1});
  tick(empties,5);
  assert.equal(empties.state.lives,2);
  assert.match(empties.state.message,/vuoto/i);
  const flood=tapper.create();
  tick(flood,.21,{y:-1});
  tick(flood,6,{r2:1});
  assert.equal(flood.status().phase,"lost");
  assert.equal(tapper.create().state.lives,3);
});

test("standard intrinsic canvas draws both preview scenes with finite positions",()=>{
  const contexts=[];
  for(const game of [qix,tapper]){
    const names=[];
    const c=new Proxy({},{
      get(o,k){return o[k]??((...args)=>{assert.ok(args.filter(v=>typeof v==="number").every(Number.isFinite));names.push(k);});},
    });
    const demo=game.create();
    tick(demo,1);
    demo.draw(c);
    assert.ok(names.includes("fillText"));
    assert.ok(names.filter(k=>k==="fillRect").length>100);
    contexts.push(names);
  }
  assert.notDeepEqual(contexts[0],contexts[1]);
});
