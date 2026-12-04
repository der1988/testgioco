import { test } from "node:test";
import assert from "node:assert/strict";
import { beetleRace } from "../public/insect/nature.js";
import { drawBeetleRoom } from "../public/insect/beetle-art.js";

const neutral={x:0,y:0,action:false};
function drive(w,input=neutral,until=1600){
  for(let i=0;i<until&&!w.race.result;i++)w.step(1/120,input);
}

test("a full push wins a fair race; an unattended entry loses without its ball moving",()=>{
  const worn=beetleRace(), unattended=beetleRace();
  drive(worn,{...neutral,x:1});drive(unattended);
  assert.equal(worn.race.result,"player");
  assert(worn.ball.x>=worn.race.finish && worn.enemy.ball.x<worn.race.finish);
  assert.match(worn.status(),/vinto/);
  assert.equal(unattended.race.result,"enemy");
  assert.equal(unattended.ball.x,unattended.race.start);
  assert(unattended.enemy.ball.x>=unattended.race.finish);
  assert(worn.race.elapsed>4 && unattended.race.elapsed<9);
});

test("crossing the finish without the ball cannot win; both return to start after the result",()=>{
  const w=beetleRace();
  Object.assign(w.state,{x:w.race.finish+2,y:w.race.lanes[0]});
  w.step(1/120,neutral);
  assert.equal(w.race.result,null);
  assert.equal(w.ball.x,w.race.start);
  drive(w);
  const started=w.race.round;
  for(let i=0;i<362;i++)w.step(1/120,neutral);
  assert.equal(started+1,w.race.round);
  assert.equal(w.status(),"");
  assert.equal(w.ball.x,w.race.start);
  assert(w.enemy.ball.x<w.race.start+3);
});

test("braking lowers ball speed at contact; advancing straight still clears both sand and mounds",()=>{
  const a=beetleRace(),b=beetleRace();
  drive(a,{...neutral,x:1},160);drive(b,{...neutral,x:1},160);
  const roll=a.ball.roll;
  for(let i=0;i<40;i++){a.step(1/120,{...neutral,x:1});b.step(1/120,{...neutral,x:1,action:true});}
  assert(a.ball.vx>b.ball.vx);
  assert(a.ball.roll>roll);
  let jumped=false, slowed=false;
  while(!a.race.result){
    a.step(1/120,{...neutral,x:1});
    jumped ||= a.ball.z>0;
    slowed ||= a.ball.stuck>.05;
  }
  assert(jumped&&slowed);
});

test("finish is painted at the collision line and the winner raises a gold flag without an overlay",()=>{
  const w=beetleRace();drive(w,{...neutral,x:1});
  const calls=[];
  drawBeetleRoom({fillRect(...p){assert(p.every(Number.isInteger));calls.push([this.fillStyle,...p]);}},1.4,w);
  assert(calls.some(([ink,x,y,dx,dy])=>ink==="#f2dfad"&&x===w.race.finish-4&&y===w.race.lanes[0]-20&&dx===4&&dy===4));
  assert(calls.some(([ink,x])=>ink==="#ecbe65"&&x>298));
});
