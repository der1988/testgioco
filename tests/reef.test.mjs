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
    game.step(1 / 120, input);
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
