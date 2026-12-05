import test from "node:test";
import assert from "node:assert/strict";
import {createFootActions,wheelIndex,inventory} from "../public/circuito/foot-actions.js";
import {createShoppers} from "../public/circuito/shoppers.js";
import {layout} from "../public/circuito/lot.js";

test("the wheel maps right-stick quadrants to four explicit items",()=>{
  assert.equal(wheelIndex(0,0),null);
  assert.deepEqual([[0,-1],[1,0],[0,1],[-1,0]].map(([x,y])=>inventory[wheelIndex(x,y)].name),["Mano","Pistola","Canne mozze","Granata"]);
});
function scene(){
  const crowd=createShoppers(layout),target=crowd.state.people[0],player={x:100,y:100,angle:0};
  Object.assign(target,{x:136,y:100});
  crowd.state.people.splice(1);
  const foot=createFootActions(layout,crowd);foot.enterFoot(player);
  return {crowd,target,player,foot};
}
test("a fictional shot follows aim, respects garage props, and leaves a pixel stain",()=>{
  const {crowd,target,player,foot}=scene();
  foot.select(1);foot.aim(player,1,0,1/60);
  foot.step(1/60,player,true,[{x:118,y:100,angle:0,width:20,length:10}]);
  assert.equal(crowd.state.stains.length,0);
  assert.equal(foot.state.fx[0].stop,true);
  foot.step(.28,player,false,[]);
  foot.step(1/60,player,true,[]);
  assert.equal(crowd.state.stains.length,1);
  assert(target.fall>.3);
  assert.equal(foot.state.events[0],"sidearm");
  crowd.step(.06,null,[]);
  assert(crowd.state.stains[0].age>0);
  crowd.reset();assert.equal(crowd.state.stains.length,0);
});
test("hand action is short and leaves no stain; the grenade has a visible delayed effect",()=>{
  const {crowd,target,player,foot}=scene();
  target.x=player.x+6;
  foot.step(1/60,player,true,[]);
  assert(target.stunned>0);
  assert(!crowd.state.stains.length);
  target.x=player.x+26;
  foot.select(3);foot.step(.5,player,false,[]);
  foot.step(1/60,player,true,[]);
  assert.equal(foot.state.throws.length,1);
  assert.equal(crowd.state.stains.length,0);
  for(let i=0;i<60;i++){crowd.step(1/60,null,[]);foot.step(1/60,player,false,[]);}
  assert.equal(foot.state.throws.length,0);
  assert(foot.state.fx.some(f=>f.kind==="burst"));
});

test("vehicle impacts produce persistent staining without changing low-speed contacts",()=>{
  const crowd=createShoppers(layout), p=crowd.state.people[0],{x,y}=p;
  const car=(x,y,vx)=>({x,y,vx,vy:0,angle:0,width:12,length:22,speed:vx});
  crowd.step(.016,car(x,y,0),[]);
  assert.equal(crowd.state.stains.length,0);
  crowd.reset();
  crowd.step(1/120,car(x-23,y,180),[]);
  crowd.step(.25,car(x+22,y,180),[]);
  assert.equal(crowd.state.stains.length,1);
  for(let i=0;i<210;i++)crowd.step(1/60,null,[]);
  assert.equal(crowd.state.stains.length,1);
  assert(crowd.state.stains[0].age>3);
});
