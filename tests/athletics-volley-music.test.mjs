import test from "node:test";
import assert from "node:assert/strict";
import { renderVolleyLoop } from "../public/atletica/volley-music.js";

test("Sabbia e sale is a clean loop at common Web Audio sample rates",()=>{
  for(const sampleRate of [44100,48000]){
    const samples=renderVolleyLoop(sampleRate);
    assert.equal(samples.length,Math.round(32*60/112*sampleRate));
    assert(Math.abs(samples[0]-samples.at(-1))<.01);
    let sum=0,peak=0;
    for(const s of samples){sum+=s*s;peak=Math.max(peak,Math.abs(s));}
    assert(Math.sqrt(sum/samples.length)>.07);
    assert(peak<.95);
  }
});
