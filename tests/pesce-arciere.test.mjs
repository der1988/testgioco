import test from "node:test";
import assert from "node:assert/strict";
import {createPesceArciere, drawPesceArcierePreview} from "../public/insect/pesce-arciere.js";
const tick = (w, n, input = {}) => { for (let i=0;i<n;i++) w.step(1/60,input); };

test("analog pressure doses a single jet on release", () => {
  const weak=createPesceArciere(), strong=createPesceArciere();
  tick(weak,40,{pressure:.24}); tick(strong,40,{pressure:1});
  assert.equal(weak.state.particles.length,0);
  assert.equal(strong.state.particles.length,0);
  tick(weak,1); tick(strong,1);
  assert.equal(strong.state.particles.length,3);
  assert(strong.state.particles[0].vy < weak.state.particles[0].vy-90);
  tick(weak,75);
  assert.equal(weak.state.leaves[0].mode,"attached");
});

test("the right stick aims independently, and an aimed stream dislodges a leaf into the current", () => {
  const w=createPesceArciere();
  tick(w,5,{x:1,aim:{x:-.05,y:-1}});
  assert(w.state.x>94);
  assert(w.state.aim.x<0);
  tick(w,39,{pressure:1,aim:{x:-.05,y:-1}});
  tick(w,28);
  assert.equal(w.state.leaves[0].mode,"fall");
  tick(w,95);
  assert.equal(w.state.leaves[0].mode,"drift");
  const x=w.state.leaves[0].x;
  tick(w,30);
  assert(w.state.leaves[0].x > x + 3);
});

test("scene and preview render in native integer pixels", () => {
  const calls=[];
  const g={fillRect(...a){calls.push(a);}};
  createPesceArciere().draw(g,1);
  assert.deepEqual(calls[0],[0,0,320,180]);
  calls.length=0;
  drawPesceArcierePreview(g,1.3);
  assert.deepEqual(calls[0],[0,0,320,180]);
  assert(calls.every(a=>a.every(Number.isInteger)));
});
