import test from "node:test";
import assert from "node:assert/strict";
import { createParking } from "../public/circuito/physics.js";

const field = (type = "compact", surfaceAt) =>
  createParking({ width: 1000, height: 800, spawn: { x: 200, y: 300, angle: 0, type }, obstacles: [], surfaceAt });
function drive(world, seconds, input) {
  for (let frame = 0; frame < Math.round(seconds * 120); frame++) world.step(1 / 120, input);
  return world.state.car;
}
function slipDegrees(c) {
  const x = Math.cos(c.angle), y = Math.sin(c.angle);
  return Math.atan2(c.vy * x - c.vx * y, c.vx * x + c.vy * y) * 180 / Math.PI;
}

test("the sport car walks its rear out under power; coasting and the compact give different slides", () => {
  const sport = field("sport"), coast = field("sport"), compact = field();
  for (const w of [sport, coast, compact]) drive(w, 1.05, { throttle: 1 });
  const a = drive(sport, .6, { throttle: 1, steer: .93 });
  const b = drive(coast, .6, { steer: .93 });
  const c = drive(compact, .6, { throttle: 1, steer: .93 });
  assert.ok(slipDegrees(a) < -20 && a.skid > .65, "rear steps outward without needing the handbrake");
  assert.ok(Math.abs(slipDegrees(b)) < 10 && Math.abs(slipDegrees(c)) < 10);
  assert.ok(a.speed > 90, "a powered curve still carries momentum");
});

test("handbrake initiates sideways motion and countersteer catches it without stopping", () => {
  const caught = field(), noCatch = field();
  for (const w of [caught, noCatch]) {
    drive(w, 1.05, { throttle: 1 });
    const slid = drive(w, .34, { throttle: .85, steer: .93, handbrake: 1 });
    assert.ok(slipDegrees(slid) < -12 && slid.skid > .75);
  }
  const a = drive(caught, .74, { throttle: .38, steer: -.75 });
  const b = drive(noCatch, .74, { throttle: .38, steer: .93 });
  assert.ok(Math.abs(slipDegrees(a)) < 14 && a.speed > 48);
  assert.ok(a.speed > b.speed + 14, "countersteer carries more speed out of the slide");
});

test("parking pace stays planted with analog throttle", () => {
  const w = field();
  drive(w, 1.05, { throttle: .14 });
  const c = drive(w, .6, { throttle: .14, steer: .93 });
  assert.ok(c.angle > .2 && c.angle < .6 && c.speed > 8 && c.speed < 25);
  assert.ok(c.skid < .06 && w.state.tracks.length === 0);
});
