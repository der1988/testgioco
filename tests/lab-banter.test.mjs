import {test} from "node:test";
import assert from "node:assert/strict";
import {createBanter,banterCycleMs,exchanges} from "../src/lab-banter.ts";

function cycle(at,index=0){
  const found=new Map(), first=1700+index*banterCycleMs;
  for(let offset=0;offset<banterCycleMs;offset+=20){
    const cue=at(first+offset);
    if(!cue)continue;
    if(!found.has(cue.exchange))found.set(cue.exchange,{start:offset,lines:new Set()});
    found.get(cue.exchange).lines.add(cue.line);
  }
  return [...found];
}
test("a shuffled round plays every exchange once, preserving line order and timing",()=>{
  assert.equal(exchanges.length,22);
  const at=createBanter(()=>.42);
  assert(!at(0));
  const result=cycle(at);
  assert.equal(result.length,exchanges.length);
  for(const [i,[id,{start,lines}]] of result.entries()){
    const next=result[i+1]?.[1].start??banterCycleMs;
    assert(next-start>=10000&&next-start<=15000);
    assert.deepEqual([...lines],exchanges[id]);
    assert(!at(1700+next-320),"a short rest at the end of each exchange");
    assert(exchanges[id].every(([speaker],j,lines)=>j===0||lines[j-1][0]!==speaker));
  }
});
test("different visits vary the order and do not repeat the saved opener",()=>{
  const first=createBanter(()=>.995);
  const opener=first(1700).exchange;
  assert.equal(opener,0);
  const next=createBanter(()=>.995,opener);
  assert.notEqual(next(1700).exchange,opener);
  assert.notDeepEqual(cycle(createBanter(()=>.23)).map(([id])=>id),cycle(first).map(([id])=>id));
});
test("each new round changes its opener and never repeats across its boundary",()=>{
  const at=createBanter(()=>.995);
  let prev=cycle(at);
  for(let n=1;n<5;n++){
    const current=cycle(at,n);
    assert.equal(current.length,exchanges.length);
    assert.notEqual(current[0][0],prev[0][0]);
    assert.notEqual(current[0][0],prev.at(-1)[0]);
    prev=current;
  }
});
