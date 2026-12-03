import test from "node:test";
import assert from "node:assert/strict";
import {createGranchioDecoratore,drawGranchioDecoratorePreview} from "../public/insect/granchio-decoratore.js";

const tick = (w,n,input={},sound) => {for(let j=0;j<n;j++) w.step(1/60,input,sound);};

test("the decorator moves shells and the back opens an independent carry slot", () => {
  const w=createGranchioDecoratore();
  tick(w,1,{secondary:1});
  assert.equal(w.state.carrying,0);
  tick(w,1,{secondary:1,fix:true});
  assert.deepEqual(w.state.load,[0]);
  assert.equal(w.state.carrying,-1);
  assert(w.state.mass>0);
  tick(w,45,{x:1,secondary:1,fix:true});
  assert.deepEqual(w.state.load,[0],"holding the mount key does not immediately shed the load");
  const shell=w.state.shells[0];
  assert.equal(shell.x,w.state.x);
  tick(w,1);
  tick(w,1,{fix:true});
  assert.deepEqual(w.state.load,[]);
  assert.equal(w.state.mass,0);
  assert(shell.x<w.state.x-10,"the mounted shell returns to the floor behind the crab");
});

test("a shell on the back slows bottom travel and anchors the crab in the current", () => {
  const fresh=createGranchioDecoratore(), loaded=createGranchioDecoratore();
  tick(loaded,1,{secondary:1});tick(loaded,1,{secondary:1,fix:true});tick(loaded,1);
  tick(fresh,3);
  tick(fresh,35,{x:1});tick(loaded,35,{x:1});
  assert(fresh.state.x>loaded.state.x+3);
  Object.assign(fresh.state,{x:282,y:80});
  Object.assign(loaded.state,{x:282,y:80});
  tick(fresh,58);tick(loaded,58);
  assert(fresh.state.water>.9&&loaded.state.water>.9);
  assert(fresh.state.y>loaded.state.y+3);
  assert(fresh.state.current>loaded.state.current*1.5);
});

test("worn objects cannot be targeted by the striking claw; a shed object can be struck", () => {
  const w=createGranchioDecoratore(), taps=[];
  tick(w,1,{secondary:1});tick(w,1,{secondary:1,fix:true});tick(w,1);
  tick(w,6,{pressure:.32},event=>taps.push(event));tick(w,1,{},event=>taps.push(event));
  assert.equal(taps.length,0);
  tick(w,1,{fix:true});
  tick(w,6,{pressure:.82},event=>taps.push(event));tick(w,1,{},event=>taps.push(event));
  assert.equal(taps.length,1);
  assert.equal(taps[0].material,"spirale");
  assert(taps[0].force>.75);
});

test("the room and decorated crab are drawn with native integer pixels",()=>{
  const w=createGranchioDecoratore(), draws=[];
  const g={fillRect(...p){draws.push(p);}};
  tick(w,1,{secondary:1});tick(w,1,{secondary:1,fix:true});
  w.draw(g,1.52);
  assert.deepEqual(draws[0],[0,0,320,180]);
  draws.length=0;
  drawGranchioDecoratorePreview(g,1.15);
  assert.deepEqual(draws[0],[0,0,320,180]);
  assert(draws.every(p=>p.every(Number.isInteger)));
});
