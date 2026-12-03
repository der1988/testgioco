import test from "node:test";
import assert from "node:assert/strict";
import { CAR_SIZE, VEHICLE_PROFILES, createParking } from "../public/circuito/physics.js";

const layout = (spawn = { x: 50, y: 130, angle: 0 }, obstacles = []) =>
  ({ width: 576, height: 360, spawn, obstacles });

function drive(game, seconds, controls = {}) {
  const events = [];
  for (let frame = 0; frame < Math.round(seconds * 120); frame++) {
    game.step(1 / 120, controls);
    events.push(...game.state.events);
  }
  return events;
}

test("analog acceleration shifts gears and weights rear; service brake loads nose before reverse", () => {
  const full = createParking(layout()), light = createParking(layout());
  drive(full, 1.15, { throttle: 1 });
  drive(light, 1.15, { throttle: .16 });
  const f = full.state.car, l = light.state.car;
  assert.ok(f.speed > 80 && l.speed > 8 && f.speed > l.speed * 3);
  assert.ok(f.gear >= 3 && l.gear === 1);
  assert.ok(f.rpm > 3000 && f.rpm <= 6500 && f.pitch < -.16);
  drive(full, .31, { brake: 1 });
  assert.ok(f.speed < 40 && f.speed > 10 && f.pitch > .35);
  assert.ok(f.vx > 0 && f.gear > 0);
  drive(full, .83, { brake: 1 });
  assert.equal(f.gear, -1);
  assert.ok(f.vx < -12 && f.rpm > 900);
  drive(full, .9, { throttle: 1 });
  assert.ok(f.gear > 0 && f.vx > 23, "throttle first brakes reverse, then drives forward");
});

test("handbrake frees the rear, increases yaw and leaves correct-length skid marks", () => {
  const grip = createParking(layout()), loose = createParking(layout());
  for (const w of [grip, loose]) drive(w, .8, { throttle: 1 });
  drive(grip, .6, { throttle: .65, steer: 1 });
  drive(loose, .6, { throttle: .65, steer: 1, handbrake: 1 });
  const g = grip.state.car, l = loose.state.car;
  assert.ok(l.angle > g.angle + .4);
  assert.ok(l.speed < g.speed && l.skid > g.skid + .28);
  assert.ok(g.roll < -.15 && l.roll < -.15, "turn toward right loads the left side");
  assert.ok(loose.state.tracks.length > 10);
  assert.ok(loose.state.tracks.every(mark =>
    Number.isFinite(mark.x) && Number.isFinite(mark.y) && mark.age >= 0 && mark.age < mark.life));
  const spinBefore = l.yaw;
  drive(loose, .4, { steer: -1 });
  assert.ok(l.yaw < spinBefore - 1, "released rear grip can recover with countersteer");
});

test("head-on impact absorbs speed, damages the struck end and tumbles released bodywork", () => {
  const object = { x: 155, y: 130, length: 12, width: 80, angle: 0 };
  const w = createParking(layout({ x: 120, y: 130, angle: 0 }, [object]));
  const c = w.state.car;
  c.vx = 153;
  const events = drive(w, .33);
  assert.ok(events.some(e => e.kind === "impact" && e.power > .7 && Math.abs(e.x - 149) < .7));
  assert.ok(events.some(e => e.kind === "detach"));
  assert.equal(c.panels.frontBumper, 0);
  assert.ok(c.panels.hood > 0 && c.panels.hood < .7);
  assert.equal(c.panels.rearBumper, 1);
  assert.equal(c.panels.leftDoor, 1);
  assert.equal(c.panels.rightDoor, 1);
  assert.ok(c.speed < 30 && c.x + CAR_SIZE.length * .5 < object.x - object.length * .5 + .01);
  const piece = w.state.parts.find(p => p.name === "frontBumper");
  assert.ok(piece && piece.age > .1 && Math.abs(piece.angle) > .1);
  assert.ok(piece.x < object.x && piece.x > c.x);
  const after = c.x;
  drive(w, .95, { brake: 1 });
  assert.ok(c.x < after - 7 && c.condition > 0, "missing bumper does not strand chassis");
});

