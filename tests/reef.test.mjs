import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'vite';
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

test('reef strike automatically retreats, rests and re-arms without repeated held attacks', async () => {
  const vite = await createServer({ server: { middlewareMode: true, hmr: false } });
  try {
    const { reef } = await vite.ssrLoadModule('/src/games/reef.ts');
    const random = Math.random;
    let game;
    try {
      Math.random = () => .9;
      game = reef.create({ effect() {}, sound() {} });
    } finally { Math.random = random; }
    const input = { x: 0, y: 0, rightTrigger: 1, held: () => false, pressed: () => false };
    game.step(1 / 120, input);
    assert.match(game.hud(), /^(RETURN|REST)/);
    for (let j = 0; j < 12; j++) game.step(1 / 120, input);
    assert.match(game.hud(), /^REST/);
    for (let j = 0; j < 200; j++) game.step(1 / 120, input);
    assert.match(game.hud(), /^STALK/);
    assert.equal(game.outcome(), undefined);
    const draw = new Proxy({}, { get: () => (...args) => {
      for (const value of args) if (typeof value === 'number') assert(Number.isFinite(value));
    } });
    game.draw(draw);
  } finally { await vite.close(); }
});


test('reef arm extends only under right-stick input and holds its pose at rest', async () => {
  const vite = await createServer({ server: { middlewareMode: true, hmr: false } });
  try {
    const { reef } = await vite.ssrLoadModule('/src/games/reef.ts');
    const game = reef.create({ effect() {}, sound() {} });
    const neutral = { x: 0, y: 0, rx: 0, ry: 0, held: () => false, pressed: () => false };
    function pose() {
      const segments = [];
      const d = new Proxy({}, { get: (_, key) => (...args) => {
        if (key === 'line' && args[5] === 1.2) segments.push(args);
      } });
      game.draw(d);
      return segments;
    }
    const start = pose();
    for (let j = 0; j < 180; j++) game.step(1 / 120, neutral);
    assert.deepEqual(pose(), start);
    for (let j = 0; j < 180; j++) {
      const before = pose().at(-1);
      game.step(1 / 120, { ...neutral, rx: .7, ry: -.4 });
      const after = pose().at(-1);
      assert(Math.hypot(after[2] - before[2], after[3] - before[3]) < 2,
        'new joints must not produce a five-pixel tip jump');
    }
    const extended = pose();
    assert(extended.length > start.length);
    assert.notDeepEqual(extended, start);
    for (let j = 0; j < 240; j++) game.step(1 / 120, neutral);
    assert.deepEqual(pose(), extended);
  } finally { await vite.close(); }
});
