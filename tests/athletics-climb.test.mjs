import test from "node:test";
import assert from "node:assert/strict";
import {createClimb,climb} from "../public/atletica/climb.js";
import {holds,checkpoints,summitPeak} from "../public/atletica/climb-mountain.js";
import {summitShot} from "../public/atletica/climb-finale.js";

const both={l2:1,r2:1};
const up={...both,y:-1,ry:-1};
function run(g,seconds,input={}) {
  for(let f=0;f<Math.round(seconds*120);f++)g.step(1/120,input);
}
function start(g){run(g,.4,both);run(g,.55,up);}
test("arrampicata climbs substantially by transferring between two independent grips",()=>{
  assert.equal(climb.id,"arrampicata");
  const g=createClimb(), startHeight=g.state.y;
  start(g);
  assert(g.state.hands.every(h=>h.grip));
  const first=g.state.hands[0].grip, anchor=g.state.hands[1].grip;
  const reachLeft={x:-.30,y:-.54,ry:-1,r2:1};
  run(g,.28,reachLeft);
  assert.equal(g.state.hands[0].grip,null);
  assert.equal(g.state.hands[1].grip,anchor);
  run(g,.45,{...reachLeft,l2:1});
  assert(g.state.hands[0].grip.y < first.y-20);
  assert(g.state.feet.some(f=>f.hold));
  const reachRight={l2:1,y:-1,rx:.10,ry:-.70};
  run(g,.43,reachRight);
  assert.equal(g.state.hands[1].grip,null);
  run(g,.55,{...reachRight,r2:1});
  assert(g.state.hands[1].grip.y < anchor.y-50);
  run(g,.4,{r2:1,x:-.25,y:-.58,ry:-1});
  run(g,.55,{...both,x:-.25,y:-.58,ry:-1});
  assert(g.state.y < startHeight-90);
  assert(g.state.cam < 135);
});

test("releasing with weight far from the remaining palm makes it slip",()=>{
  const unsupported=createClimb();
  start(unsupported);
  run(unsupported,.65,{...up,x:1,rx:1});
  const old=unsupported.state.hands[0].grip;
  assert(unsupported.state.x > old.x+45);
  run(unsupported,1/120,{l2:.50,x:1,y:-1});
  assert.equal(unsupported.state.hands[0].grip,null);
  assert(unsupported.state.hands[0].slip>0);
  assert(unsupported.state.vy>25);
  const supported=createClimb();
  start(supported);
  const good=supported.state.hands[1].grip;
  run(supported,.35,{r2:.58,ry:-1,x:-.30,y:-.54});
  assert.equal(supported.state.hands[1].grip,good);
});

test("dropping is recoverable on the mat, never a game over",()=>{
  const g=createClimb(), initial=g.state.y;
  start(g);
  run(g,.25);
  assert(g.state.hands.every(h=>!h.grip));
  run(g,1);
  assert.equal(g.state.y,initial);
  run(g,.4,both);
  assert(g.state.hands.every(h=>h.grip));
  assert(g.sensation()>=0 && g.sensation()<=1);
});

test("pixel scenery and articulated limbs draw finite coordinates",()=>{
  const g=createClimb(), calls=[];
  const ctx=new Proxy({},{
    get(o,key){return o[key]??((...args)=>{assert(args.every(v=>Number.isFinite(v)));calls.push(key);});},
  });
  g.draw(ctx);
  start(g);
  g.draw(ctx);
  assert(calls.includes("clip")&&calls.includes("ellipse")&&calls.includes("stroke"));
});

test("an arm's training reduces its own fatigue for the same loaded pull",()=>{
  const ordinary=createClimb(), trained=createClimb();
  for(const g of [ordinary,trained])start(g);
  trained.state.hands[0].strength=6;
  for(const g of [ordinary,trained])run(g,1,{l2:.83,y:-.74});
  const [a,b]=[ordinary.state.hands,trained.state.hands];
  assert.ok(b[0].stamina-a[0].stamina>.6);
  assert.ok(a[0].holdSeconds>a[1].holdSeconds);
  assert.ok(a[0].moveSeconds>a[1].moveSeconds);
  assert.equal(b[1].strength,0);
});

test("a real exhausted grip releases, then that hand can recover on a ledge",()=>{
  const g=createClimb();start(g);
  const a=g.state.hands[0];
  a.stamina=.005;
  run(g,1/120,{l2:1,r2:1});
  assert.equal(a.grip,null);
  assert.equal(a.spent,true);
  run(g,2);
  assert.ok(a.stamina>10);
  run(g,.4,both);
  assert.equal(a.spent,false);
  assert.ok(a.grip);
});

