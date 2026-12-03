import test from "node:test";
import assert from "node:assert/strict";
import {createGirino, drawGirinoPreview} from "../public/insect/girino.js";
const tick = (w, n, x = 0) => { for (let i=0;i<n;i++) w.step(1/60,{x}); };

test("alternating strokes propel a tadpole; a held direction does not", () => {
  const rhythm=createGirino(), held=createGirino();
  for(let i=0;i<6;i++) tick(rhythm,12,i%2?1:-1);
  tick(held,72,-1);
  assert(rhythm.state.x > 165);
  assert(rhythm.state.speed > held.state.speed + 40);
  assert(rhythm.state.wakes.length > 1);
  const x=rhythm.state.x, old=rhythm.state.speed;
  tick(rhythm,9);
  assert(rhythm.state.x>x && rhythm.state.speed<old);
  assert(held.state.x<124);
});

test("repeated same-side flicks turn rather than build up speed", () => {
  const w=createGirino();
  for(let i=0;i<4;i++){tick(w,10,1);tick(w,7,0);}
  assert(w.state.heading>1);
  assert(w.state.speed<10);
  assert.equal(w.state.wakes.length,0);
});

test("draws main room and catalog preview in integer pixels", () => {
  const calls=[];
  const g={fillRect(...a){calls.push(a);}};
  createGirino().draw(g, 1);
  assert.deepEqual(calls[0],[0,0,320,180]);
  calls.length=0;
  drawGirinoPreview(g,1.3);
  assert.deepEqual(calls[0],[0,0,320,180]);
  assert(calls.every(a=>a.every(Number.isInteger)));
});
