import { test } from "node:test";
import assert from "node:assert/strict";
import { ice } from "../public/atletica/ice.js";

const idle={x:0,y:0,rx:0,ry:0,l2:0,r2:0,a:false,b:false,ap:false,bp:false};
const pulse=(game,frames,input={})=>{for(let k=0;k<frames;k++)game.step(1/120,{...idle,...input});};
const near=(x,y,n=1e-5)=>Math.abs(x-y)<n;

test("blades coast after release and carve a visible curve",()=>{
  const game=ice.create(),s=game.state;
  pulse(game,110,{x:1});
  assert.ok(s.speed>40);
  const x=s.x;
  pulse(game,28);
  assert.ok(s.x>x+5);
  assert.ok(s.speed>20);
  assert.ok(s.marks.flat().length>20);
  const y=s.y;
  pulse(game,97,{x:1,y:-.6,ry:-.5});
  assert.ok(s.y<y-5);
  assert.ok(s.edge<-.2);
  assert.ok(game.sensation()>0);
});

test("each arm contributes independently to rotational inertia",()=>{
  const open=ice.create(),single=ice.create(),both=ice.create();
  pulse(open,150,{rx:1});
  pulse(single,150,{rx:1,l2:1});
  pulse(both,150,{rx:1,l2:1,r2:1});
  assert.ok(open.state.spin<single.state.spin&&single.state.spin<both.state.spin);
  assert.ok(both.state.spin>open.state.spin*2.7);
  assert.ok(near(single.state.x,192)&&near(single.state.y,160));
  assert.ok(single.state.arms[0]<.10&&single.state.arms[1]>.99);
  pulse(both,30);
  assert.ok(both.state.spin<single.state.spin);
});

test("the skates lift, leave no marks airborne, then mark the ice again",()=>{
  const game=ice.create(),s=game.state;
  pulse(game,68,{x:1});
  pulse(game,1,{x:1,ap:true});
  assert.ok(s.z>0);
  assert.equal(game.sensation(),0);
  const marks=s.marks.flat().length;
  pulse(game,38,{x:1});
  assert.ok(s.z>10);
  assert.equal(s.marks.flat().length,marks);
  pulse(game,130,{x:1});
  assert.equal(s.z,0);
  assert.ok(s.marks.flat().length>marks);
});

test("an engaged edge takes a tighter line, hisses and cuts deeper than a flat skid",()=>{
  const flat=ice.create(),carve=ice.create();
  for(const game of [flat,carve])Object.assign(game.state,{xv:45,yv:18,speed:48});
  pulse(flat,40);
  pulse(carve,40,{ry:1});
  assert.equal(flat.state.bite,0);
  assert(carve.state.bite>.52);
  assert(carve.state.theta>.16);
  assert(carve.state.sideSlip<flat.state.sideSlip*.44);
  assert(carve.sensation()>flat.sensation()*1.7);
  assert(flat.state.marks.flat().every(m=>!m.cut));
  assert(carve.state.marks.flat().some(m=>m.cut));
});
