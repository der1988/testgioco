import test from "node:test";
import assert from "node:assert/strict";
import { createArcadeRaceAI } from "../public/circuito/rally-ai.js";

const circuitLength = 1000;
const at = (arc) => ({ x: arc, y: 0, angle: 0, arc });
const nearest = (x, y) => ({ ...at(x), distance: Math.abs(y) });
const delta = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const pilot = createArcadeRaceAI({ nearest, at, delta, roadWidth: 64, circuitLength });
const normal = { speed: 1, line: 1 };
const car = (fields = {}) => ({ id: "blue", x: 200, y: 0, speed: 70, angle: 0,
  width: 12, length: 22, gear: 3, z: 0, ...fields });

test("approaching a slower rival, an arcade pilot peeks out toward the open lane", () => {
  const subject = car();
  const slow = car({ id: "rival", x: 232, speed: 44 });
  const neighbor = car({ id: "side", x: 206, y: -16, speed: 70 });
  const clear = pilot(subject, [], 0, 94, normal);
  const approach = pilot(subject, [subject, slow, neighbor], 0, 94, normal);
  assert.equal(clear.steer, 0);
  assert.ok(approach.steer > .25, "finds a gap to the right of the overlapping car");
});

test("a boxed-in car brakes rather than holding full throttle into the leader", () => {
  const subject = car();
  const slow = car({ id: "rival", x: 222, speed: 30 });
  const surround = [-16, 16].map(y => car({ id: String(y), x: 201, y }));
  const boxed = pilot(subject, [subject, slow, ...surround], 0, 94, normal);
  assert.ok(boxed.brake > .35);
  assert.equal(boxed.throttle, 0);
});

test("height separates racing lines during a jump and a wrong-way car can back up", () => {
  const subject = car();
  const over = car({ id: "jump", x: 220, speed: 30, z: 20 });
  assert.deepEqual(pilot(subject, [over], 0, 94, normal), pilot(subject, [], 0, 94, normal));
  const spin = car({ y: 56, speed: 3, gear: 1, angle: Math.PI / 2 });
  const recovery = pilot(spin, [], 0, 94, normal);
  assert.equal(recovery.throttle, 0);
  assert.ok(recovery.brake >= .7, "requests the physical reverse gear rather than moving the car");
  const backing = pilot({ ...spin, y: 39, speed: 6, gear: -1 }, [], 0, 94, normal);
  assert.ok(backing.brake >= .7, "does not change gears again at the edge threshold");
  const straight = pilot({ ...spin, y: 22, angle: 0, gear: -1 }, [], 0, 94, normal);
  assert.equal(straight.brake, 0);
  assert.ok(straight.throttle > 0, "can go forward again");
});

test("longer anticipation allows a hard-level rival to brake for the next corner", () => {
  const curved = createArcadeRaceAI({
    nearest, delta, roadWidth: 64, circuitLength,
    at: (arc) => ({ ...at(arc), angle: arc > 280 ? .9 : 0 }),
  });
  const subject = car({ x: 198, speed: 88 });
  const normalCommand = curved(subject, [], 0, 114, normal);
  const anticipating = curved(subject, [], 0, 114, { ...normal, anticipation: 12 });
  assert.equal(normalCommand.brake, 0);
  assert.ok(anticipating.brake > .2);
});
