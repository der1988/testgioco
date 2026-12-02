import assert from "node:assert/strict";
import { test } from "node:test";
import { spiderWorld } from "../public/insect/web.js";

test("silk anchors to the cage, reels in, and leaves a thread that traps flies", () => {
  const world = spiderWorld();
  const idle = { x: 0, y: 0, action: false, jump: false };
  world.step(1 / 120, { ...idle, action: true }, 0);
  assert(world.tether);
  assert(world.silk < 100);
  const initialLength = world.tether.length;
  for (let i = 1; i < 22; i++)
    world.step(1 / 120, { ...idle, action: true, y: -1 }, i / 120);
  assert(world.tether.length < initialLength);
  world.step(1 / 120, idle, 0.19);
  assert.equal(world.tether, null);
  const [thread] = world.threads;
  assert(thread);
  const [fly] = world.flies;
  fly.x = (thread.a.x + thread.b.x) / 2;
  fly.y = thread.a.y + 8;
  world.step(1 / 120, idle, 0.2);
  assert.equal(fly.caught, thread);
  fly.x = world.spider.x + 3;
  fly.y = world.spider.y;
  world.step(1 / 120, idle, 0.21);
  assert.equal(world.caught, 1);
});

test("the public Lab boots, draws all ten cages, and handles input and reset", async () => {
  const context = new Proxy(
    {},
    {
      get: (target, key) =>
        target[key] ??
        (key === "createRadialGradient"
          ? () => ({ addColorStop() {} })
          : () => {}),
    },
  );
  const element = () => ({
    children: [],
    append(...children) {
      this.children.push(...children);
    },
    setAttribute() {},
    getContext() {
      return context;
    },
  });
  const elements = new Map();
  let callback,
    time = 0;
  const previous = {};
  const stubs = {
    document: {
      getElementById(id) {
        if (!elements.has(id)) elements.set(id, element());
        return elements.get(id);
      },
      createElement: element,
      querySelectorAll: () => [],
    },
    window: {},
    requestAnimationFrame: (frame) => {
      callback = frame;
    },
  };
  for (const [key, value] of Object.entries(stubs)) {
    previous[key] = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
  }
  try {
    await import("../public/insect/lab.js");
    const tick = (frames) => {
      for (let i = 0; i < frames; i++) callback((time += 16));
    };
    const grid = elements.get("grid");
    assert.equal(grid.children.length, 10);
    tick(10);
    for (const button of grid.children) {
      button.onclick();
      assert.equal(elements.get("stage").hidden, false);
      for (const code of ["ArrowRight", "ArrowUp", "KeyX", "KeyZ"])
        window.onkeydown({ code, preventDefault() {} });
      tick(35);
      for (const code of ["ArrowRight", "ArrowUp", "KeyX", "KeyZ"])
        window.onkeyup({ code });
      tick(75);
      elements.get("reset").onclick();
      tick(1);
      elements.get("back").onclick();
      assert.equal(grid.hidden, false);
    }
  } finally {
    for (const key of Object.keys(stubs)) {
      if (previous[key]) Object.defineProperty(globalThis, key, previous[key]);
      else delete globalThis[key];
    }
  }
});
