import {test} from "node:test";
import assert from "node:assert/strict";
import {banterAt,banterCycleMs,banterStarts,exchanges} from "../src/lab-banter.ts";

test("the 12 dialogues rotate once before repeating, with space to read every line",()=>{
  assert.equal(exchanges.length,12);
  assert(!banterAt(0));
  for (const [i,at] of banterStarts.entries()) {
    const next=banterStarts[i+1]??banterCycleMs;
    assert(next-at>=10000&&next-at<=15000);
    const output=new Set();
    for(let t=at;t<next;t+=40){
      const cue=banterAt(t+1700);
      if(cue){assert.equal(cue.exchange,i);output.add(cue.line);}
    }
    assert.deepEqual([...output],exchanges[i]);
    assert(!banterAt(1700+next-320),"a short rest at the end of each exchange");
    assert(exchanges[i].every(([speaker],j,lines)=>j===0||lines[j-1][0]!==speaker));
  }
  assert.equal(banterAt(1700+banterCycleMs)?.line,exchanges[0][0]);
});
