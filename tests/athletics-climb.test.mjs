import test from "node:test";
import assert from "node:assert/strict";
import {createClimb,climb} from "../public/atletica/climb.js";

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
