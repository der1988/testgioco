import {test} from "node:test";
import assert from "node:assert/strict";
import {createWire,wireHeadlines} from "../src/lab-wire.ts";

test("the fictional wire rotates at least fifty distinct headlines",()=>{
  assert(wireHeadlines.length>=50);
  assert.equal(new Set(wireHeadlines).size,wireHeadlines.length);
  assert(wireHeadlines.every(line=>line.length<125));
});
test("shuffle uses every headline, and does not repeat at a cycle boundary",()=>{
  let state=123;
  const next=createWire(()=>(state=(Math.imul(state,1664525)+1013904223)>>>0)/2**32);
  let previous;
  for(let cycle=0;cycle<6;cycle++){
    const items=Array.from(wireHeadlines,next);
    assert.deepEqual(new Set(items),new Set(wireHeadlines));
    assert.notEqual(items[0],previous);
    previous=items.at(-1);
  }
  // With a high fixed random value, the raw permutations coincide.
  const staticNext=createWire(()=>.999);
  assert.deepEqual(Array.from(wireHeadlines,staticNext),wireHeadlines.toReversed());
});
