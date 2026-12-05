import {test} from "node:test";
import assert from "node:assert/strict";
import {createMission,update,beacon,exit} from "../public/war-games/mission.js";
const frame=(game,patch={},frames=1)=>{
  for(let i=0;i<frames;i++)update(game,{x:0,y:0,ax:0,ay:0,fire:false,...patch,group:i===0&&patch.group},1/120);
};
test("War Games: aim is independent of movement, and R2 fires along the aim",()=>{
  const game=createMission();
  frame(game,{x:1,ay:-1,fire:true});
  assert(game.player.x>56);
  assert.equal(game.player.y,267);
  assert.equal(game.aim,-Math.PI/2);
  assert.equal(game.shots.length,1);
  assert(game.shots[0].dy<0);
  assert(Math.abs(game.shots[0].dx)<.00001);
  frame(game);
  assert.equal(game.aim,-Math.PI/2);
});
test("War Games: X leaves allies in place and X again regroups around an obstructing cabin",()=>{
  const game=createMission();game.bots=[];
  Object.assign(game.player,{x:380,y:71});
  game.allies=[{x:465,y:72,a:0,walk:0,cool:0},{x:465,y:68,a:0,walk:0,cool:0}];
  frame(game,{group:true},120);
  assert.equal(game.squad,false);
  assert.deepEqual(game.allies.map(a=>a.x),[465,465]);
  frame(game,{group:true},600);
  assert.equal(game.squad,true);
  assert(game.allies.every(a=>a.x<386));
});
test("War Games: beacon and squad are required for success; enemy hit can end the mission",()=>{
  const game=createMission();game.bots=[];
  Object.assign(game.player,exit);
  frame(game,{group:true});
  assert.equal(game.result,null);
  Object.assign(game.player,beacon);frame(game);
  assert(game.radio);
  Object.assign(game.player,exit);frame(game);
  assert.equal(game.result,null);
  frame(game,{group:true},1200);
  assert.equal(game.result,"won");
  const failed=createMission();failed.player.health=1;
  failed.shots.push({x:failed.player.x,y:failed.player.y,dx:0,dy:0,ttl:1,team:1});
  frame(failed);
  assert.equal(failed.result,"lost");
});
