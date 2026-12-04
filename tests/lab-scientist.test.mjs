import {test,after} from "node:test";
import assert from "node:assert/strict";
import {createServer} from "vite";
const v=await createServer({server:{middlewareMode:true,hmr:false}});
after(()=>v.close());
const {renderLabScientist,scientistLayer,scientistLoop,scientistPose}=await v.ssrLoadModule("/src/lab-scientist.ts");
function raster(t,still=false){
  const marks=new Map(), clears=[];
  const ctx={
    imageSmoothingEnabled:true,
    clearRect(...a){clears.push(a);marks.clear();},
    fillRect(x,y,w,h){
      assert([x,y,w,h].every(Number.isInteger));
      assert(w>0&&h>0&&x>=0&&y>=0&&x+w<=480&&y+h<=270);
      for(let j=0;j<h;j++)for(let i=0;i<w;i++)marks.set([x+i,y+j],this.fillStyle);
    },
  };
  const canvas={width:0,height:0,getContext:()=>ctx};
  renderLabScientist(canvas,t,still);
  assert.deepEqual([canvas.width,canvas.height],[scientistLayer.width,scientistLayer.height]);
  assert.deepEqual(clears,[[0,0,480,270]]);
  assert(!ctx.imageSmoothingEnabled);
  return new Map([...marks].map(([p,c])=>[p.join(","),c]));
}
const pixels=(image,test)=>[...image].filter(([,c])=>test(c)).map(([p])=>p.split(",").map(Number));
const bounds=(image,f)=>{const a=pixels(image,f);return [0,1].map((k)=>[Math.min(...a.map(p=>p[k])),Math.max(...a.map(p=>p[k]))]);};
const fur=c=>!c.endsWith("42")&&!c.endsWith("70");
test("the baboon spends most of its route at the sides and climbs real fixtures",()=>{
  const poses=Array.from({length:275},(_,i)=>scientistPose(i*scientistLoop/275));
  const timeAtSides=poses.filter(p=>p.x<160||p.x>350).length/poses.length;
  assert.ok(timeAtSides>.78);
  const left=scientistPose(5.5),right=scientistPose(16);
  assert.ok(left.grip && right.grip && left.climb===1 && right.climb===1);
  assert.ok(left.x<120 && right.x>388);
  assert.ok(left.y<145 && right.y<162);
  assert.notDeepEqual(raster(3.55),raster(3.75));
  assert.deepEqual(raster(0),raster(scientistLoop));
  assert(bounds(raster(0),fur)[1][1]>=191,"shoe plants on the left workbench");
  assert(bounds(raster(3.1),fur)[1][1]<177,"both feet leave the bench when jumping to the stool");
  assert.deepEqual(scientistPose(3.5).grip,scientistPose(3.7).grip,"hand keeps its hold during the lift");
});
test("the coat, goggles, and science prop remain identifiable in reduced motion",()=>{
  const still=raster(0,true);
  assert.deepEqual(still,raster(9.8,true));
  assert(pixels(still,c=>c==="#e2d5b3").length>25);
  assert(pixels(still,c=>c==="#b5ddca").length>15);
  assert(pixels(still,c=>c==="#b5b964").length>8);
  assert(pixels(raster(26.0),c=>c==="#b5b964").length>8);
  assert(!pixels(raster(2),c=>c==="#b5b964").length);
});
