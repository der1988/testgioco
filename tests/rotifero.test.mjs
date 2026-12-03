import test from 'node:test';
import assert from 'node:assert/strict';
import {createRotifero,drawRotiferoPreview} from '../public/insect/rotifero.js';

const frames=(g,n,i)=>{for(let j=0;j<n;j++)g.step(1/120,i);};

test('equal crown pressures propel in a straight line while individual sides steer oppositely',()=>{
  const quiet=createRotifero(),weak=createRotifero(),both=createRotifero(),l=createRotifero(),r=createRotifero();
  frames(quiet,60,{});
  frames(weak,60,{pressure:.32,secondary:.32});
  frames(both,60,{pressure:.8,secondary:.8});
  frames(l,60,{secondary:.8});
  frames(r,60,{pressure:.8});
  assert.equal(quiet.state.y,108);
  assert(both.state.y<weak.state.y-5 && weak.state.y<108);
  assert.equal(both.state.x,100);
  assert(l.state.angle>both.state.angle+.25);
  assert(r.state.angle<both.state.angle-.25);
  assert(Math.abs(l.state.x+r.state.x-200)<1e-8);
});
test('a stem holds the swimmer still but leaves two independently visible whirlpools',()=>{
  const l=createRotifero(),r=createRotifero(),calm=createRotifero();
  for(const g of [l,r,calm]) frames(g,1,{fix:true});
  assert.equal(l.state.anchor,0);
  frames(l,22,{secondary:1,fix:true});
  frames(r,22,{pressure:1,fix:true});
  frames(calm,22,{fix:true});
  for(const g of [l,r,calm]) {
    assert.equal(g.state.anchor,0,'held anchor button does not repeat');
    assert.equal(g.state.x,100);
    assert.equal(g.state.y,110);
  }
  const impact=(g,j)=>{
    const a=g.state.particles[j],b=calm.state.particles[j];
    return Math.hypot(a.vx-b.vx,a.vy-b.vy);
  };
  assert(impact(l,43)>impact(r,43)+5);
  assert(impact(r,44)>impact(l,44)+5);
  frames(l,1,{});
  frames(l,1,{fix:true});
  assert.equal(l.state.anchor,-1);
  frames(l,68,{pressure:1,secondary:1});
  assert(l.state.y<95);
});
test('anchor cannot latch away from the stem and the scene uses integer pixels',()=>{
  const g=createRotifero(),pixels=[];
  Object.assign(g.state,{x:180,y:60});
  frames(g,1,{fix:true});
  assert.equal(g.state.anchor,-1);
  const c={fillRect(...a){pixels.push(a);}};
  g.draw(c,1);drawRotiferoPreview(c,1.3);
  assert.deepEqual(pixels[0],[0,0,320,180]);
  assert(pixels.length>220&&pixels.every(p=>p.every(Number.isInteger)));
});
