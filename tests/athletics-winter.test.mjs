import { test } from 'node:test';
import assert from 'node:assert/strict';
import { winter } from '../public/atletica/winter.js';

const neutral={x:0,y:0,rx:0,ry:0,l2:0,r2:0,a:false,b:false,ap:false,bp:false};
const tracedCanvas=new Proxy({},{
  get(obj,key) {
    return obj[key]??((...args)=>{
      for(const value of args) if(typeof value==='number') assert(Number.isFinite(value));
    });
  },
});
const dt=1/120;
const fixture=(index,frames,controls)=>{
  const game=winter[index].create();
  for(let f=0;f<frames;f++){
    game.step(dt,{...neutral,...controls(f,game.state)});
    if(f%41===0) game.draw(tracedCanvas);
  }
  return game;
};
const rhythm=f=>({l2:f%60<25?1:0,r2:f%60>=30&&f%60<55?1:0});
test('all six winter events run and draw finite coordinates under mixed analog inputs',()=>{
  assert.equal(new Set(winter.map(event=>event.id)).size,6);
  for(let i=0;i<6;i++)fixture(i,1800,f=>({
    x:Math.sin(f/43),y:Math.cos(f/60),rx:Math.cos(f/52),ry:Math.sin(f/45),
    l2:(Math.sin(f/20)+1)/2,r2:(Math.cos(f/20)+1)/2,ap:f%230===0,a:f%230<10,
  }));
});
test('ski jumping measures contact, rewards a controlled landing and restarts',()=>{
  const game=fixture(0,800,()=>({r2:.7,rx:.96,ry:.4}));
  assert(game.state.mark>195);
  assert.equal(game.state.phase,'glide');
  assert.match(game.status(), /pulito/);
  game.step(dt,{...neutral,ap:true});
  assert.equal(game.state.phase,'ramp');
  assert.equal(game.status(),'');
});
test('independent knee controls soften jumps over moguls',()=>{
  const stiff=fixture(1,850,()=>({})), soft=fixture(1,850,()=>({l2:.83,r2:1}));
  assert(soft.state.k1>.7 && soft.state.k1<soft.state.k2);
  assert(soft.state.z<stiff.state.z);
});
test('bob gains speed downstream and responds to steering',()=>{
  const {state}=fixture(2,150,()=>({x:.9}));
  assert(state.d>60 && state.x>.2);
});
test('alternating skating pushes outweigh holding both pedals',()=>{
  assert(fixture(3,1200,rhythm).state.d>fixture(3,1200,()=>({l2:1,r2:1})).state.d+110);
});
test('winter catalogue uses the same analog free skating as the stadium',()=>{
  const left=fixture(4,140,()=>({l2:1})).state;
  const right=fixture(4,140,()=>({r2:1})).state;
  assert(left.spin<-6&&right.spin>6);
  assert.match(winter[4].controls,/RS .*L2 \/ R2 Ruota/);
});
test('cross country travel gains momentum from alternating poles',()=>{
  assert(fixture(5,1200,rhythm).state.x>fixture(5,1200,()=>({})).state.x+55);
});
