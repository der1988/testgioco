import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'vite';
import { hiddenInGrass } from '../public/insect/jump.js';
import { birdWorld } from '../public/insect/simulation.js';

function drawProbe(onBody = () => {}) {
  const values = { canvas: { width: 1920, height: 1080 } };
  let path = [];
  const finite = (...args) => {
    for (const v of args) if (typeof v === "number") assert(Number.isFinite(v));
  };
  const ctx = new Proxy(values, {
    get(state, key) {
      if (key in state) return state[key];
      if (key === "beginPath") return () => { path = []; };
      if (key === "moveTo" || key === "lineTo" || key === "quadraticCurveTo") return (...args) => {
        finite(...args); path.push(args);
      };
      if (key === "stroke") return () => {
        if (state.strokeStyle === "#29473c" && state.lineWidth === 3.5) onBody(path);
      };
      if (key === "createLinearGradient" || key === "createRadialGradient") return (...args) => {
        finite(...args); return { addColorStop: finite };
      };
      return finite;
    },
  });
  return { c: ctx, line: finite };
}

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
    game.draw(drawProbe());
  } finally { await vite.close(); }
});


test('reef arm extends only under right-stick input and holds its pose at rest', async () => {
  const vite = await createServer({ server: { middlewareMode: true, hmr: false } });
  try {
    const { reef } = await vite.ssrLoadModule('/src/games/reef.ts');
    const game = reef.create({ effect() {}, sound() {} });
    const neutral = { x: 0, y: 0, rx: 0, ry: 0, held: () => false, pressed: () => false };
    function pose() {
      let path;
      game.draw(drawProbe((value) => { path = value; }));
      assert(path && path.length > 1, "the current arm pose must be drawn");
      return path;
    }
    const start = pose();
    for (let j = 0; j < 180; j++) game.step(1 / 120, neutral);
    assert.deepEqual(pose(), start);
    for (let j = 0; j < 180; j++) {
      const before = pose().at(-1);
      game.step(1 / 120, { ...neutral, rx: .7, ry: -.4 });
      const after = pose().at(-1);
      assert(Math.hypot(after[0] - before[0], after[1] - before[1]) < 2,
        'new joints must not produce a five-pixel tip jump');
    }
    const extended = pose();
    assert(extended.length > start.length);
    assert.notDeepEqual(extended, start);
    for (let j = 0; j < 240; j++) game.step(1 / 120, neutral);
    assert.deepEqual(pose(), extended);
  } finally { await vite.close(); }
});
