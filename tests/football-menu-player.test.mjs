import test from "node:test";
import assert from "node:assert/strict";
import {keepyUppy} from "../public/football/menu-player.js";

test("the ball meets alternating authentic foot frames and an airborne header",()=>{
  assert.equal(keepyUppy(.001).pose,2);
  assert.deepEqual([Math.round(keepyUppy(.74).x),Math.round(keepyUppy(.74).y),keepyUppy(.74).pose],[62,-56,3]);
  const header = keepyUppy(.74+.63+.66+.71+.83 + .001);
  assert.equal(header.pose,19);
  assert.ok(Math.abs(header.x+4)<1);
  assert.ok(Math.abs(header.y+214)<1);
  assert.ok(keepyUppy(.37).y < -100,"a boot touch must lift the ball above the foot");
});

test("juggling traces a closed, continuous sequence that fits the stage",()=>{
  let last = keepyUppy(-.004);
  for(let i=0;i<3500;i++){
    const current=keepyUppy(i*.004);
    assert.ok(current.x+171 >= 40 && current.x+171 <= 280);
    assert.ok(current.y+278 >= 35 && current.y+278 <= 250);
    assert.ok(Math.hypot(current.x-last.x,current.y-last.y)<4);
    assert.ok(current.roll >= 0 && current.roll < 4);
    last=current;
  }
});
