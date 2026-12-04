import { test } from "node:test";
import assert from "node:assert/strict";
import { covers } from "../public/cover/games/catalog.js";

const ids=["lunar-lander","qix","choplifter","time-pilot","tapper","mappy","flicky","thrust","rampage","super-sprint"];
const neutral={x:0,y:0,rx:0,ry:0,r2:0,l2:0,l1:0,r1:0,a:false,b:false,ap:false,bp:false,sfx(){}};

test("Cover has exactly the ten requested originals, in chronological order",()=>{
  assert.deepEqual(covers.map(c=>c.id),ids);
  assert.equal(new Set(covers.map(c=>c.title)).size,10);
  assert.deepEqual(covers.map(c=>c.year),[1979,1981,1982,1982,1983,1983,1984,1986,1986,1986]);
});

test("each Cover cart starts a fresh, independent playable run with readable instructions",()=>{
  for(const entry of covers){
    const first=entry.create(),second=entry.create();
    assert.notEqual(first.state,second.state,entry.id);
    assert.ok(entry.controls.trim()&&entry.description.trim(),entry.id);
    for(let i=0;i<120;i++)first.step(1/120,neutral);
    const st=second.status();
    assert.equal(st.stage,1,entry.id);
    assert.equal(st.phase,"play",entry.id);
    assert.equal(st.score,0,entry.id);
    assert.ok(st.objective.trim(),entry.id);
    assert.equal(typeof first.draw,"function",entry.id);
  }
});
