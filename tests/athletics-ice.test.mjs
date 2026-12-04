import { test } from "node:test";
import assert from "node:assert/strict";
import { ice } from "../public/atletica/ice.js";

const idle={x:0,y:0,rx:0,ry:0,l2:0,r2:0,a:false,b:false,ap:false,bp:false};
const pulse=(game,frames,input={})=>{for(let k=0;k<frames;k++)game.step(1/120,{...idle,...input});};
const near=(x,y,n=1e-5)=>Math.abs(x-y)<n;

test("left stick guides the blades, which coast after release and carve a visible curve",()=>{
  const game=ice.create(),s=game.state;
  pulse(game,110,{x:1});
  assert.ok(s.speed>40);
  const x=s.x;
  pulse(game,28);
  assert.ok(s.x>x+5);
  assert.ok(s.speed>20);
  assert.ok(s.marks.flat().length>20);
  const y=s.y;
  pulse(game,97,{x:.65,y:-.76});
  assert.ok(s.y<y-5);
  assert.ok(s.edge<-.2);
  assert.ok(game.sensation()>0);
});

test("right stick down compresses, then up releases an analog jump; no face button jumps",()=>{
  const weak=ice.create(),full=ice.create();
  pulse(full,36,{ry:-1,ap:true,a:true,b:true});
  assert.equal(full.state.z,0);
  pulse(full,25,{ry:1});
  pulse(weak,25,{ry:.48});
  assert(full.state.crouch>.85&&weak.state.crouch>.37);
  assert.equal(full.state.z,0);
  pulse(full,6);pulse(weak,6); // release one key before pressing the other
  pulse(full,8,{ry:-1});pulse(weak,8,{ry:-1});
  assert(full.state.z>0&&full.state.zv>weak.state.zv+18);
  const expired=ice.create();
  pulse(expired,25,{ry:1});pulse(expired,44);pulse(expired,30,{ry:-1});
  assert.equal(expired.state.z,0);
});

test("triggers rotate in opposite directions and proportionally on ice; right stick horizontal does not spin",()=>{
  const left=ice.create(),right=ice.create(),feather=ice.create(),neutral=ice.create();
  pulse(left,120,{l2:1});
  pulse(right,120,{r2:1});
  pulse(feather,120,{r2:.28});
  pulse(neutral,120,{l2:1,r2:1,rx:1});
  assert(near(left.state.x,192)&&near(right.state.y,160));
  assert(left.state.spin<-6&&right.state.spin>6);
  assert(near(left.state.spin,-right.state.spin));
  assert(feather.state.spin>1&&feather.state.spin<right.state.spin*.4);
  assert(near(neutral.state.spin,0));
  const spin=right.state.spin;
  pulse(right,25);
  assert(right.state.spin>0&&right.state.spin<spin*.45);
});

test("either trigger can start or reverse a spin after takeoff",()=>{
  const game=ice.create(),s=game.state;
  pulse(game,20,{ry:1});
  pulse(game,10,{ry:-1});
  assert(s.z>1&&near(s.spin,0));
  pulse(game,22,{r2:1});
  assert(s.z>7&&s.spin>8);
  pulse(game,22,{l2:1});
  assert(s.z>5&&s.spin<-7);
});

test("the skates lift, leave no marks airborne, then mark the ice again",()=>{
  const game=ice.create(),s=game.state;
  pulse(game,68,{x:1});
  pulse(game,25,{x:1,ry:1});pulse(game,1,{x:1,ry:-1});
  assert.ok(s.z>0);
  assert.equal(game.sensation(),0);
  const marks=s.marks.flat().length;
  pulse(game,38,{x:1,ry:-1});
  assert.ok(s.z>10);
  assert.equal(s.marks.flat().length,marks);
  pulse(game,160,{x:1,ry:-1});
  assert.equal(s.z,0);
  assert.ok(s.marks.flat().length>marks);
});

test("an engaged edge takes a tighter line, hisses and cuts deeper than a flat skid",()=>{
  const flat=ice.create(),carve=ice.create();
  for(const game of [flat,carve])Object.assign(game.state,{xv:45,yv:18,speed:48});
  pulse(flat,40);
  pulse(carve,40,{x:Math.SQRT1_2,y:Math.SQRT1_2});
  assert.equal(flat.state.bite,0);
  assert(carve.state.bite>.52);
  assert(carve.state.theta>.16);
  assert(carve.state.sideSlip<flat.state.sideSlip*.44);
  assert(carve.sensation()>flat.sensation()*1.7);
  assert(flat.state.marks.flat().every(m=>!m.cut));
  assert(carve.state.marks.flat().some(m=>m.cut));
});


function contact({ facing, travel = 0, speed = 44, theta = 0 }) {
  const rink=ice.create(), s=rink.state;
  Object.assign(s,{facing,theta,z:.44,zv:-74,speed,
    xv:Math.cos(travel)*speed,yv:Math.sin(travel)*speed});
  pulse(rink,1);
  assert.equal(s.z,0);
  return rink;
}

test("a landing compares the blades to real velocity, not to the steering heading",()=>{
  const north=contact({facing:-Math.PI/2,travel:-Math.PI/2,theta:0});
  assert.equal(north.state.fall,0);
  assert.ok(north.state.speed>39);
  assert.ok(Math.abs(north.state.theta+Math.PI/2)<.001);
  const sideways=contact({facing:0,travel:-Math.PI/2,theta:0});
  assert.ok(sideways.state.fall>1);
  assert.ok(sideways.state.speed<26);
});

test("parallel blades may catch a backward landing; a glancing transverse contact falls",()=>{
  const back=contact({facing:Math.PI});
  assert.equal(back.state.fall,0);
  assert.ok(back.state.backwardUntil>back.state.time);
  pulse(back,15);
  assert.ok(Math.abs(back.state.facing-Math.PI)<.18);
  assert.equal(contact({facing:19*Math.PI/180}).state.fall,0);
  assert.ok(contact({facing:35*Math.PI/180}).state.fall>0);
  assert.equal(contact({facing:Math.PI/2,speed:0}).state.fall,0);
});

test("after a fall, the skater slides with no blade marks or jump and then stands up",()=>{
  const rink=contact({facing:Math.PI/2}), s=rink.state;
  const x=s.x, count=s.marks.flat().length;
  pulse(rink,30,{ x:1,ry:1,r2:1 });
  pulse(rink,40,{ x:1,ry:-1,r2:1 });
  assert.equal(s.z,0);
  assert.equal(s.spring,0);
  assert.ok(s.x>x+3 && s.speed<4);
  assert.equal(s.marks.flat().length,count);
  pulse(rink,65);
  assert.equal(s.fall,0);
  pulse(rink,25,{ x:1,ry:1 });
  pulse(rink,5,{ x:1,ry:-1 });
  assert.ok(s.z>1);
});
