import { test } from "node:test";
import assert from "node:assert/strict";
import { createRagnoPalombaro } from "../public/insect/ragno-palombaro.js";
import { createGranchioDecoratore } from "../public/insect/granchio-decoratore.js";
import { createPlanaria } from "../public/insect/planaria.js";
import { createIdra } from "../public/insect/idra.js";
import { createGamberoMantide } from "../public/insect/gambero-mantide.js";
import { labSound } from "../public/insect/sound.js";

const dt = 1 / 60;
const frames = (world, n, input = {}) => {
  for (let i = 0; i < n; i++) world.step(dt, input);
};

test("the diving bell spider retrieves air, then meters it into the bell or lets it escape", () => {
  const { step, state } = createRagnoPalombaro();
  for (let i = 0; i < 145; i++) step(dt, { y: -1 });
  assert.equal(state.air, 1);
  step(dt);
  assert(state.vy < 0 || state.y === 42);
  Object.assign(state, { x: 218, y: 112, vx: 0, vy: 0 });
  step(dt, { pressure: .3 });
  const slow = state.bell.air;
  step(dt, { pressure: .9 });
  assert(state.bell.air - slow > slow);
  const stored = state.bell.air, carried = state.air;
  state.x = 143;
  step(dt, { pressure: .9 });
  assert(state.air < carried);
  assert.equal(state.bell.air, stored);
});

test("decorator crab can attach, camouflage and drop decorations independently of movement", () => {
  const crab = createGranchioDecoratore(), { state } = crab;
  frames(crab, 8, { action: true });
  assert.deepEqual(state.load, [0]);
  Object.assign(state, { x: 109, y: 55 });
  crab.step(dt);
  assert.equal(state.camouflaged, true);
  crab.step(dt, {action: true});
  assert.deepEqual(state.load, []);
  const [stone, kelp] = [createGranchioDecoratore(),createGranchioDecoratore()];
  Object.assign(stone.state, {x: 251, y: 55, t: 1, load: [1]});
  Object.assign(kelp.state, {x: 251, y: 55, t: 1, load: [0]});
  frames(stone, 28); frames(kelp, 28);
  assert(kelp.state.y > stone.state.y);
});

test("planaria splits on an edge, takes independent routes, and only rejoins nearby", () => {
  const worm = createPlanaria();
  frames(worm, 15, {action:true});
  assert.equal(worm.state.worms.length, 2);
  const [a,b] = worm.state.worms;
  frames(worm, 38, { x:1, aim:{x:-1,y:0} });
  assert(a.x > 90 && b.x < 57);
  worm.step(dt, {action:true});
  assert.equal(worm.state.split, true);
  worm.step(dt);
  Object.assign(a,{x:86,y:91,vx:0,vy:0});
  Object.assign(b,{x:92,y:91,vx:0,vy:0});
  worm.step(dt, {action:true});
  assert.equal(worm.state.worms.length, 1);
});

test("idra transfers alternate ends from the floor to the cave ceiling", () => {
  const hydra = createIdra();
  hydra.step(dt, {action:true});
  assert.equal(hydra.state.anchor, 0);
  for (const [x,y] of [[1,0],[1,0],[1,0],[1,0],[1,-1],[0,-1],[0,-1],[-1,-1],[-1,0]]) {
    frames(hydra, 40, {x,y});
    assert(hydra.state.candidate);
    const previous = hydra.state.anchor;
    hydra.step(dt, {x,y,action:true});
    assert.equal(hydra.state.anchor, 1-previous);
    assert(hydra.state.flip);
    frames(hydra, 22);
  }
  assert.equal(hydra.state.base.y, 24);
  assert.equal(hydra.state.base.ny, 1);
});

test("mantis shrimp trigger pressure and moving the same shell change the sound", () => {
  const shrimp = createGamberoMantide(), taps = [];
  const step = (input) => shrimp.step(dt, input, event => taps.push(event));
  const tap = pressure => { step({ pressure }); step({}); };
  tap(.26);
  assert.equal(taps[0].bed, "sand");
  tap(.83);
  assert(taps[1].force > taps[0].force);
  assert.equal(taps[1].material, taps[0].material);
  step({secondary:1});
  assert.equal(shrimp.state.carrying, 0);
  for (let i = 0; i < 146; i++) step({x:1, y:-.26, secondary:1});
  step({});
  assert.equal(shrimp.state.carrying, -1);
  tap(.83);
  assert.equal(taps[2].material, taps[1].material);
  assert.equal(taps[2].bed, "rock");
  assert(taps[2].decay > taps[1].decay);
  assert(taps[2].frequency > taps[1].frequency);
});

test("lab sound renders the shell's modes and obeys the mute button", () => {
  const oscillators = [];
  const previous = globalThis.AudioContext;
  globalThis.AudioContext = class {
    state = "running"; currentTime = 1;
    createGain() {
      return {gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},disconnect(){}};
    }
    createOscillator() {
      const o = {frequency:{setValueAtTime(v){o.hz=v;}},connect(){},disconnect(){},start(){},stop(t){o.stopAt=t;}};
      oscillators.push(o);
      return o;
    }
  };
  try {
    const sound = labSound();
    sound.enable();
    const event = {type:"shell-tap",frequency:300,force:.6,bed:"rock",ratio:2.7,decay:.29};
    sound.shellTap(event);
    assert.equal(oscillators.length, 3);
    assert.equal(oscillators[1].hz, 810);
    assert.equal(oscillators[0].stopAt, 1.29);
    sound.toggle();
    sound.shellTap(event);
    assert.equal(oscillators.length, 3);
  } finally {
    if (previous === undefined) delete globalThis.AudioContext;
    else globalThis.AudioContext = previous;
  }
});
