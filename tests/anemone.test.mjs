import assert from "node:assert/strict";
import test from "node:test";
import { createAnemone, drawAnemonePreview } from "../public/insect/anemone.js";
const advance = (g, n, input) => {for(let i=0;i<n;i++)g.step(1/120,input);};
test("anemone analog pressure and two-axis leaning are proportional; water reverses",()=>{
  const g=createAnemone();
  advance(g,100,{pressure:.38,aim:{x:.5,y:-.5}});
  assert(Math.abs(g.state.aperture-.38)<.005);
  assert(g.state.leanX>.49&&g.state.leanY<-.49);
  assert(g.state.flow>0);
  advance(g,1050,{pressure:0});
  assert(g.state.aperture<.001&&g.state.flow<0);
});
test("extended tentacles capture nearby drifters and draw them toward the crown",()=>{
  for(const pressure of [0,1]){
    const g=createAnemone();
    g.state.particles=[];
    advance(g,100,{pressure});
    const p={x:159,y:71,age:0,i:0};
    g.state.particles=[p];
    advance(g,12,{pressure});
    assert.equal(p.age>0,pressure===1);
    if(pressure){
      assert(p.y>72);
      advance(g,100,{pressure});
      assert.notEqual(g.state.particles[0],p,"ingested plankton recirculates");
    }
  }
});
test("anemone draws the habitat on the logical pixel grid",()=>{
  const canvas={fillRect(...values){assert(values.every(Number.isInteger));}};
  createAnemone().draw(canvas,1);
  drawAnemonePreview(canvas,2);
});
