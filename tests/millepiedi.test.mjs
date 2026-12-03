import test from "node:test";
import assert from "node:assert/strict";
import {createMillepiedi,drawMillepiediPreview} from "../public/insect/millepiedi.js";

test("Millipede must slow its stride wave to bridge a break in the bark",()=>{
  const w=createMillepiedi();
  for(let i=0;i<100;i++) w.step(.016,{x:1});
  assert(w.state.pin>.8 && w.state.x<55);
  const old=w.state.x;
  for(let i=0;i<160;i++) w.step(.016,{x:1,action:true});
  assert(w.state.x>old+34 && w.state.pin<.1);
});

test("Millipede preview uses integer coordinates",()=>{
  let n=0;
  const g={fillRect(...a){n++;assert(a.every(Number.isInteger));}};
  drawMillepiediPreview(g,1.3);
  assert(n>200);
});
