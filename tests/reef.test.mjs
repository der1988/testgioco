import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createReefAmbush, drawReefAmbushPreview } from '../public/insect/reef-ambush.js';
import { hiddenInGrass } from '../public/insect/jump.js';
import { birdWorld } from '../public/insect/simulation.js';

test('meadow cover interrupts predator pursuit only at ground level', () => {
  const prey = { x: 50, y: 161, support: 'floor' };
  assert(hiddenInGrass(prey));
  assert(!hiddenInGrass({ ...prey, y: 116 }));
  assert(!hiddenInGrass({ ...prey, support: undefined }));
  const bird = birdWorld();
  Object.assign(bird.state, { x: 80, y: 120, phase: 'chase' });
  bird.step(1 / 120, prey);
  assert.equal(bird.state.phase, 'scan');
});

const tick = (w, n, input = {}, sound) => {
  for (let j = 0; j < n; j++) w.step(1 / 120, input, sound);
};

test('reef strike automatically retreats, rests and re-arms without repeated held attacks', () => {
  const w = createReefAmbush({random: () => 0.9});
  const events = [];
  tick(w, 1, {pressure: 0.23}, (event) => events.push(event));
  assert.equal(w.state.phase, 'stalk', 'partial trigger below its original threshold');
  tick(w, 1, {pressure: 1}, (event) => events.push(event));
  assert.match(w.state.phase, /^(return|rest)$/);
  tick(w, 12, {pressure: 1}, (event) => events.push(event));
  assert.equal(w.state.phase, 'rest');
  tick(w, 200, {pressure: 1}, (event) => events.push(event));
  assert.equal(w.state.phase, 'stalk');
  assert.equal(w.state.catches, 0);
  assert.deepEqual(events, ['bounce']);
  tick(w, 1);
  tick(w, 1, {action: true}, (event) => events.push(event));
  assert.deepEqual(events, ['bounce', 'bounce']);
});

test('reef arm extends only under right-stick input and holds its pose at rest', () => {
  const w = createReefAmbush({random: () => 0.9});
  const pose = () => w.state.body.map((pos) => ({...pos}));
  const start = pose();
  tick(w, 180);
  assert.deepEqual(pose(), start);
  for (let j = 0; j < 180; j++) {
    const before = {...w.state.head};
    tick(w, 1, {aim: {x: 0.7, y: -0.4}});
    const after = w.state.head;
    assert(Math.hypot(after.x - before.x, after.y - before.y) < 2,
      'new joints must not produce a five-pixel tip jump');
  }
  const extended = pose();
  assert(extended.length > start.length);
  assert.notDeepEqual(extended, start);
  tick(w, 240);
  assert.deepEqual(pose(), extended);
});

test('fix anchors existing joints on an input edge; moving the base translates fixed joints', () => {
  const w = createReefAmbush({random: () => 0.9});
  tick(w, 130, {aim: {x: 0.72, y: -0.62}});
  const events = [];
  tick(w, 1, {fix: true}, (e) => events.push(e));
  const n = w.state.fixed;
  const start = w.state.body.slice(0, n + 1).map((pos) => ({...pos}));
  const homeX = w.state.home.x;
  assert.equal(n, w.state.body.length - 2);
  tick(w, 180, {x: 0.7, fix: true, aim: {x: 0.4, y: -0.6}}, (e) => events.push(e));
  assert.deepEqual(events, ['power']);
  assert(w.state.body.length > n + 2);
  assert.equal(w.state.fixed, n);
  assert(w.state.home.x > homeX);
  start.forEach((v, i) => {
    assert(Math.abs(w.state.body[i].x - v.x - (w.state.home.x - homeX)) < 1e-8);
    assert.equal(w.state.body[i].y, v.y);
  });
});

test('nearby prey closes the pincer and is carried to the den', () => {
  const w = createReefAmbush({random: () => 0.9});
  Object.assign(w.state.prey[0], {x: 60, y: 145, crab: false});
  tick(w, 1, {action:true});
  assert.equal(w.state.phase, 'strike');
  for (let i = 0; i < 50 && !w.state.carriesPrey; i++) tick(w,1);
  assert(w.state.carriesPrey);
  assert.equal(w.state.phase, 'return');
  tick(w, 6);
  assert(w.state.jaw < 0.85);
  tick(w, 45);
  assert.equal(w.state.phase, 'rest');
  assert.equal(w.state.catches, 1);
});

test('standalone room and tile preview use native pixel primitives and no arcade text overlay', () => {
  const w = createReefAmbush({random: () => 0.9});
  const pixels = [];
  const g = {
    fillRect(...p) { pixels.push(p); },
    fillText() { assert.fail('sandbox is HUD-free'); },
  };
  w.draw(g, 1.2);
  assert.deepEqual(pixels[0], [0,0,320,180]);
  assert(pixels.length > 200);
  assert(pixels.every((p) => p.every(Number.isInteger)));
  pixels.length = 0;
  drawReefAmbushPreview(g, 1.2);
  assert.deepEqual(pixels[0], [0,0,320,180]);
  assert(pixels.every((p) => p.every(Number.isInteger)));
});
