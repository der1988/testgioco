import {
  beetleWorld,
  birdWorld,
  flyWorld,
  stickWorld,
} from "../public/insect/simulation.js";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { spiderWorld } from "../public/insect/web.js";
import { capStrands, tickHunt } from "../public/insect/spider-vs-fly/hunt.js";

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

test("the public Lab boots, draws the original Nature catalog, and handles input and reset", async () => {
  const context = new Proxy(
    {},
    {
      get: (target, key) =>
        target[key] ??
        (["createRadialGradient", "createLinearGradient"].includes(key)
          ? () => ({ addColorStop() {} })
          : () => {}),
    },
  );
  const element = () => ({
    children: [],
    properties: {},
    dataset: {},
    addEventListener() {},
    focus() {},
    append(...children) {
      this.children.push(...children);
    },
    setAttribute(name, value) { this.properties[name] = value; },
    getContext() {
      return context;
    },
  });
  const bodyClasses = new Set();
  const elements = new Map();
  let callback,
    time = 0;
  const previous = {};
  const stubs = {
    location: { search: "?specimen=40" },
    document: {
      getElementById(id) {
        if (!elements.has(id)) elements.set(id, element());
        return elements.get(id);
      },
      body: { ...element(), classList: {
        add: (value) => bodyClasses.add(value),
        remove: (value) => bodyClasses.delete(value),
      }},
      head: element(),
      querySelector: () => null,
      createElement: element,
      querySelectorAll: () => [],
    },
    window: { addEventListener() {} },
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
    assert.equal(grid.children.length, 13);
    assert(!bodyClasses.has("playing"), "archived room link falls back to the catalog");
    tick(10);
    const names = [
      "Ragno", "Cavalletta", "Scarabeo stercorario", "Mosca",
      "Gerride", "Onisco", "Bruco", "Pipistrello",
      "Pesce arciere", "Millepiedi", "Reef Ambush",
      "Pulce", "Zanzara",
    ];
    const rightPad = new Set(["Pipistrello", "Pesce arciere", "Reef Ambush"]);
    const leftPad = new Set(["Pipistrello", "Millepiedi", "Reef Ambush", "Pulce", "Zanzara"]);
    const xOnly = new Set(["Onisco","Reef Ambush"]);
    const analog = new Set(["Pipistrello", "Pesce arciere", "Millepiedi", "Pulce", "Zanzara"]);
    for (const [index, button] of grid.children.entries()) {
      button.onclick();
      const name = names[index];
      assert.equal(elements.get("stage").hidden, false);
      assert.equal(elements.get("screen").properties["aria-label"], name);
      assert.ok(elements.get("controls").textContent.length > 10);
      assert.ok(bodyClasses.has("playing"));
      if (index >= names.indexOf("Gerride")) {
        assert.equal(elements.get("touch-direction").hidden, !rightPad.has(name));
        assert.equal(elements.get("touch-left-specimen").hidden, !leftPad.has(name));
        assert.equal(elements.get("touch-up").hidden, xOnly.has(name));
        assert.equal(elements.get("action").hidden, analog.has(name));
        assert.equal(elements.get("pressure-r").hidden, !analog.has(name));
        assert.equal(elements.get("pressure-l").hidden, true);
        assert.equal(elements.get("jump").hidden, !["Reef Ambush","Pulce"].includes(name));
      }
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
      assert.equal(elements.get("stage").hidden, true);
      assert.ok(!bodyClasses.has("playing"));
    }
  } finally {
    for (const key of Object.keys(stubs)) {
      if (previous[key]) Object.defineProperty(globalThis, key, previous[key]);
      else delete globalThis[key];
    }
  }
});

