import assert from "node:assert/strict";
import { test } from "node:test";
import { createServer } from "vite";

const effects = { effect() {}, sound() {} };
const drawing = new Proxy(
  {},
  { get: (_, key) => (key === "c" ? drawing : () => {}) },
);
const precisionRuns = new Set(["KNIFE", "CHAIN", "YOYO", "PENDULUM", "ECHO"]);

function play(cart, attempt, neutral = false) {
  const random = Math.random;
  let seed = 342 + attempt;
  Math.random = () =>
    ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
  try {
    const game = cart.create(effects);
    for (let frame = 0; frame < 14400 && !game.outcome(); frame++) {
      const time = frame / 120;
      const precision = precisionRuns.has(cart.name);
      let x = Math.sin(
        time * (precision ? 0.23 + attempt * 0.087 : 1.4 + attempt * 0.46) +
          (precision ? attempt : 0),
      );
      let y = precision
        ? Math.sin(time * (0.67 + attempt * 0.053) + attempt)
        : Math.cos(time * (1.1 + attempt * 0.29)) * 0.85;
      if (cart.name === "INFLATE") {
        x = 0;
        y = 0.64;
      }
      if (cart.name === "DRILL" && attempt < 2) x = 0;
      const held = (key) =>
        precision
          ? (key === "a" && frame % (130 + attempt * 7) < 30 + attempt * 4) ||
            (key === "down" && frame % (174 + attempt * 18) < 81 + attempt * 2)
          : (key === "a" &&
              (cart.name === "INFLATE" ||
                cart.name === "GRAVITY" ||
                frame % 224 < 174)) ||
            (key === "down" && frame % 420 > 260);
      const pressed = (key) =>
        precision
          ? (key === "a" &&
              (attempt === 0
                ? frame === 0
                : frame % (78 + attempt * 22) === 0)) ||
            (key === "s" && attempt > 0 && frame % (423 + attempt * 23) === 0)
          : (key === "a" && frame % (42 + attempt * 13) === 0) ||
            (key === "s" && frame % 631 === 130) ||
            (key === "up" && frame % 260 === 0) ||
            (key === "down" && frame % 320 === 15);
      if (precision && attempt === 0) x = y = 0;
      game.step(
        1 / 120,
        neutral
          ? { x: 0, y: 0, held: () => false, pressed: () => false }
          : { x, y, held, pressed },
      );
      if (frame % 480 === 0) {
        game.draw(drawing);
        assert(Number.isFinite(game.score()), cart.name);
        assert(game.hud().length > 0, cart.name);
        assert(
          (game.level?.() ?? 1) >= 1 && (game.level?.() ?? 1) <= 10,
          cart.name,
        );
      }
    }
    return game.outcome();
  } finally {
    Math.random = random;
  }
}

test("all 20 cartridges launch, render and have a reachable victory", async (t) => {
  const vite = await createServer({
    server: { middlewareMode: true, hmr: false },
  });
  try {
    const { carts } = await vite.ssrLoadModule("/src/games/index.ts");
    assert.equal(carts.length, 20);
    assert.equal(new Set(carts.map((cart) => cart.name)).size, 20);
    for (const cart of carts) {
      await t.test(cart.name, () => {
        cart.preview(drawing, 0.7);
        for (let attempt = 0; attempt < 12; attempt++) {
          if (play(cart, attempt) === "win") return;
        }
        assert.fail("Scripted inputs did not reach victory");
      });
    }
    await t.test("missed paddle and inactive drill lose", () => {
      for (const title of ["MULTIPLY", "DRILL"])
        assert.equal(
          play(
            carts.find((c) => c.name === title),
            0,
            true,
          ),
          "lose",
        );
    });
  } finally {
    await vite.close();
  }
});
