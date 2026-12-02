import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hopWorld } from '../public/insect/jump.js';
const frame = 1 / 120;
function launch(pull, hold = 1) {
  const world = hopWorld({ sling: true });
  const events = [];
  for (let j = 0; j < hold; j++) world.step(frame, { x: 0, y: 0, aim: pull });
  const charge = world.state.charge;
  assert.equal(world.state.support, 'floor');
  world.step(0, { x: 0, y: 0 }, e => events.push(e));
  assert.deepEqual(events, ['launch']);
  assert.equal(world.state.support, undefined);
  return { world, charge };
}
test('pull-and-release launches opposite the right stick with displacement-based power', () => {
  const weak = launch({ x: -.2, y: .4 });
  const full = launch({ x: -.45, y: .9 });
  assert(full.world.state.vx > 0 && full.world.state.vy < 0);
  assert(full.charge > weak.charge);
  assert(Math.hypot(full.world.state.vx, full.world.state.vy) > Math.hypot(weak.world.state.vx, weak.world.state.vy));
  assert.equal(launch({ x: -.2, y: .4 }, 120).charge, weak.charge, 'holding does not increase charge');
  assert(launch({ x: .45, y: .9 }).world.state.vx < 0);
});
test('neutral input and airborne stick movement cannot cause additional jumps', () => {
  const world = hopWorld({ sling: true });
  let count = 0;
  for (let j = 0; j < 20; j++) world.step(frame, { x: 0, y: 0, aim: { x: .04, y: .08 } }, () => count++);
  assert.equal(count, 0);
  const flight = launch({ x: -.45, y: .9 }).world;
  flight.step(0, { x: 0, y: 0, aim: { x: 1, y: 0 } });
  flight.step(0, { x: 0, y: 0 }, () => count++);
  assert.equal(count, 0);
});


test('R2 reduces launch velocity to one third only while held at release', () => {
  const launch = (heldAtRelease) => {
    const world = hopWorld({ sling: true });
    world.step(0, { x: 0, y: 0, aim: { x: -.6, y: .8 }, lowJump: true });
    world.step(0, { x: 0, y: 0, lowJump: heldAtRelease });
    return world.state;
  };
  const normal = launch(false), low = launch(true);
  assert(Math.abs(low.vx * 3 - normal.vx) < 1e-9);
  assert(Math.abs(low.vy * 3 - normal.vy) < 1e-9);
  const world = hopWorld({ sling: true });
  world.step(0, { x: 0, y: 0, lowJump: true });
  assert.equal(world.state.lowJump, true);
  world.step(0, { x: 0, y: 0 });
  assert.equal(world.state.lowJump, false);
});
