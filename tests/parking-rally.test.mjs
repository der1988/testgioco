import test from "node:test";
import assert from "node:assert/strict";
import { createParking } from "../public/circuito/physics.js";
import { createRally, rallyLayout } from "../public/circuito/rally.js";

const drive = (sim, n, input = {}) => {
  for (let i = 0; i < n; i++) sim.step(1 / 60, input);
};

test("a real clockwise grid opens four distinct starts, no driving before green, and has two physical ramps", () => {
  const race = createRally(), s = race.state;
  const { track, roadWidth, start, checkpoints, water, ramps } = rallyLayout;
  assert.ok(track.length > 200 && roadWidth > 35);
  const polygonArea = track.reduce((area, p, k) => {
    const next = track[(k + 1) % track.length];
    return area + p.x * next.y - p.y * next.x;
  }, 0);
  assert.ok(polygonArea > 0, "positive loop winding means clockwise on a y-down canvas");
  assert.deepEqual(checkpoints[0], start);
  assert.ok(checkpoints.length >= 8 && water.length >= 2 && ramps.length === 2);
  assert.equal(new Set(s.vehicles.map(c => c.id)).size, 4);
  const before = [s.car.x, s.car.y];
  drive(race, 70, { throttle: 1 });
  assert.equal(s.raceTime, 0);
  assert.ok(s.countdown > 0);
  assert.deepEqual([s.car.x, s.car.y], before);
  drive(race, 90, { throttle: 1 });
  assert.ok(s.raceTime > 0 && s.car.speed > 20);
  assert.equal(s.lap, 1);
});

test("wrong-way stripe, skipping a checkpoint, and a crossing away from the dirt cannot count a lap", () => {
  const race = createRally(), s = race.state;
  drive(race, 115);
  const line = rallyLayout.start, next = rallyLayout.checkpoints[1], skipped = rallyLayout.checkpoints[2];
  const entry = () => s.standings.find(e => e.id === s.car.id);
  const tryCross = (gate, from, travel, lateral = 0) => {
    const co = Math.cos(gate.angle), si = Math.sin(gate.angle), c = s.car;
    const pos = { x: gate.x + from * co - lateral * si, y: gate.y + from * si + lateral * co };
    Object.assign(entry(), pos);
    Object.assign(c, pos, { angle: gate.angle, vx: travel * co, vy: travel * si, yaw: 0 });
    race.step(1 / 60, {});
  };
  tryCross(line, .6, -70);
  assert.equal(entry().laps, 0);
  tryCross(line, -.6, 70);
  assert.equal(entry().laps, 0);
  tryCross(skipped, -.6, 70);
  assert.equal(entry().checkpoint, 1);
  tryCross(next, -.6, 70, rallyLayout.roadWidth / 2 + 11);
  assert.equal(entry().checkpoint, 1);
  tryCross(next, -.6, 70);
  assert.equal(entry().checkpoint, 2);
});

test("water slows and loosens grip; a ramp lifts and then lands the same persistent chassis", () => {
  const { ramps, water, surfaceAt } = rallyLayout;
  const wet = water[0];
  const d = rallyLayout.start;
  const w = createParking({ ...rallyLayout, spawn: { x: wet.x, y: wet.y, angle: 0 }, obstacles: [] });
  const a = createParking({ ...rallyLayout, spawn: { x: d.x, y: d.y, angle: d.angle }, obstacles: [] });
  drive(w, 16, { throttle: 1 });
  drive(a, 16, { throttle: 1 });
  assert.equal(w.state.car.surface, "water");
  assert.equal(a.state.car.surface, "dirt");
  assert.ok(surfaceAt(wet.x, wet.y).grip < surfaceAt(d.x, d.y).grip * .6);
  assert.ok(w.state.car.speed < a.state.car.speed * .63);

  const ramp = ramps[0], fx = Math.cos(ramp.angle), fy = Math.sin(ramp.angle);
  const launch = createParking({ ...rallyLayout, obstacles: [], spawn: {
    x: ramp.x - fx * 27, y: ramp.y - fy * 27, angle: ramp.angle,
  } });
  const c = launch.state.car;
  Object.assign(c, { vx: fx * 86, vy: fy * 86, speed: 86 });
  let height = 0, flew = false, landed = false;
  for (let i = 0; i < 80; i++) {
    launch.step(1 / 60, { throttle: .3 });
    height = Math.max(height, c.z);
    if (!c.grounded && c.surface === "air") flew = true;
    if (flew && c.grounded && c.z === 0) landed = true;
  }
  assert.ok(flew && landed && height > ramp.height + .3);
  assert.ok(c.speed > 40);
});

test("the player pilot and all three rivals actually complete three laps, rankings sort by real finish", () => {
  const race = createRally(), s = race.state;
  let wetSpray = false, airborne = false;
  for (let i = 0; i < 60 * 89 && !s.standings.every(e => e.finished); i++) {
    race.step(1 / 60, race.guide());
    wetSpray ||= s.spray.some(p => p.kind === "water");
    airborne ||= s.vehicles.some(c => !c.grounded && c.z > 3);
  }
  assert.ok(wetSpray && airborne);
  assert.equal(s.finished, true);
  assert.equal(s.lap, 3);
  assert.equal(s.winner, s.standings[0].id);
  assert.deepEqual(s.standings.map(e => e.rank), [1, 2, 3, 4]);
  assert.ok(s.standings.every(e => e.finished && e.laps === 3 && e.finishTime > 40 && e.finishTime < 83));
  assert.ok(s.standings.every((e, i, entries) => !i || entries[i - 1].finishTime < e.finishTime));
  race.reset();
  assert.equal(s.finished, false);
  assert.equal(s.lap, 1);
  assert.equal(s.raceTime, 0);
  assert.equal(s.spray.length, 0);
  assert.ok(s.standings.every(e => e.checkpoint === 1 && e.laps === 0));
});
