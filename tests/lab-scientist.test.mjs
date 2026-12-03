import {test,after} from "node:test";
import assert from "node:assert/strict";
import {createServer} from "vite";
const v=await createServer({server:{middlewareMode:true,hmr:false}});
after(()=>v.close());
const {renderLabScientist,scientistLayer}=await v.ssrLoadModule("/src/lab-scientist.ts");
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
test("native transparent sprite traverses the foreground, hops, and returns smoothly",()=>{
  const a=raster(0),j=raster(3.045),edge=raster(9.30),back=raster(13.8);
  assert.deepEqual(a,back);
  assert(bounds(a,fur)[0][0]<160&&bounds(edge,fur)[0][0]>305);
  assert(bounds(j,fur)[1][1]<251,"in the hop both shoes leave the plane");
  assert(bounds(j,c=>c==="#202a2d42")[1][1]>=258,"shadow stays on the floor");
  assert(bounds(a,fur)[1][1]>=257,"at rest one shoe plants at the floor");
  assert.notDeepEqual(raster(2.1),raster(2.19));
});
test("the coat, goggles, and science prop remain identifiable in reduced motion",()=>{
  const still=raster(0,true);
  assert.deepEqual(still,raster(9.8,true));
  assert(pixels(still,c=>c==="#e2d5b3").length>25);
  assert(pixels(still,c=>c==="#b5ddca").length>15);
  assert(pixels(still,c=>c==="#b5b964").length>8);
  assert(pixels(raster(5.1),c=>c==="#b5b964").length>8);
  assert(!pixels(raster(2),c=>c==="#b5b964").length);
});
