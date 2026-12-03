import { test } from "node:test";
import assert from "node:assert/strict";
import { createLombrico, drawLombricoPreview } from "../public/insect/lombrico.js";

const tick = (w, n, input) => { for (let i=0; i<n; i++) w.step(1/60,input); };
const span = ({left,right}) => Math.hypot(left.x-right.x,left.y-right.y);

test("each input owns one end and keeps the idle end anchored", () => {
  const w = createLombrico();
  const left = {...w.state.left}, right = {...w.state.right};
  tick(w,20,{x:-1,y:0});
  assert(w.state.left.x < left.x);
  assert.deepEqual(w.state.right,right);
  const stretched = {...w.state.left};
  tick(w,20,{aim:{x:0,y:1}});
  assert(w.state.right.y > right.y);
  assert.deepEqual(w.state.left,stretched);
});

test("ends work together with bounded stretch and no free drift", () => {
  const w = createLombrico();
  tick(w,25,{x:1,aim:{x:1,y:0}});
  assert(w.state.left.x > 150 && w.state.right.x > 182);
  tick(w,90,{x:-1,aim:{x:1,y:0}});
  assert(span(w.state) <= 49.00001);
  tick(w,90,{x:1,aim:{x:-1,y:0}});
  assert(span(w.state) >= 9.9999);
  const left = {...w.state.left}, right = {...w.state.right};
  tick(w,90,{});
  assert.deepEqual(w.state.left,left);
  assert.deepEqual(w.state.right,right);
});

test("long simultaneous slanted motions stay within the playable earth", () => {
  const w = createLombrico();
  for (const [x,y] of [[1,-1],[1,1],[-1,1],[-1,-1]]) {
    tick(w,450,{x,y,aim:{x,y}});
    for (const p of [w.state.left,w.state.right]) {
      assert(p.x>=12 && p.x<=308 && p.y>=12 && p.y<=168);
    }
    assert(span(w.state)>=9.9999 && span(w.state)<=49.00001);
  }
});

test("pixel-art world and preview use integer canvas coordinates", () => {
  let count = 0;
  const ctx = {fillRect(...coords){ count++; assert(coords.every(Number.isInteger)); }};
  createLombrico().draw(ctx,0);
  drawLombricoPreview(ctx,1);
  assert(count>500);
});
