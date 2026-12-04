import test from "node:test";
import assert from "node:assert/strict";
import {surf} from "../public/atletica/surf.js";

function tick(game,ticks,input={}){
  for(let n=0;n<ticks;n++)game.step(1/60,input);
}
test("surf trades wave height for speed and spends momentum to climb",()=>{
  const game=surf.create(), passive=surf.create(), {state}=game;
  tick(game,32,{y:1});tick(passive,32);
  assert(state.h<passive.state.h-.15);
  assert(state.speed>passive.state.speed+12);
  const oldH=state.h,oldS=state.speed;
  tick(game,25,{y:-1});
  assert(state.h>oldH);
  assert(state.speed<oldS-7);
  const x=state.x;
  tick(game,18,{rx:1,ry:1});
  assert(state.carve>.7&&state.crouch>.7&&state.x>x);
  assert(state.spray.length>0&&state.wake.length>0);
  assert(game.sensation()>0&&game.sensation()<=1);
});

test("waves renew after wipeouts or a full ride without a score",()=>{
  const game=surf.create(), {state}=game;
  tick(game,100,{y:-1});tick(game,55);
  assert(state.bails>0);
  assert(state.wave>1);
  const before=state.wave;
  tick(game,1300,{x:.55});
  assert(state.wave>before);
  assert.equal(state.score,undefined);
  assert([state.x,state.h,state.speed].every(Number.isFinite));
  const ctx=new Proxy({},{get:(target,key)=>target[key]??(()=>{}),set:(target,key,value)=>(target[key]=value,true)});
  game.draw(ctx);
});

test("visible whitewater follows the breaking shoulder across the glassy face",()=>{
  const game=surf.create();
  function brightLipEnd(){
    const at=[];
    const c=new Proxy({fillRect(x){if(this.fillStyle==="#c8ead7")at.push(x)}},{
      get:(obj,key)=>obj[key]??(()=>{}),
      set:(obj,key,v)=>(obj[key]=v,true)
    });
    game.draw(c);
    assert(at.length>0);
    return Math.max(...at);
  }
  const first=brightLipEnd();
  assert(first<25);
  tick(game,4*60);
  assert(brightLipEnd()>first+72);
});
