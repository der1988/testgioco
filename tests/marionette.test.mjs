import {test} from "node:test";
import assert from "node:assert/strict";
import {createServer} from "vite";

const v=await createServer({server:{middlewareMode:true,hmr:false}});
const {marionette,createMarionette,stageFloor}=await v.ssrLoadModule("/src/games/marionette.ts");
await v.close();
const simulate=(toy,n,input={})=>{for(let i=0;i<n;i++)toy.step(1/120,{x:0,y:0,...input});};

test("the neutral marionette stands, the main control suspends it, and slack cannot push it down",()=>{
  const toy=createMarionette();
  simulate(toy,160);
  const b=toy.state.body;
  assert(b.leftFoot.grounded && b.leftFoot.y>stageFloor-.07);
  assert(b.rightFoot.grounded && b.rightFoot.y>stageFloor-.07);
  const groundTorso=b.hips.y;
  simulate(toy,160,{y:-1});
  assert(b.leftFoot.y<stageFloor-7&&b.rightFoot.y<stageFloor-7);
  assert(b.hips.y<groundTorso-11);
  assert(toy.state.cables.some(c=>!c.loaded&&Math.hypot(c.x-c.end.x,c.y-c.end.y)<c.length-2));
  simulate(toy,220);
  assert(b.leftFoot.grounded && b.leftFoot.y>stageFloor-.07);
  assert(b.rightFoot.grounded && b.rightFoot.y>stageFloor-.07);
});

test("analog triggers lift the matching wrist independently and gravity brings it back",()=>{
  const low=createMarionette(),high=createMarionette();
  simulate(low,160,{leftTrigger:.4});
  simulate(high,160,{leftTrigger:1});
  const b=high.state.body;
  assert(b.leftHand.y<low.state.body.leftHand.y-14);
  assert(b.rightHand.y>b.leftHand.y+25);
  simulate(high,210,{rightTrigger:1});
  assert(b.leftHand.y>b.rightHand.y+25);
  simulate(high,190);
  assert(Math.abs(b.leftHand.y-b.rightHand.y)<4);
});

test("rocker trades which leg rises; the crossbar inclines the shoulders",()=>{
  const toy=createMarionette(),b=toy.state.body;
  simulate(toy,160,{rx:1});
  assert(b.leftFoot.y<b.rightFoot.y-6 && b.rightFoot.grounded);
  simulate(toy,160,{rx:-1});
  assert(b.rightFoot.y<b.leftFoot.y-6 && b.leftFoot.grounded);
  simulate(toy,160,{ry:1});
  assert(b.a.y>b.b.y+7);
  simulate(toy,160,{ry:-1});
  assert(b.b.y>b.a.y+6);
});

test("translation preserves the wooden joints, and contact moves the stage prop",()=>{
  const toy=createMarionette(),b=toy.state.body;
  for(let i=0;i<200;i++)simulate(toy,1,{x:1,rx:Math.sin(i/15)*.64});
  assert(toy.state.bar.x>220);
  assert(b.hips.x>214);
  assert(toy.state.prop.x>228);
  assert(Math.abs(Math.hypot(b.a.x-b.b.x,b.a.y-b.b.y)-22)<1);
  assert(b.leftFoot.y<=stageFloor&&b.rightFoot.y<=stageFloor);
  assert(Object.values(b).every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));
});

test("the cartridge draws the full pixel stage and never starts a timer or scoring",()=>{
  const game=marionette.create({effect(){},sound(){}});
  const commands=[];
  const fake={rect(x,y,w,h,ink){commands.push([x,y,w,h,ink]);}};
  simulate(game,120,{leftTrigger:.6});
  game.draw(fake);
  assert.deepEqual(commands[0],[0,0,320,180,"#271e30"]);
  assert(new Set(commands.map(c=>c[4])).size>20);
  assert(commands.some(c=>c[4]==="#e6c6a2"));
  assert.equal(game.score(),0);
  assert(game.sandbox&&!game.outcome()&&!game.hud());
});
