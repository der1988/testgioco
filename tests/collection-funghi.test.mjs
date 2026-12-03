import test from "node:test";
import assert from "node:assert/strict";
import { entries } from "../public/insect/collections/funghi.js";

const get = (n) => entries[n].animal.create();
function play(o, t, i = {}) {for(let n=0;n<Math.round(120*t);n++) o.step(1/120,i);}

test("fungi entries expose distinct live scenes and integer-pixel previews", () => {
  assert.deepEqual(entries.map(e=>e.id),Array.from({length:10},(_,i)=>140+i));
  assert.equal(new Set(entries.map(e=>e.specimen[0])).size, 10);
  const pictures=new Set();
  for(const entry of entries){
    const o=entry.animal.create(), calls=[];
    const g={fillRect(...p){assert.ok(p.every(Number.isInteger));calls.push(this.fillStyle+":"+p.join(","));}};
    o.step(1/30,{x:1,y:-1,aim:{x:-1,y:1},pressure:1,secondary:.6});
    o.draw(g,1.3);
    const before=calls.length;
    entry.animal.preview(g,1.3);
    assert.ok(before>300 && calls.length>before);
    pictures.add(calls.slice(0,8).join());
  }
  assert.equal(pictures.size,10);
});

test("Pleurotus tips are independent and across-grain growth depletes reserve until a pocket connects",()=>{
  const o=get(0),s=o.state;
  play(o,.45,{y:-1});
  assert.ok(s.reserve<.93);
  assert.equal(s.tips[0].x,53);
  assert.equal(s.tips[1].y,105);
  play(o,1.28,{x:1});
  assert.ok(s.pockets[0]);
  assert.ok(s.reserve>.94);
  assert.equal(s.tips[1].x,54);
});

test("Shiitake allocates water to separate caps and shared inflow slows each",()=>{
  const a=get(1),b=get(1);
  play(a,1,{secondary:1});play(b,1,{secondary:1,pressure:1});
  assert.ok(a.state.water[0]>b.state.water[0]);
  assert.ok(b.state.water[1]>a.state.water[1]);
  assert.ok(a.state.caps[0]>a.state.caps[1]);
});

test("Prataiolo needs expansion and a weight shift to move the dirt wedge",()=>{
  const a=get(2),b=get(2);
  play(a,2.4,{pressure:1});play(b,2.4,{pressure:1,x:1});
  assert.equal(a.state.wedge,0);
  assert.equal(b.state.loose,true);
});

test("Vescia leaf tips send drops to different sides and impact size changes puff",()=>{
  for(const dir of [-1,1]){
    const o=get(3),seen=new Set();let hit;
    for(let i=0;i<120*10;i++){
      o.step(1/120,{x:dir});
      for(const puff of o.state.puffs){seen.add(puff.large);hit=puff;}
    }
    assert.ok(hit);
    assert.ok(dir>0?hit.x>212:hit.x<108);
    assert.equal(seen.size,2);
  }
});

test("Nido cup changes a rain-launched pellet's velocity",()=>{
  const a=get(4),b=get(4);
  play(a,1,{x:-.7});play(b,1,{x:.7});
  assert.ok(a.state.eggs[0].vx<0);
  assert.ok(b.state.eggs[0].vx>0);
});

test("Muffa edges grow independently and contact reroutes resources",()=>{
  const o=get(5);
  play(o,.82,{x:1});
  assert.equal(o.state.edges[1].x,228);
  assert.equal(o.state.linked,false);
  play(o,1.6,{x:1,aim:{x:-1,y:0}});
  assert.equal(o.state.linked,true);
  play(o,.8);
  assert.ok(o.state.flux>.01);
});

test("Lievito support changes whether high inflation bursts the dough",()=>{
  const a=get(6),b=get(6);
  play(a,2,{pressure:1});play(b,2,{pressure:1,secondary:1});
  assert.ok(a.state.burst>0);
  assert.equal(b.state.burst,0);
  assert.ok(b.state.gas>a.state.gas);
});

test("Micorriza reinforcement favors the chosen opposite resource paths",()=>{
  const o=get(7);
  play(o,3,{y:-1,aim:{x:0,y:1},pressure:1,secondary:1});
  assert.ok(o.state.amount[0]>o.state.amount[1]+.5);
  assert.ok(o.state.amount[2]>o.state.amount[1]+.5);
  assert.ok(o.state.arrivals.every(Boolean));
});

test("Spugnola's independent rims trap or drain their own drops",()=>{
  const o=get(8);
  play(o,2,{y:-1,aim:{x:0,y:1}});
  assert.ok(o.state.water[0]>.25);
  assert.equal(o.state.water[1],0);
  play(o,1,{y:1,aim:{x:0,y:-1}});
  assert.ok(o.state.water[0]<.15);
  assert.ok(o.state.water[1]>0);
});

test("Mensola base thickness supports longer reach under a debris load",()=>{
  const a=get(9),b=get(9);
  play(a,3,{x:1,pressure:1});
  play(b,3,{x:1,pressure:1,secondary:1});
  assert.ok(a.state.sag>b.state.sag+10);
  assert.equal(a.state.connected,false);
  assert.equal(b.state.connected,true);
});
