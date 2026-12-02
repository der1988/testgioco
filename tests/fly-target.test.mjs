import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flyTargeting } from '../public/insect/targeting.js';
import { gnats } from '../public/insect/nature.js';

test('hold selects in slow motion, release locks and a neutral tap clears the lock', () => {
  const targeting = flyTargeting();
  const fly = { x: 80, y: 100, z: 20, wings: true };
  const mote = { x: 100, y: 100, z: 20, cool: 0 };
  assert.equal(targeting.step(.1, true, { x: 1, y: 0 }, fly, [mote]), .22);
  targeting.step(.1, true, { x: 1, y: 0 }, fly, [mote]);
  assert.equal(targeting.step(.01, false, undefined, fly, [mote]), 1);
  assert.equal(targeting.state.target, mote);
  assert(targeting.assist(0, 0, undefined, fly).x > 0);
  assert(targeting.assist(-1, 0, undefined, fly).x < 0, 'manual steering remains stronger');
  targeting.step(.01, true, undefined, fly, [mote]);
  targeting.step(.01, false, undefined, fly, [mote]);
  assert.equal(targeting.state.target, undefined);
  targeting.state.target = mote;
  mote.cool = 2;
  targeting.step(.01, false, undefined, fly, [mote]);
  assert.equal(targeting.state.target, undefined);
});

test('locked gnat evades faster than an unalerted gnat', () => {
  const normal = gnats(1), alarmed = gnats(1);
  const fly = { x: 20, y: 35, z: 6 };
  const start = normal.motes[0].x;
  normal.step(.1, fly, 0, false);
  alarmed.step(.1, fly, 0, false, alarmed.motes[0]);
  assert(alarmed.motes[0].x - start > normal.motes[0].x - start);
});
