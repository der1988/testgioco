import test from "node:test";
import assert from "node:assert/strict";
import {drawMarineGlowHabitat,drawMarineGlowSurface} from "../public/insect/marine-glow-art.js";
import {entries} from "../public/insect/collections/micro.js";

function raster(){
  const marks=new Map(),paint=(x,y,w,h,tint)=>{
    assert([x,y,w,h].every(Number.isInteger));
    assert(w>0&&h>0);
    for(let i=0;i<w;i++)for(let j=0;j<h;j++)marks.set([x+i,y+j].join(","),tint);
  };
  return {marks,paint};
}

test("opened marine plate preserves underwater pixels and adds a continuous shore",()=>{
  const reference=raster(), opened=raster();
  drawMarineGlowHabitat(reference.paint,1.3);
  drawMarineGlowHabitat(opened.paint,1.3,43);
  for(let y=45;y<180;y++)for(let x=0;x<320;x++)
    assert.equal(opened.marks.get([x,y].join(",")),reference.marks.get([x,y].join(",")));
  for(let x=7;x<313;x++)assert.equal(opened.marks.get([x,43].join(",")),"#5a9090");
  assert.notEqual(opened.marks.get("151,28"),reference.marks.get("151,28"));
});

test("the archive's glow uses the same native backdrop",()=>{
  const ref=raster(),actual=raster(),legacy=entries.find(x=>x.id===134).animal.create();
  drawMarineGlowHabitat(ref.paint,2.4);
  legacy.draw({fillRect(x,y,w,h){actual.paint(x,y,w,h,this.fillStyle);}},2.4);
  for(const [x,y] of [[5,5],[6,173],[15,11],[288,55],[309,122],[308,167],[314,175]])
    assert.equal(actual.marks.get([x,y].join(",")),ref.marks.get([x,y].join(",")));
});

test("impact creates ballistic drops above the shore and ripples that spread then fade",()=>{
  const stamp=(age,power,x=135)=>{
    const shape=raster(),flat=raster();
    drawMarineGlowSurface(shape.paint,1,43,[{x,age,power}]);
    drawMarineGlowSurface(flat.paint,1,43);
    return [...shape.marks].filter(([p,c])=>flat.marks.get(p)!==c).map(([p,c])=>[...p.split(",").map(Number),c]);
  };
  const hard=stamp(.12,1),gentle=stamp(.12,.06),later=stamp(.38,1),expired=stamp(.7,1);
  assert(hard.filter(([,y])=>y<43).length>gentle.filter(([,y])=>y<43).length);
  assert(hard.some(([,y])=>y<35));
  assert(hard.some(([,y])=>y>43));
  assert(Math.max(...later.map(([x])=>x))>Math.max(...hard.map(([x])=>x))+10);
  assert.equal(expired.length,0);
  assert(stamp(.17,1,8).every(([x])=>x>=7&&x<313));
});