test("the beetle rolls only on contact and the ball coasts after release", () => {
  const { step, state, ball } = beetleWorld();
  const input = { x: 1, y: 0 };
  for (let i = 0; i < 55; i++) step(frame, input);
  assert(state.pushing && ball.vx > 0);
  assert(Math.hypot(ball.x - state.x, ball.y - state.y) >= ball.radius + 5.99);
  const x = ball.x,
    velocity = ball.vx;
  step(frame, { x: 0, y: 0 });
  assert(!state.pushing && ball.x > x && ball.vx < velocity);
});

test("stick rotation is independent of walking and stops when released", () => {
  const { step, state } = stickWorld();
  const { x, y } = state;
  step(0.03, { x: 0, y: 0, aim: { x: 0, y: 1 } });
  assert(state.angle > 0 && state.x === x && state.y === y);
  step(0.03, { x: 1, y: 0 });
  const stopped = { ...state };
  step(0.03, { x: 0, y: 0 });
  assert.equal(state.x, stopped.x);
  assert.equal(state.y, stopped.y);
  assert.equal(state.angle, stopped.angle);
  assert.equal(state.stride, stopped.stride);
});

test("the fly lifts, toggles without repeating, falls and grooms after landing", () => {
  const { step, state } = flyWorld();
  const sounds = [];
  const tone = (event) => sounds.push(event);
  for (let i = 0; i < 88; i++)
    step(frame, { x: 1, y: 0, aim: { x: 0, y: -1 }, flight: true }, tone);
  assert(state.wings && state.z > 24 && state.x > 80);
  step(frame, { x: 0, y: 0 }, tone);
  step(frame, { x: 0, y: 0, flight: true }, tone);
  for (let i = 0; i < 1000 && !state.grooming; i++)
    step(frame, { x: 0, y: 0 }, tone);
  assert(!state.wings && state.z === 0 && state.grooming);
  assert.deepEqual(sounds, ["launch", "off", "land"]);
});

test("the fly takes off on L2 and R2 progressively retracts its legs independently", () => {
  const { step, state } = flyWorld();
  const idle = { x: 0, y: 0 };
  for (let i = 0; i < 80; i++) step(frame, { ...idle, pressure: .5 });
  assert.equal(state.wings, false);
  assert(state.tuck > .48 && state.tuck <= .5);
  for (let i = 0; i < 25; i++) step(frame, { ...idle, flight: true, pressure: 1 });
  assert(state.wings && state.z > 3 && state.tuck > .95);
  for (let i = 0; i < 70; i++) step(frame, idle);
  assert(state.wings && state.tuck < .01);
});

test("extended fly legs brake descent close to the floor", () => {
  const fall = (pressure) => {
    const { step, state } = flyWorld();
    Object.assign(state, { z: 21, wings: true, tuck: pressure });
    for (let i = 0; i < 28; i++)
      step(frame, { x: 0, y: 0, aim: { y: 1 }, pressure });
    return state.z;
  };
  assert(fall(0) > fall(1) + 1);
});

test("the bird alerts before pursuing, and a ledge can break the pursuit", () => {
  const { step, state } = birdWorld();
  const visible = { x: 260, y: 64 };
  step(frame, visible);
  assert.equal(state.phase, "alert");
  for (let i = 0; i < 85; i++) step(frame, visible);
  assert.equal(state.phase, "chase");
  step(frame, { x: 251, y: 146 });
  assert.equal(state.phase, "scan");
});


test("spider simulation continues without time limits, scores or clearing webs after captures", () => {
  const world = spiderWorld(42, undefined, { simulation: true });
  world.run.hunt.strands.push({ from: { x: 52, y: 60 }, to: { x: 52, y: 99 }, shakeUntil: 0, expiresAt: 100 });
  let captured = false;
  for (let j = 0; j < 120; j++) {
    world.step(frame);
    if (world.run.hunt.phase === 'caught') { captured = true; break; }
  }
  assert(captured);
  assert.equal(world.run.hunt.score, 0);
  for (let j = 0; j < 90; j++) world.step(frame);
  assert(world.run.hunt.strands.length > 0);
  for (let j = 0; j < 7200; j++) world.step(frame);
  assert.notEqual(world.run.hunt.phase, 'over');
  assert.equal(world.run.hunt.score, 0);
  assert.equal(world.run.hunt.time, 20);
});


