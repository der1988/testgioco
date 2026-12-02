import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'vite';

test('independent oars support forward, reverse, proportional strokes and recovery', async () => {
  const vite = await createServer({ server: { middlewareMode: true, hmr: false } });
  try {
    const { parity } = await vite.ssrLoadModule('/src/oddities/influence.ts');
    const run = (left, right, frames = 30) => {
      const game = parity.create({ sound() {}, effect() {} });
      for (let n = 0; n < frames; n++) game.step(1 / 120, {
        x: 0, y: left, ry: right, held: () => false, pressed: () => false,
      });
      let hull;
      const draw = new Proxy({}, { get: (_, key) => key === 'c' ? draw : (...args) => {
        if (key === 'line' && args[5] === 5) hull = args;
      } });
      game.draw(draw);
      assert(hull);
      return { x: (hull[0] * 8 + hull[2] * 6) / 14,
        angle: Math.atan2(hull[3] - hull[1], hull[2] - hull[0]) };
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