test("a fast side graze throws sparks before a hard hit and only erodes the exposed side", () => {
  const object = { x: 130, y: 130, length: 200, width: 20 };
  const w = createParking(layout({ x: 60, y: 113.99, angle: 0 }, [object]));
  Object.assign(w.state.car, { vx: 70, vy: 9 });
  const events = drive(w, .15);
  assert.ok(events.some(e => e.kind === "scrape" && e.power > .3));
  assert.ok(w.state.sparks.length > 4);
  assert.ok(events.every(e => e.kind !== "impact" && e.kind !== "detach"));
  const c = w.state.car;
  assert.ok(c.panels.rightDoor < 1 && c.panels.rightMirror < 1);
  assert.equal(c.panels.leftMirror, 1);
  assert.equal(c.panels.frontBumper, 1);
  assert.ok(c.speed > 48, "a graze carries forward instead of stopping hard");
  assert.ok(c.scrape > .2);
});

function separation(a, b) {
  function projections(e, ax, ay) {
    const x = Math.cos(e.angle), y = Math.sin(e.angle);
    return Math.abs(x * ax + y * ay) * e.length / 2 +
      Math.abs(-y * ax + x * ay) * e.width / 2;
  }
  const axes = [a.angle, a.angle + Math.PI / 2, b.angle, b.angle + Math.PI / 2];
  return Math.max(...axes.map(theta => {
    const ax = Math.cos(theta), ay = Math.sin(theta);
    return Math.abs((a.x - b.x) * ax + (a.y - b.y) * ay) -
      projections(a, ax, ay) - projections(b, ax, ay);
  }));
}

test("oriented corner contact substeps through a long frame without tunneling, and reset is deterministic", () => {
  const obstacle = { x: 158, y: 116, length: 9, width: 64, angle: .47 };
  const map = layout({ x: 100, y: 120, angle: .28 }, [obstacle]);
  const w = createParking(map), before = JSON.stringify(w.state);
  Object.assign(w.state.car, { vx: 350, vy: 7 });
  w.step(.20, {});
  const c = w.state.car;
  assert.ok(w.state.events.some(e => e.kind === "impact"));
  assert.ok(c.x < obstacle.x && c.speed < 350 && separation(c, obstacle) >= -.02);
  assert.ok(Math.abs(c.yaw) > .1 || Math.abs(c.angle - map.spawn.angle) > .1);
  for (let i = 0; i < 36; i++) {
    w.step(1 / 120, { throttle: .34, steer: -.5 });
    assert.ok(separation(c, obstacle) >= -.035);
    assert.ok([c.x, c.y, c.angle, c.vx, c.vy, c.rpm].every(Number.isFinite));
  }
  w.reset();
  assert.equal(JSON.stringify(w.state), before);
});

test("every body panel can break in its own zone while the bare chassis remains drivable", () => {
  const block = { x: 260, y: 170, length: 28, width: 28, angle: 0 };
  const w = createParking(layout(undefined, [block])), c = w.state.car;
  const strikes = [
    { x: 218, y: 170, vx: 157, vy: 0 }, { x: 302, y: 170, vx: -157, vy: 0 },
    { x: 260, y: 131, vx: 0, vy: 157 }, { x: 260, y: 209, vx: 0, vy: -157 },
  ];
  for (const strike of strikes) {
    for (let hit = 0; hit < 3; hit++) {
      Object.assign(c, strike, { angle: 0, yaw: 0 });
      drive(w, .34);
    }
  }
  assert.ok(Object.values(c.panels).every(health => health === 0));
  assert.equal(new Set(w.state.parts.map(p => p.name)).size, 8);
  assert.ok(c.condition < .4 && c.condition > 0);
  Object.assign(c, { x: 70, y: 95, vx: 0, vy: 0, angle: 0, yaw: 0 });
  drive(w, 1, { throttle: .7 });
  assert.ok(c.x > 87 && c.speed > 32);
});

const parked = (id, x, y, type, color = "#c48b68") => ({ id, kind: "car", x, y, angle: 0, type, color });

function stopAndExit(w) {
  for (let i = 0; i < 180; i++) {
    if (w.exitVehicle()) return;
    w.step(1 / 120, { brake: 1 });
  }
  assert.fail("stopped vehicle should allow exit");
}

