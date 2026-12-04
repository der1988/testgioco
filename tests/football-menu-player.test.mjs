import test from "node:test";
import assert from "node:assert/strict";
import {keepyUppy,JUGGLE_GRAVITY,JUGGLE_CYCLE} from "../public/football/menu-player.js";

test("the ball meets alternating authentic foot frames and an airborne header",()=>{
  assert.equal(keepyUppy(.001).pose,2);
  const right=keepyUppy(.96);
  assert.deepEqual([Math.round(right.x),Math.round(right.y),right.pose],[64,-54,3]);
  const header = keepyUppy(.96+.81+.83+.80+1.415+.001);
  assert.equal(header.pose,19);
  assert.ok(Math.abs(header.x+3)<1);
  assert.ok(Math.abs(header.y+211)<1);
  assert.ok(keepyUppy(.48).y < -99,"a boot touch must lift the ball above the foot");
  assert.ok(JUGGLE_CYCLE>8.9,"a slower cycle gives the up-and-down motion time to read");
});

test("in flight gravity stays fixed and sideways movement remains inertial",()=>{
  for(const time of [.22,1.31,2.25,3,3.8,5.1,6.1,6.9,7.9,8.5]){
    const a=keepyUppy(time), b=keepyUppy(time+.001);
    assert.ok(Math.abs((b.vy-a.vy)/.001-JUGGLE_GRAVITY)<1e-7);
    assert.equal(a.vx,b.vx);
  }
  const headerTime=.96+.81+.83+.80+1.415;
  const before=keepyUppy(headerTime-.001), after=keepyUppy(headerTime+.001);
  assert.ok(before.vy>0,"header meets the descending ball");
  assert.ok(after.vy<0,"head supplies a new upward impulse");
});

test("juggling traces a closed, continuous sequence that fits the stage",()=>{
  let last = keepyUppy(-.004);
  for(let i=0;i<5000;i++){
    const current=keepyUppy(i*.004);
    assert.ok(current.x+171 >= 40 && current.x+171 <= 280);
    assert.ok(current.y+278 >= 28 && current.y+278 <= 250);
    assert.ok(Math.hypot(current.x-last.x,current.y-last.y)<4);
    assert.ok(current.roll >= 0 && current.roll < 4);
    last=current;
  }
});
