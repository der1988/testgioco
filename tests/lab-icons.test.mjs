import test,{after} from "node:test";
import assert from "node:assert/strict";
import {createServer} from "vite";
import {specimenKinds} from "../public/insect/specimens.js";

const server=await createServer({server:{middlewareMode:true,hmr:false}});
after(()=>server.close());
const {drawLabIcon}=await server.ssrLoadModule("/src/lab-icons.ts");

function fixture(){
  const raster=Array(24*24).fill(undefined);
  const ctx={imageSmoothingEnabled:true,fillStyle:null,
    fillRect(x,y,w,h){
      assert([x,y,w,h].every(Number.isInteger));
      assert(x>=0&&y>=0&&w>0&&h>0&&x+w<=24&&y+h<=24);
      assert.match(this.fillStyle,/^#[0-9a-f]{6}$/i);
      for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)raster[j*24+i]=this.fillStyle;
    },
  };
  return {raster,ctx,canvas:{width:96,height:96,getContext:kind=>kind==="2d"?ctx:null}};
}
const basic=["GRAVITY","PARITY OAR","SHEEPDOG","BLACKBIRD","FLOCK","MARIONETTE","JUGGLER","BIKE BALANCE","OFFICE SKATER","POTTER"];
test("the 25 active catalogue keys each have a native 24 px unique atlas sprite",()=>{
  const keys=[...specimenKinds,...basic];
  assert.equal(keys.length,25);
  const missing=fixture();drawLabIcon(missing.canvas,"not a real cart");
  const rendered=new Set();
  for(const key of keys){
    const {canvas,ctx,raster}=fixture();
    drawLabIcon(canvas,key);
    assert.deepEqual([canvas.width,canvas.height,ctx.imageSmoothingEnabled],[24,24,false]);
    assert.notDeepEqual(raster,missing.raster,String(key));
    assert(!raster.includes(undefined));
    assert(new Set(raster).size>=5,String(key));
    rendered.add(raster.join(""));
  }
  assert.equal(rendered.size,keys.length);
});

test("reusing a preview canvas clears the old icon; string and number routes match",()=>{
  const a=fixture(),b=fixture();
  drawLabIcon(a.canvas,"gravity");
  drawLabIcon(a.canvas,"12");
  drawLabIcon(b.canvas,12);
  assert.deepEqual(a.raster,b.raster);
});
