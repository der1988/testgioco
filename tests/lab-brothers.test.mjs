import {test} from "node:test";
import assert from "node:assert/strict";
import {renderLabBrothers,brotherPortraits} from "../src/lab-brothers.ts";
function draw(t,speaker,still=false,attic=false){
  const marks=new Map(), clears=[];
  const ctx={imageSmoothingEnabled:true,clearRect(...r){clears.push(r);},
    fillRect(x,y,w,h){
      assert([x,y,w,h].every(Number.isInteger)&&w>0&&h>0);
      if(attic)assert(x>=365&&x+w<=456&&y>=68&&y+h<=108);
      else assert(x>=153&&x+w<=329&&y>=199&&y+h<=255);
      for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)marks.set(j*480+i,this.fillStyle);
    },
  };
  const canvas={width:0,height:0,getContext:()=>ctx};
  renderLabBrothers(canvas,t,speaker,still,attic);
  assert.deepEqual([canvas.width,canvas.height],[480,270]);
  assert.deepEqual(clears,[[0,0,480,270]]);
  assert.equal(ctx.imageSmoothingEnabled,false);
  return marks;
}
test("native transparent desk layer fits runway with distinct head and topknot silhouettes",()=>{
  assert.deepEqual(brotherPortraits,{simone:{x:194,y:215},marco:{x:285,y:215}});
  const t=draw(0),has=(x,y)=>t.has(y*480+x);
  assert(has(194,215)&&has(285,215)&&has(285,201));
  assert(!has(281,201),"topknot is centered above Marco's trimmed sides");
  assert(!has(294,209),"no trailing ponytail");
  assert(has(213,228)&&has(267,229),"tablet and keyboard");
  assert(!has(151,215)&&!has(353,215)&&!has(240,260),"props and foreground route remain clear");
});
test("speaker responds independently and reduced-motion desk stays still",()=>{
  assert.notDeepEqual(draw(.16,"simone"),draw(.16,"marco"));
  assert.notDeepEqual(draw(0),draw(.62));
  assert.deepEqual(draw(1,"simone",true),draw(8,"marco",true));
});


test("the larger attic portraits stay in their own alcove and above the painted desk",()=>{
  const marks=draw(0,undefined,false,true);
  const has=(x,y)=>marks.has(y*480+x);
  assert(has(383,87)&&has(429,87));
  assert(has(429,72),"Marco keeps his hair tied on top");
  assert([...marks.values()].filter(c=>c==="#ffd8b1"||c==="#f5c99f").length>60);
  assert.notDeepEqual(draw(.16,"simone",false,true),draw(.16,"marco",false,true));
  assert.deepEqual(draw(0,"simone",true,true),draw(8,"marco",true,true));
});
