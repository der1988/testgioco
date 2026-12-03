import test from "node:test";
import assert from "node:assert/strict";
import { renderLabSet } from "../src/lab-set.ts";
import { labMapPoints } from "../src/lab-map.ts";
import { habitatOf, fieldGames } from "../src/lab-guide.ts";
import { specimenKinds } from "../public/insect/specimens.js";

const W=480,H=270;
function draw(time) {
  const calls=[], clears=[], transforms=[];
  let depth=0;
  const g={
    fillStyle:"",
    save(){depth++;},restore(){depth--;},
    setTransform(...p){transforms.push(p);},
    clearRect(...p){clears.push(p);},
    fillRect(...p){calls.push([this.fillStyle,...p]);},
  };
  renderLabSet({width:W,height:H,getContext:(key)=>(assert.equal(key,"2d"),g)},time);
  assert.deepEqual(clears,[[0,0,W,H]],"the overlay must clear its previous pixels each frame");
  assert.deepEqual(transforms,[[1,0,0,1,0,0]]);
  assert.equal(depth,0,"overlay must restore context state");
  return calls;
}
function coverage(calls) {
  const data = new Uint8Array(W*H);
  for(const [,x,y,w,h] of calls){
    for(let row=Math.max(0,y);row<Math.min(H,y+h);row++){
      const lo=Math.max(0,x), hi=Math.min(W,x+w);
      if(hi>lo) data.fill(1,row*W+lo,row*W+hi);
    }
  }
  return (x,y)=>data[y*W+x]===1;
}

test("the framing overlay retains clear alpha at every game icon and the middle of the map",()=>{
  const keys=[...specimenKinds.map(habitatOf),...Object.values(fieldGames).map(game=>game.habitat)];
  const points=labMapPoints(keys);
  for(const time of [0,.5,1.56,3.8]){
    const opaque=coverage(draw(time));
    for(const {x,y} of points)
      for(let oy=-6;oy<=6;oy++) for(let ox=-6;ox<=6;ox++)
        assert(!opaque(x+ox,y+oy),`blocked map icon at ${x},${y} (frame ${time})`);
    for(const [x,y] of [[102,250],[404,251]])
      for(let oy=-4;oy<=4;oy++) for(let ox=-16;ox<=16;ox++)
        assert(!opaque(x+ox,y+oy),"bottom map captions stay legible above the workbench");
    for(let y=37;y<=45;y++) for(let x=194;x<=244;x++)
      assert(!opaque(x,y),"mountain caption stays clear of the newly lit rafters");
    for(let y=47;y<239;y++) for(let x=33;x<446;x++)
      assert(!opaque(x,y),`intrusion into the clear central playing area: ${x},${y}`);
  }
});

test("hand made scenery spans the edges and anchors the scientist at the lower walkway",()=>{
  const calls=draw(2);
  assert(calls.every(([,x,y,w,h])=>[x,y,w,h].every(Number.isInteger)&&w>0&&h>0));
  assert(new Set(calls.map(([paint])=>paint)).size>=20);
  const opaque=coverage(calls);
  for(const [x,y] of [[48,17],[240,17],[410,17],[12,92],[12,161],[472,101],[472,192],[200,260],[360,260]])
    assert(opaque(x,y),`missing stage structure at ${x},${y}`);
});

test("bubbles and lamps animate as discrete pixel-art changes",()=>{
  assert.deepEqual(draw(2),draw(2.07));
  assert.notDeepEqual(draw(2),draw(2.26));
});

test("foreground silhouettes frame a lit bench instead of covering it",()=>{
  function colorAt(x,y) {
    return draw(2).findLast(([,a,b,w,h])=>x>=a&&x<a+w&&y>=b&&y<b+h)?.[0];
  }
  assert.equal(colorAt(18,254),"#17141f");
  assert.equal(colorAt(478,254),"#282132");
  assert.match(colorAt(232,253),/^#b17f61$/);
});
