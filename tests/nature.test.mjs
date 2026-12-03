import { test } from "node:test";
import assert from "node:assert/strict";
import {
  aquarium,
  beetleArena,
  gnats,
  stickHunter,
} from "../public/insect/nature.js";
import { spiderWorld } from "../public/insect/web.js";
test("held silk lifts, release leaves an anchor, and up climbs", () => {
  const w = spiderWorld(42);
  w.step(1 / 120, { holdWeb: true, aim: { x: 0, y: -1 } });
  const start = w.run.spider.y;
  for (let i = 0; i < 80; i++) w.step(1 / 120, { holdWeb: true });
  assert(w.run.spider.y < start);
  w.step(1 / 120, { holdWeb: false });
  assert(w.run.hunt.strands.length > 0);
  const y = w.run.spider.y;
  for (let i = 0; i < 4; i++) w.step(1 / 120, { holdWeb: false, y: -1 });
  assert(w.run.spider.y < y);
});
test("respawning prey, fish feeding and hidden stick prey", () => {
  const flies = gnats(1),
    fly = flies.motes[0];
  flies.step(0.01, { x: fly.x, y: fly.y }, 0);
  assert.equal(flies.collected, 1);
  flies.step(3, { x: 300, y: 150 }, 3);
  assert.equal(fly.cool, 0);
  const fish = aquarium();
  fish.state.x = fish.food[0].x;
  fish.state.y = fish.food[0].y;
  fish.step(0.01, { x: 0, y: 0, action: false });
  assert.equal(fish.eaten, 1);
  const bird = stickHunter();
  bird.step(0.1, { x: bird.state.x, y: bird.state.y, camouflaged: true });
  assert.equal(bird.state.phase, "scan");
  const arena = beetleArena();
  for (let i = 0; i < 600; i++)
    arena.step(1 / 120, { x: 0, y: 0, action: false });
  assert(arena.enemy.ball.radius > 11);
});

test("Rasbora rotation follows the right stick independently of translation", () => {
  const fish = aquarium();
  fish.step(0.1, { x: 1, y: 0, aim: { x: 0, y: 1 } });
  assert(fish.state.x > 110 && fish.state.angle > 0);
  const angle = fish.state.angle;
  fish.step(0.1, { x: -1, y: 0 });
  assert.equal(fish.state.angle, angle);
});

test("beetles must touch the opposing ball while detached to disrupt it", () => {
  const world = beetleArena();
  world.enemy.ball.radius = 13;
  world.state.x = world.enemy.ball.x - 12;
  world.state.y = world.enemy.ball.y;
  const old = world.enemy.ball.radius;
  world.step(1 / 120, { x: 1, y: 0, action: false });
  assert(world.enemy.ball.radius < old);
  assert(world.enemy.ball.displaced > 0);
});

test("the old flip input cannot alter aim or trajectory while turning left", () => {
  const withOldInput = aquarium(), clean = aquarium();
  for (let i=0;i<100;i++) {
    const input={x:1,y:.3,aim:{x:-1,y:0}};
    withOldInput.step(1/60,{...input,flip:(i%5===0)});
    clean.step(1/60,input);
    assert.deepEqual(withOldInput.state,clean.state);
  }
  assert(Math.cos(clean.state.angle)<-.99);
  assert(clean.state.vx>0 && clean.state.vy>0);
});
