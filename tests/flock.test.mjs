import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

const v = await createServer({ server: { middlewareMode: true }, appType: "custom" });
const { flock, createFlockSimulation, projectFlock } = await v.ssrLoadModule("/src/games/flock.ts");
await v.close();
const neutral = { x: 0, y: 0, ry: 0, held: () => false, pressed: () => false };
const toggle = { ...neutral, pressed: (key) => key === "a" };
const frames = (sim, n, input = neutral) => { for (let i = 0; i < n; i++) sim.step(1 / 60, input); };
const spread = ({ birds, leader }) =>
  birds.reduce((value, b) => value + Math.hypot(b.x - leader.x, b.y - leader.y, b.z - leader.z), 0) / birds.length;
const meanZ = (birds) => birds.reduce((value, b) => value + b.z, 0) / birds.length;
const arc = (birds) => [meanZ(birds), Math.max(...birds.map(b => b.x)) - Math.min(...birds.map(b => b.x))];

test("one button gradually gathers 156 local-neighbor birds and the same button releases them", () => {
  const sim = createFlockSimulation(22);
  const { state } = sim;
  assert.equal(state.birds.length, 156);
  const initial = spread(state);
  sim.step(1 / 60, toggle);
  assert.equal(state.follow, true);
  assert.ok(state.birds.every((b) => b.trust > 0 && b.trust < .04));
  assert.ok(Math.abs(spread(state) - initial) < 1);
  frames(sim, 450);
  assert.ok(spread(state) < initial * .55, `${spread(state)} vs ${initial}`);
  const gathered = spread(state);
  sim.step(1 / 60, toggle);
  assert.equal(state.follow, false);
  assert.ok(state.birds.every((b) => b.trust > .9));
  frames(sim, 400);
  assert.ok(state.birds.every((b) => b.trust < .01));
  assert.ok(spread(state) > gathered * 1.6);
  const turn = arc(state.birds);
  frames(sim, 210);
  const later = arc(state.birds);
  assert.ok(Math.abs(turn[0] - later[0]) > 12 || Math.abs(turn[1] - later[1]) > 14);
});

test("depth is world movement: right stick changes scale, perspective and then the gathered birds", () => {
  const sim = createFlockSimulation(22);
  sim.step(1 / 60, toggle);
  frames(sim, 350);
  const { leader, birds } = sim.state;
  const near = projectFlock(leader), initialZ = meanZ(birds);
  frames(sim, 115, { ...neutral, ry: -1 });
  const far = projectFlock(leader);
  assert.ok(far.scale < near.scale * .7);
  assert.ok(Math.abs(far.x - 160) < Math.abs(near.x - 160) * .7);
  frames(sim, 270);
  assert.ok(meanZ(birds) > initialZ + 50);
  frames(sim, 155, { ...neutral, ry: 1 });
  assert.ok(projectFlock(leader).scale > far.scale * 1.5);
});

test("renders layered native rectangles and stays an untimed sandbox", () => {
  const pixels = [];
  const d = { rect(x, y, w, h, color) { pixels.push({ x, y, w, h, color }); } };
  const game = flock.create({ effect() {}, sound() {} });
  assert.equal(game.sandbox, true);
  assert.equal(game.outcome(), undefined);
  game.draw(d);
  assert.ok(pixels.some(p => p.w === 320 && p.h === 2));
  assert.ok(pixels.filter(p => p.w === 1 && p.h === 1 && ["#283552", "#3d506e", "#596786"].includes(p.color)).length > 156);
  assert.ok(new Set(pixels.map(p => p.color)).size > 75);
  const count = pixels.length;
  flock.preview(d, 1 / 60);
  assert.ok(pixels.length > count);
});

test("the leader crosses the old screen limits while a smooth camera keeps it in view", () => {
  const sim = createFlockSimulation(11);
  const { leader, camera } = sim.state;
  const start = { ...leader };
  frames(sim, 420, { ...neutral, x: 1, y: -1 });
  assert.ok(leader.x > start.x + 420);
  assert.ok(leader.y < start.y - 340);
  const onScreen = projectFlock(leader, camera);
  assert.ok(onScreen.x > 30 && onScreen.x < 290);
  assert.ok(onScreen.y > 20 && onScreen.y < 160);
  const before = camera.x;
  frames(sim, 420, { ...neutral, x: -1, y: 1 });
  assert.ok(camera.x < before - 340);
});

test("birds fly independent, smoothly changing paths when released and vary between runs", () => {
  const a = createFlockSimulation(22), b = createFlockSimulation(22), c = createFlockSimulation(83);
  for (const sim of [a, b, c]) frames(sim, 240);
  assert.deepEqual(a.state.birds, b.state.birds);
  assert.notDeepEqual(a.state.birds, c.state.birds);
  const before = a.state.birds.map(p => ({ ...p }));
  frames(a, 1);
  assert.ok(a.state.birds.every((p, i) => Math.hypot(p.x - before[i].x, p.y - before[i].y, p.z - before[i].z) < 3));
  assert.ok(a.state.birds.filter(p => p.vx > 5).length > 20);
  assert.ok(a.state.birds.filter(p => p.vx < -5).length > 20);
  assert.ok(a.state.birds.filter(p => p.vy > 5).length > 20);
  assert.ok(a.state.birds.filter(p => p.vy < -5).length > 20);
});