test("fleet switching only happens while stopped/on foot, and damage/debris persist between cars", () => {
  const p = parked("sport", 160, 130, "sport", "#bc625b");
  const w = createParking(layout({ x: 120, y: 130, angle: 0, color: "#77a7af" }, [p]));
  const { state } = w, spawn = state.car, sport = state.vehicles[1];
  assert.deepEqual(state.vehicles.map(c => [c.id, c.type]), [["spawn", "compact"], ["sport", "sport"]]);
  assert.equal(w.enterVehicle("sport"), false, "cannot switch directly while in another car");
  assert.deepEqual([sport.width, sport.length], [VEHICLE_PROFILES.sport.width, VEHICLE_PROFILES.sport.length]);
  spawn.vx = 153;
  assert.equal(w.exitVehicle(), false, "actual velocity is checked before any update");
  const events = drive(w, .34);
  assert.ok(events.some(e => e.kind === "impact"));
  assert.equal(spawn.panels.frontBumper, 0);
  assert.ok(sport.panels.rearBumper < .75, "impact also damages the parked car where it was struck");
  assert.equal(sport.panels.frontBumper, 1);
  const piece = state.parts.find(part => part.vehicleId === spawn.id);
  assert.ok(piece && piece.color === spawn.color);
  const previousAge = piece.age;
  stopAndExit(w);
  const oldX = spawn.x, oldY = spawn.y;
  assert.equal(state.inCar, false);
  assert.strictEqual(state.car, spawn);
  assert.equal(w.enterVehicle("unavailable"), false);
  drive(w, .2, { steer: 1, throttle: 1, brake: 1 });
  assert.equal(spawn.speed, 0);
  assert.deepEqual([spawn.x, spawn.y], [oldX, oldY]);
  assert.ok(piece.age > previousAge, "the world and debris still tick on foot");
  assert.ok(w.solids.includes(spawn) && w.solids.includes(sport));
  assert.equal(w.enterVehicle("sport"), true);
  assert.equal(state.inCar, true);
  assert.strictEqual(state.car, sport);
  drive(w, .72, { throttle: 1 });
  assert.ok(sport.x > 184);
  stopAndExit(w);
  const parkHere = sport.x;
  assert.equal(w.enterVehicle("spawn"), true);
  assert.equal(spawn.panels.frontBumper, 0);
  assert.ok(state.parts.includes(piece));
  assert.ok(sport.panels.rearBumper < .75);
  assert.equal(sport.x, parkHere);
  w.reset();
  assert.equal(w.state.inCar, true);
  assert.equal(w.state.car.id, "spawn");
  assert.equal(w.state.vehicles[1].x, 160);
  assert.ok(w.state.vehicles.every(v => Object.values(v.panels).every(h => h === 1)));
  assert.equal(w.state.parts.length, 0);
});

test("a relocated vehicle has a live OBB and its former parking space is no ghost collider", () => {
  const w = createParking(layout({ x: 75, y: 105, angle: 0 }, [parked("relocate", 142, 105, "sedan")]));
  const old = w.state.car;
  assert.ok(w.exitVehicle() && w.enterVehicle("relocate"));
  drive(w, 1.06, { throttle: 1 });
  stopAndExit(w);
  const moved = w.state.vehicles[1];
  assert.ok(moved.x > 209);
  assert.strictEqual(w.solids.find(item => item.id === "relocate"), moved);
  assert.ok(w.enterVehicle("spawn"));
  const events = drive(w, 2.45, { throttle: 1 });
  const firstHit = events.find(e => e.kind === "impact");
  assert.ok(firstHit, "the new parking location still collides");
  assert.ok(old.x > 160, "the original location was physically empty");
  assert.ok(Math.abs(firstHit.x - (moved.x - moved.length * .5)) < 1);
});

test("type tuning changes acceleration, cornering and body toughness without changing controls", () => {
  const games = Object.fromEntries(Object.keys(VEHICLE_PROFILES).map(type =>
    [type, createParking(layout({ x: 50, y: 130, angle: 0, type }))]));
  for (const w of Object.values(games)) drive(w, .8, { throttle: 1 });
  const car = Object.fromEntries(Object.entries(games).map(([type, w]) => [type, w.state.car]));
  assert.ok(car.sport.speed > car.compact.speed && car.compact.speed > car.sedan.speed);
  assert.ok(car.sedan.speed > car.suv.speed && car.suv.speed > car.van.speed);
  assert.ok(car.sport.speed > car.van.speed + 33);
  for (const w of Object.values(games)) drive(w, .34, { throttle: .6, steer: .74 });
  assert.ok(car.sport.yaw > car.van.yaw + .6 && car.compact.yaw > car.suv.yaw);
  const barrier = { x: 155, y: 130, length: 12, width: 80 };
  const crash = type => {
    const w = createParking(layout({ x: 121, y: 130, angle: 0, type }, [barrier]));
    w.state.car.vx = 140;
    drive(w, .35);
    return w.state.car;
  };
  const fast = crash("sport"), tank = crash("suv");
  assert.equal(fast.panels.frontBumper, 0);
  assert.ok(tank.panels.frontBumper > .14, "heavy body keeps its bumper in the same crash");
  assert.ok(tank.panels.hood > fast.panels.hood + .43 && tank.condition > fast.condition);
});