test("the cocoon holds the next fly until the spider collects it without restarting", () => {
  const events = [];
  const world = spiderWorld(42, (event) => events.push(event), { simulation: true });
  const { hunt, spider } = world.run;
  const silk = { from: { x: 52, y: 60 }, to: { x: 52, y: 99 }, shakeUntil: 0, expiresAt: .5 };
  hunt.strands.push(silk);
  for (let i = 0; i < 120 && hunt.phase === "hunting"; i++) world.step(frame);
  assert.equal(hunt.phase, "caught");
  assert.deepEqual(events, ["catch"]);
  const { p } = hunt.cocoon;
  assert.equal(tickHunt(hunt, p, frame), undefined, "must finish wrapping first");
  for (let i = 0; i < 170; i++) world.step(frame);
  assert.equal(hunt.phase, "caught");
  assert(hunt.strands.includes(silk), "occupied silk cannot expire before collection");
  for (let i = 0; i < 6; i++)
    hunt.strands.push({ from: {x: 90, y: i}, to: {x: 180, y: i}, shakeUntil: 0 });
  capStrands(hunt);
  assert(hunt.strands.includes(silk), "new construction cannot evict occupied silk");
  const oldFly = hunt.fly;
  const oldSpider = { x: spider.x, y: spider.y };
  assert.equal(tickHunt(hunt, p, frame), "collect");
  assert.equal(hunt.phase, "resting");
  assert.equal(hunt.cocoon, undefined);
  for (let i = 0; i < 70; i++) world.step(frame);
  assert.equal(hunt.fly, oldFly, "leaves a pause before introducing another fly");
  for (let i = 0; i < 120; i++) world.step(frame);
  assert.notEqual(hunt.fly, oldFly);
  assert(events.includes("new"));
  assert.deepEqual({ x: spider.x, y: spider.y }, oldSpider);
  assert(hunt.strands.includes(silk));
  assert.equal(hunt.score, 0);
  assert.equal(hunt.time, 20);
});

test("Natura room chrome is only a shared control strip below canvas and optional touch input", () => {
  const page = readFileSync(new URL("../public/insect-lab.html", import.meta.url), "utf8");
  const script = readFileSync(new URL("../public/insect/lab.js", import.meta.url), "utf8");
  const room = page.match(/<section id="stage" hidden>([\s\S]*?)<\/section>/)?.[1];
  assert.ok(room);
  assert.match(page, /href="\.\/play-controls\.css"/);
  assert.equal((room.match(/class="play-controls"/g) ?? []).length, 1);
  assert.ok(room.indexOf('id="screen"') < room.indexOf('id="touch"'));
  assert.ok(room.indexOf('id="touch"') < room.indexOf('class="play-controls"'));
  assert.match(room, /class="play-controls-copy" id="controls"/);
  assert.match(room, /id="back"[^>]+>○ \/ J Indietro/);
  assert.match(room, /id="reset"[^>]+>□ \/ G Riavvia/);
  assert.doesNotMatch(page, /id="(?:sound|spider-hud|bio|mechanic|view)"/);
  assert.doesNotMatch(script, /\.fillText\(|\.strokeText\(|\$\("sound"\)/);
  assert.match(script, /g\.fillText = g\.strokeText = \(\) => \{\}/);
  assert.match(script, /habitatPadGuide\(k, specimens\[index\]\[3\]\)/);
  assert.match(script, /audio\.setPreferences\(value\)/);
  assert.match(script, /postMessage\("moonybaboon:arcade", location\.origin\)/);
  assert.match(script, /classList\.add\("playing"\)/);
  assert.match(script, /classList\.remove\("playing"\)/);
});
