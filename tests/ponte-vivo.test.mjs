import test from "node:test";
import assert from "node:assert/strict";
import {createPonteVivo,drawPonteVivoPreview} from "../public/insect/ponte-vivo.js";

function drive(g,count,input={}){
  for(let i=0;i<count;i++)g.step(1/120,input);
}
function chew(g){
  drive(g,1,{secondary:1});drive(g,1,{});
}

test("strategic tip bites raise the leaf enough to form a driveable bridge",()=>{
  const g=createPonteVivo(),s=g.state;
  drive(g,205,{x:1});
  assert.equal(s.headX,151);
  const x=s.rearX;
  drive(g,130,{x:1,y:-1,pressure:1});
  assert.equal(s.phase,"reach");
  assert.equal(s.rearX,x,"rear feet stay visibly on the same wood point");
  drive(g,1);
  assert.equal(s.phase,"crawl","the untouched heavy tip sits too low to reach the ledge");
  chew(g);chew(g);
  assert(s.damage[7]>.6&&s.damage.slice(0,7).every(n=>n===0));
  drive(g,200);
  assert(s.tipY<123&&s.rigidity>.95);
  drive(g,130,{x:1,y:-1,pressure:1});
  assert(s.headX>=177&&s.headY<106);
  drive(g,1);
  assert.equal(s.phase,"bridged");
  drive(g,130,{x:1});
  assert.equal(s.phase,"right");
  assert(s.rearX>=177&&s.headY===106);
});

test("biting at the root breaks the leaf, then up the exposed trunk returns to its regrowth",()=>{
  const g=createPonteVivo(),s=g.state;
  drive(g,100,{x:-1});
  chew(g);chew(g);chew(g);
  assert(s.damage[1]>.95&&s.broken);
  assert.equal(s.phase,"fall");
  drive(g,165,{x:-1});
  assert.equal(s.phase,"ground");
  assert(s.rearX<=63);
  drive(g,550,{y:-1});
  assert.equal(s.phase,"crawl");
  assert(!s.broken&&s.damage.every(n=>n===0));
});

test("holding bite only nibbles once; both views stay in native pixel art",()=>{
  const g=createPonteVivo();
  drive(g,250,{x:1});
  drive(g,30,{fix:true});
  assert.equal(g.state.damage[7],.35);
  const fake={fillRect(...values){assert(values.every(Number.isInteger));}};
  g.draw(fake,1);
  drawPonteVivoPreview(fake,1.3);
});