test("alternating real stick and trigger inputs reaches all ten checkpoints with retained training",()=>{
  const game=createClimb(), s=game.state, reached=[];
  const limit=x=>Math.max(-1,Math.min(x,1));
  let target=null, restUntil=0, last=0;
  let beforeDrop;
  for(let n=0;n<60*155&&!s.summit;n++){
    if(s.checkpoint!==last){
      reached.push(s.checkpoint);last=s.checkpoint;
      restUntil=s.time+2;target=null;
      if(last===1)beforeDrop=s.hands.map(h=>h.strength);
    }
    if(s.time<restUntil){
      game.step(1/60,{});
      if(last===1){
        assert.ok(s.y<=checkpoints[0].y);
        assert.deepEqual(s.hands.map(h=>h.strength),beforeDrop);
      }
      continue;
    }
    if(!target){
      const [l,r]=s.hands;
      const anchor=l.grip&&(!r.grip||l.grip.y<r.grip.y)?0:r.grip?1:null;
      const arm=anchor===null?0:1-anchor, sign=arm?1:-1;
      const grip=anchor===null?null:s.hands[anchor].grip;
      const choices=holds.filter(h=>h!==s.hands[arm].grip&&h!==grip&&h.y<s.y-10&&h.y>s.y-53&&
        Math.abs(h.x-s.x-sign*15)<37&&Math.hypot((h.x-s.x-sign*15)*.85,h.y-s.y+18)<52&&
        (!h.kind||!grip)&&(!grip||h.y<grip.y-6));
      const score=h=>h.y+Math.abs(h.x-(s.x+sign*16))*.5;
      choices.sort((a,b)=>score(a)-score(b));
      if(choices.length)target={arm,anchor,hold:choices[0],since:n};
    }
    const input=[[0,0,0],[0,0,0]];
    if(target){
      const {arm,anchor,hold,since}=target;
      const h=s.hands[arm], sign=arm?1:-1;
      input[arm]=[limit((hold.x-s.x-sign*15)/39),limit((hold.y-s.y+18)/37),0];
      if(anchor!==null)input[anchor]=[0,-1,.76];
      if(n-since>4&&Math.hypot(h.x-hold.x,h.y-hold.y)<10)input[arm][2]=.87;
      if(h.grip===hold||n-since>36)target=null;
    }else{
      for(let i=0;i<2;i++)if(s.hands[i].grip)input[i]=[0,-1,.78];
    }
    game.step(1/60,{x:input[0][0],y:input[0][1],l2:input[0][2],rx:input[1][0],ry:input[1][1],r2:input[1][2]});
  }
  assert.ok(s.summit,"the route can be climbed, not just generated");
  assert.deepEqual([...reached,s.checkpoint],[1,2,3,4,5,6,7,8,9,10]);
  assert.equal(s.metres,1000);
  assert.ok(s.hands[0].strength>s.hands[1].strength+2);
  assert.ok(s.hands[0].stamina>0&&s.hands[1].stamina>0);
  assert.ok(s.finale);
  const once=s.finale, strength=s.hands.map(h=>h.strength);
  run(game,4,{...up,x:1,rx:-1});
  assert.equal(s.finale,once,"the finale starts and grants training only once");
  assert.deepEqual(s.hands.map(h=>h.strength),strength);
  assert.equal(s.metres,1000);
  assert.equal(summitShot(once,s.time,summitPeak).complete,true);
});

test("in the summit shot the pole plants before the flex and the camera pushes into the bust",()=>{
  const finale={started:10,x:192,footY:summitPeak.y+80};
  const arrival=summitShot(finale,10,summitPeak);
  const planting=summitShot(finale,11.1,summitPeak);
  const pose=summitShot(finale,11.95,summitPeak);
  const close=summitShot(finale,13.8,summitPeak);
  assert.equal(arrival.plant,0); assert.equal(arrival.zoom,1);
  assert.ok(planting.plant>.1&&planting.plant<1);
  assert.equal(planting.cheer,0);assert.equal(planting.zoom,1);
  assert.equal(pose.planted,true);assert.ok(pose.cheer>.8);
  assert.ok(close.zoom>4&&close.complete);
  assert.equal(close.poleX,pose.poleX);assert.equal(close.poleY,pose.poleY);
  assert.equal(close.y,summitPeak.y);
});
