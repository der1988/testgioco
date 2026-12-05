import {test} from "node:test";
import assert from "node:assert/strict";
import {checkSquad} from "../public/war-games/squad.js";
import {createMission,update,entry,beacon,exit,width,height,cabins} from "../public/war-games/mission.js";
const frame=(game,patch={},frames=1)=>{
  for(let i=0;i<frames;i++)update(game,{x:0,y:0,ax:0,ay:0,fire:false,...patch,group:i===0&&patch.group,swap:i===0&&patch.swap},1/120);
};
test("War Games: aim is independent of movement, and R2 fires along the aim",()=>{
  const game=createMission();
  frame(game,{x:1,ay:-1,fire:true});
  assert(game.player.x>entry.x);
  assert.equal(game.player.y,entry.y);
  assert.equal(game.aim,-Math.PI/2);
  assert.equal(game.shots.length,1);
  assert(game.shots[0].dy<0);
  assert(Math.abs(game.shots[0].dx)<.00001);
  frame(game);
  assert.equal(game.aim,-Math.PI/2);
});
test("War Games: X leaves allies in place and X again regroups around an obstructing cabin",()=>{
  const game=createMission();game.bots=[];
  const cabin=cabins[0],x=cabin.x,y=cabin.y+Math.floor(cabin.h*.5),far=x+cabin.w+15;
  Object.assign(game.player,{x:x-14,y});
  game.allies.forEach((a,i)=>Object.assign(a,{x:far,y:y+i*5}));
  frame(game,{group:true},120);
  assert.equal(game.squad,false);
  assert.deepEqual(game.allies.map(a=>a.x),[far,far]);
  frame(game,{group:true},850);
  assert.equal(game.squad,true);
  assert(game.allies.every(a=>a.x<x));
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
  frame(game,{group:true},2400);
  assert.equal(game.result,"won");
  const failed=createMission();failed.player.health=1;
  failed.shots.push({x:failed.player.x,y:failed.player.y,dx:0,dy:0,ttl:1,team:1});
  frame(failed);
  assert.equal(failed.result,"lost");
});

test("War Games: the briefing controls the active roster, each role can be switched to",()=>{
  assert.equal(checkSquad(["neri","riva","riva"]),false);
  assert.equal(checkSquad(["neri","leo","sola"]),true);
  const game=createMission(["neri","leo","sola"]);
  assert.deepEqual(game.squadMembers.map(a=>a.kit.id),["neri","leo","sola"]);
  assert.equal(game.player.kit.id,"neri");
  frame(game,{swap:true});
  assert.equal(game.player.kit.id,"leo");
  assert.deepEqual(game.allies.map(a=>a.kit.id),["neri","sola"]);
  frame(game,{swap:true},8);
  assert.equal(game.player.kit.id,"sola");
});
test("War Games: the four roles differ and the blast can reach two robots",()=>{
  const game=createMission(["neri","leo","sola"]);
  const bot=(x,y,i)=>({x,y,ox:x,oy:y,i,a:0,walk:0,health:2,cool:10,flash:0});
  game.bots=[bot(entry.x+36,entry.y,0),bot(entry.x+37,entry.y+11,1)];
  frame(game,{ax:1,fire:true},33);
  assert(game.bots.every(b=>b.health===0));
  const move=(id)=>{
    const g=createMission([id,...["riva","neri","leo","sola"].filter(x=>x!==id).slice(0,2)]);
    g.bots=[];
    frame(g,{x:1,fire:true,ax:1},8);
    return {travel:g.player.x-entry.x,shot:g.shots[0],cadence:g.player.kit.cadence};
  };
  assert(move("leo").travel>move("riva").travel);
  assert(move("riva").cadence<move("neri").cadence);
  assert(move("sola").shot.dx>move("riva").shot.dx);
  assert(width*height>640*344*2);
  assert(cabins.every(c=>c.h>=36));
});
