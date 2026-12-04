import test from "node:test";
import assert from "node:assert/strict";
import {skate} from "../public/atletica/skate.js";
const keys={x:0,y:0,rx:0,ry:0,l2:0,r2:0,a:false,b:false,ap:false,bp:false};
const run=(g,n,i)=>{for(let k=0;k<n;k++)g.step(1/120,{...keys,...i})};
test("Skate has analog steering and velocity after a foot push",()=>{
 const g=skate.create();
 run(g,120,{a:true});const v=g.state.v,y=g.state.y;
 assert(v>20);assert(g.sensation()>0);
 run(g,48,{x:.55});assert(g.state.v>v*.7);assert(g.state.y>y+1);
});
test("Four Flick-It gestures register only after load and land in free play",()=>{
 for(const [name,rx,ry] of [["Ollie",0,-1],["Kickflip",.7,-.75],["Heelflip",-.72,-.75],["Pop shuv-it",.9,0]]){
   const g=skate.create();
   run(g,8,{rx,ry});assert(g.state.grounded,name+" requires setup");
   run(g,20,{ry:1});run(g,1,{});run(g,1,{rx,ry});
   assert.equal(g.state.trick,name);assert(!g.state.grounded);
   run(g,21,{l2:.83});assert(g.state.grab<-.5);
   run(g,120,{});assert(g.state.grounded);assert.equal(g.status(),name);
 }
});
test("Bank contributes real elevation and rail supports a committed grind",()=>{
 const g=skate.create();
 Object.assign(g.state,{x:66,y:63,a:0,v:42});
 run(g,52,{a:true});assert(g.state.z>5);
 Object.assign(g.state,{x:193,y:67,a:0,z:13,vd:-32,v:39,grounded:false,trick:"Ollie",air:.6});
 run(g,10,{});assert(g.state.grind);assert.equal(g.status(),"Grind");
});
