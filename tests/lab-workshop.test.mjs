import {test} from "node:test";
import assert from "node:assert/strict";
import {renderWorkshop,workshopStations,workshopMonitor,workshopSign} from "../src/lab-workshop.ts";

const width=480,height=270;
function draw(t,active){
  const marks=new Map(),swatches=new Set();let layer=0;
  renderWorkshop({width,height,getContext:()=>({
    save(){layer++;},restore(){layer--;},
    setTransform(...p){assert.deepEqual(p,[1,0,0,1,0,0]);},
    fillRect(x,y,w,h){
      assert([x,y,w,h].every(Number.isInteger)&&w>0&&h>0);
      assert.match(this.fillStyle,/^#[0-9a-f]{6}$/i);swatches.add(this.fillStyle);
      for(let j=Math.max(0,y);j<Math.min(height,y+h);j++)
        for(let i=Math.max(0,x);i<Math.min(width,x+w);i++)marks.set(j*width+i,this.fillStyle);
    },
  })},t,active);
  assert.equal(layer,0);
  assert.equal(marks.size,width*height);
  return {marks,swatches,at:(x,y)=>marks.get(Math.round(y)*width+Math.round(x))};
}
test("native workshop preserves distinct monitor and all five station hit rectangles",()=>{
  assert.equal(workshopMonitor.x,240);assert.equal(workshopSign.x,240);
  assert(workshopMonitor.width>=190 && workshopMonitor.height>=100,"the CRT must have room for a readable preview and controls");
  const values=Object.values(workshopStations);
  assert.equal(values.length,5);
  for(const [i,p] of values.entries())for(const q of [...values.slice(i+1),workshopMonitor,workshopSign]){
    const overlaps=Math.abs(p.x-q.x)<(p.width+q.width)/2&&Math.abs(p.y-q.y)<(p.height+q.height)/2;
    assert(!overlaps,"interactive benches and CRT frames must not overlap");
  }
  assert(values.every(p=>p.y+p.height/2<210));
  const {at,swatches}=draw(0,"animali");
  assert(swatches.size>100);
  assert.equal(at(241,90),"#202a37");
  assert.equal(at(240,15),"#2c303f");
  assert.equal(at(240,246),"#8c6456");
});
test("only the chosen station status light brightens and machines animate discretely",()=>{
  const terra=draw(0,"animali"),night=draw(0,"atletica");
  const lamp=p=>[p.x-p.width*.44,p.y+p.height*.31];
  assert.equal(terra.at(...lamp(workshopStations.animali)),"#eed697");
  assert.equal(night.at(...lamp(workshopStations.animali)),"#7b716a");
  assert.equal(night.at(...lamp(workshopStations.atletica)),"#eed697");
  assert.deepEqual(draw(.08,"animali").marks,terra.marks);
  assert.notDeepEqual(draw(.62,"animali").marks,terra.marks);
});
