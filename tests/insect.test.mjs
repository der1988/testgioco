import assert from "node:assert/strict";
import { test } from "node:test";
import { spiderWorld } from "../public/insect/web.js";

import { antColony, advanceAnts } from "../public/insect/ecology.js";

import { hopWorld } from "../public/insect/jump.js";

test("the hopper lands on the preview point for a tap and a full charge", () => {
  function measure(hold) {
    const world = hopWorld();
    const still = { x: 0, y: 0 };
    for (let i = 0; i < hold; i++) {
      world.step(1 / 120, {
        ...still,
        aim: i === hold - 1 ? { x: 0.81, y: -0.39 } : { x: -1, y: -0.5 },
        charging: true,
      });
    }
    assert(world.state.aim.x > 0);
    const target = world.preview().at(-1);
    const expectedCharge = world.state.charge;
    const events = [];
    const step = () =>
      world.step(1 / 120, { ...still, charging: false }, (event) =>
        events.push(event),
      );
    step();
    for (let i = 0; i < 360 && !world.state.support; i++) step();
    assert.equal(world.state.x, target.x);
    assert.equal(world.state.y, target.y);
    assert.deepEqual(events, ["launch", "land"]);
    return { target, expectedCharge };
  }
  const tap = measure(2),
    full = measure(120);
  assert(tap.expectedCharge < 0.05);
  assert.equal(full.expectedCharge, 1);
  assert(full.target.x > tap.target.x + 30);
});

test("the ant colony explores before being recruited to carry food home", () => {
  const ants = antColony();
  const startingPositions = ants.map(({ x, y }) => [x, y]);
  for (let i = 0; i < 120; i++) advanceAnts(ants, [], 1 / 120);
  assert(
    ants.every(
      (ant, i) =>
        Math.hypot(
          ant.x - startingPositions[i][0],
          ant.y - startingPositions[i][1],
        ) > 1,
    ),
  );
  assert(ants.every((ant) => !ant.route));

  const turns = [
    [38, 138],
    [85, 106],
    [181, 93],
    [270, 47],
  ];
  const trail = turns.slice(1).flatMap(([x, y], i) => {
    const [sx, sy] = turns[i];
    const count = Math.ceil(Math.hypot(x - sx, y - sy) / 8);
    return Array.from({ length: count }, (_, j) => ({
      x: sx + ((x - sx) * j) / count,
      y: sy + ((y - sy) * j) / count,
    }));
  });
  let delivered = 0;
  for (let i = 0; i < 3600; i++) delivered += advanceAnts(ants, trail, 1 / 120);
  assert(delivered > 0);
});

const frame = 1 / 120;
const left = { x: -1, y: 0 };

test("the Endless adapter produces identical results at different frame rates", () => {
  const script = [
    { x: -1 },
    { y: -1 },
    { jump: true, x: 1 },
    { x: 1 },
    { action: true, aim: left },
    { y: -1 },
    { y: 1 },
  ];
  const fast = spiderWorld(42);
  const slow = spiderWorld(42);
  for (const input of script) {
    for (let i = 0; i < 24; i++) fast.step(frame, input);
    for (let i = 0; i < 6; i++) slow.step(frame * 4, input);
  }
  assert.deepEqual(fast.run, slow.run);
});

test("press to jump, release to re-arm, and earn another double jump on landing", () => {
  const w = spiderWorld(42);
  w.step(frame, { jump: true });
  assert.equal(w.run.spider.support, undefined);
  for (let i = 0; i < 10; i++) w.step(frame, { jump: true });
  assert.equal(w.run.spider.airJump, true);
  w.step(frame);
  w.step(frame, { jump: true });
  assert.equal(w.run.spider.airJump, false);
  assert(w.run.spider.vy < -150);
  for (let i = 0; i < 160; i++) w.step(frame);
  assert.equal(w.run.spider.support, "floor");
  assert.equal(w.run.spider.airJump, true);
});

test("the silk fixes on contact, not on trigger release; down detaches in midair", () => {
  const ground = spiderWorld(42);
  ground.step(frame, { action: true, aim: left });
  assert.equal(ground.run.spider.rope, undefined);
  assert.equal(ground.run.hunt.strands[0].expiresAt, 10);
  ground.step(frame);
  assert.equal(ground.run.hunt.strands.length, 1);

  const air = spiderWorld(42);
  air.step(frame, { jump: true, aim: left });
  air.step(frame, { action: true });
  const original = air.run.spider.rope;
  assert(original);
  air.step(frame, { y: -1 });
  assert(air.run.spider.rope.length < 38);
  air.step(frame, { action: true, aim: { x: 0, y: 0.9 } });
  assert.notEqual(air.run.spider.rope, original);
  assert(air.run.spider.firstAnchor);
  air.step(frame, { y: 1 });
  assert.equal(air.run.spider.rope, undefined);
  assert.equal(air.run.spider.firstAnchor, undefined);
});

test("a fly caught by a strand scores and the next prey resets the clock", () => {
  const w = spiderWorld(42);
  assert.equal(w.run.hunt.time, 20);
  w.run.hunt.strands.push({
    from: { x: 52, y: 60 },
    to: { x: 52, y: 99 },
    shakeUntil: 0,
    expiresAt: 10,
  });
  for (let i = 0; i < 120 && w.run.hunt.score === 0; i++) w.step(frame);
  assert.equal(w.run.hunt.score, 1);
  assert.equal(w.run.hunt.phase, "caught");
  for (let i = 0; i < 90; i++) w.step(frame);
  assert.equal(w.run.hunt.phase, "hunting");
  assert.equal(w.run.hunt.strands.length, 0);
  assert(w.run.hunt.time > 19 && w.run.hunt.time <= 20);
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
    for (const [index, button] of grid.children.entries()) {
      button.onclick();
      assert.equal(
        elements.get("view").textContent,
        index < 3 ? "Vista laterale" : "Vista dall’alto",
      );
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
