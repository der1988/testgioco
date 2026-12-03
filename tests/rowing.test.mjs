import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'vite';

const frame = 1 / 120;
const input = (left = 0, right = 0) => ({
  x: 0, y: left, ry: right, held: () => false, pressed: () => false,
});

function capture(game) {
  const calls = [];
  game.draw({ rect: (...args) => calls.push(args) });
  const point = calls.find((pixel) => pixel[4] === '#394a3b');
  const head = calls.find((pixel) => pixel[4] === '#d0bd88');
  assert(point && head, 'the canvas shows the body and its forward end');
  return {
    x: point[0], y: point[1],
    angle: Math.atan2(head[1] - point[1], head[0] - point[0]),
    calls,
  };
}

test('the swimming legs preserve independent forward, reverse, proportional strokes and recovery', async () => {
  const vite = await createServer({ server: { middlewareMode: true, hmr: false } });
  try {
    const { parity } = await vite.ssrLoadModule('/src/oddities/influence.ts');
    const run = (left, right, frames = 30) => {
      const game = parity.create({ sound() {}, effect() {} });
      for (let n = 0; n < frames; n++) game.step(frame, input(left, right));
      return capture(game);
    };
    const forward = run(1, 1), reverse = run(-1, -1), weak = run(.4, .4);
    assert(forward.x > 47);
    assert(reverse.x < 47);
    assert(weak.x > 47 && weak.x < forward.x);
    assert(Math.abs(forward.angle) < 1e-8);
    assert(run(1, 0).angle > .1);
    assert(run(0, 1).angle < -.1);
    assert(Math.abs(run(1, -1).x - 47) < .001);
    assert(Math.abs(run(.05, -.05).x - 47) < .001);
    // Holding does not generate repeated strokes: one impulse decays with drag.
    assert(run(1, 1, 120).x - run(1, 1, 90).x < forward.x - 47);
  } finally { await vite.close(); }
});

test('paddling produces finite wakes and the same course scoring and timeout', async () => {
  const vite = await createServer({ server: { middlewareMode: true, hmr: false } });
  try {
    const { parity } = await vite.ssrLoadModule('/src/oddities/influence.ts');
    const sounds = [];
    const marks = [];
    const game = parity.create({ sound(type) { sounds.push(type); }, effect(...args) { marks.push(args); } });
    assert.equal(parity.name, 'PARITY OAR');
    assert.equal(game.score(), 0);
    assert(game.hud().includes('70S'));
    const wakeInks = new Set(['#d2d7ab', '#a5c2a8', '#80a798']);
    const wakes = () => capture(game).calls.filter((p) => wakeInks.has(p[4]));
    assert.equal(wakes().length, 0);
    game.step(frame, input(1, 1));
    assert(wakes().length > 0);
    assert.equal(sounds.length, 2);
    assert(Math.min(...wakes().map((p) => p[1])) < 91);
    assert(Math.max(...wakes().map((p) => p[1])) > 99);
    for (let n = 0; n < 135; n++) game.step(frame, input(1, 1));
    assert.equal(wakes().length, 0);
    assert.equal(sounds.length, 2);
    assert(game.hud().startsWith('RIPPLES 1/5'));
    assert.equal(game.score(), 112);
    assert.equal(marks.length, 1);
    game.step(70, input());
    assert.equal(game.outcome(), 'lose');
    assert.equal(game.score(), 112);
  } finally { await vite.close(); }
});
