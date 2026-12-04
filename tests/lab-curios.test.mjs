import test from "node:test";
import assert from "node:assert/strict";
import { drawLabCurio, labCurios, labCurioSize } from "../src/lab-curios.ts";

function record() {
  const calls = [];
  const g = {
    fillStyle: "", globalAlpha: 1, imageSmoothingEnabled: true,
    clearRect(...p) { calls.push(["clear",...p]); },
    fillRect(...p) {
      assert.ok(p.every(Number.isInteger));
      const [x,y,w,h]=p;
      assert.ok(x>=0&&y>=0&&w>0&&h>0);
      assert.ok(x+w<=labCurioSize.width&&y+h<=labCurioSize.height);
      assert.match(this.fillStyle,/^#[a-f0-9]{6}$/i);
      calls.push([this.fillStyle,this.globalAlpha,...p]);
    },
    save() {}, restore() {},
  };
  return {calls,g,canvas:{width:300,height:150,getContext:k=>(assert.equal(k,"2d"),g)}};
}

test("all six distinct props are small transparent native sprites and contain authored Italian cues",()=>{
  assert.equal(labCurios.length,6);
  assert.deepEqual(labCurios.slice(0,3).map(c=>c.label),["Waste in Space","Wings of Heroes","Trigono"]);
  assert.match(labCurios[2].lines[0],/non ancora pubblicato/);
  const registry=new Set(), signature=new Set();
  for(const entry of labCurios){
    const {calls,g,canvas}=record();
    drawLabCurio(canvas,entry.id);
    assert.deepEqual([canvas.width,canvas.height],[28,24]);
    assert.deepEqual(calls[0],["clear",0,0,28,24]);
    assert.ok(calls.length>20);
    assert.equal(g.imageSmoothingEnabled,false);
    assert.ok(entry.lines.length>0&&entry.lines.length<=2);
    entry.lines.forEach(line=>assert.ok(line.length>=12&&line.length<92));
    registry.add(entry.id);signature.add(JSON.stringify(calls));
  }
  assert.equal(registry.size,6);
  assert.equal(signature.size,6);
});

test("curio animations have a visible change and handle unknown IDs and nonfinite time",()=>{
  for(const entry of labCurios){
    const idle=record(), move=record(), invalid=record();
    drawLabCurio(idle.canvas,entry.id);
    drawLabCurio(move.canvas,entry.id,.68);
    drawLabCurio(invalid.canvas,entry.id,Infinity);
    assert.notDeepEqual(move.calls,idle.calls,entry.id);
    assert.deepEqual(invalid.calls,idle.calls);
  }
  const bad=record();
  drawLabCurio(bad.canvas,"constructor");
  assert.deepEqual(bad.calls,[["clear",0,0,28,24]]);
});
