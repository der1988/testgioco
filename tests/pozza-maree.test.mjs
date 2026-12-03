import { test } from "node:test";
import assert from "node:assert/strict";
import { createPozzaMaree, drawPozzaMareePreview } from "../public/insect/pozza-maree.js";

const frames = (world, n, input = {}, sound) => {
  for (let i = 0; i < n; i++) world.step(1 / 60, input, sound);
};
const reachRightSide = w => {
  frames(w, 27, { x: 1 });
  frames(w, 1, { fix: true });
  assert.equal(w.state.shell, "narrow");
  frames(w, 89, { x: 1 });
  assert.ok(w.state.x >= 125 && w.state.x < 140);
  frames(w, 1, { secondary: 1 });
  assert.equal(w.state.carrying, true);
  frames(w, 1, { secondary: 1, fix: true });
  assert.equal(w.state.carrying, false);
  assert.equal(w.state.mounted, true);
  frames(w, 295, { x: 1 });
  assert.ok(w.state.x > 250);
};

test("only the narrow shell fits, unmounted weight cannot beat the current, and return requires unloading", () => {
  const blocked = createPozzaMaree();
  frames(blocked, 130, { x: 1 });
  assert.ok(blocked.state.x < 88);
  assert.equal(blocked.state.shell, "wide");

  const unballasted = createPozzaMaree();
  frames(unballasted, 27, { x: 1 });
  frames(unballasted, 1, { fix: true });
  frames(unballasted, 395, { x: 1 });
  assert.equal(unballasted.state.shell, "narrow");
  assert.ok(unballasted.state.x > 139 && unballasted.state.x < 150);

  const full = createPozzaMaree();
  reachRightSide(full);
  frames(full, 350, { x: -1 });
  assert.ok(full.state.x > 104 && full.state.x < 118);
  frames(full, 1, { fix: true });
  assert.equal(full.state.mounted, false);
  assert.ok(full.state.ballast.x > 104);
  frames(full, 110, { x: -1 });
  assert.ok(full.state.x < 72);
});

test("carrying drops on release; weak and strong taps play on sand and rock", () => {
  const left = createPozzaMaree(), sounds = [];
  const sound = e => sounds.push(e);
  frames(left, 27, { x: 1 });
  frames(left, 4, { pressure: 0.25 }, sound);
  assert.equal(sounds.length, 0);
  frames(left, 1, {}, sound);
  assert.equal(sounds[0].bed, "sand");
  assert.equal(sounds[0].force, 0.25);

  // The rock and sand have separate surfaces in the actual reachable room.
  const right = createPozzaMaree();
  reachRightSide(right);
  frames(right, 4, { pressure: 0.9 }, sound);
  frames(right, 1, {}, sound);
  assert.equal(sounds[1].type, "shell-tap");
  assert.equal(sounds[1].bed, "rock");
  assert.equal(sounds[1].force, 0.9);
  assert.ok(sounds[1].decay > sounds[0].decay);

  const drop = createPozzaMaree();
  frames(drop, 27, { x: 1 });
  frames(drop, 1, { fix: true });
  frames(drop, 89, { x: 1 });
  frames(drop, 1, { secondary: 1 });
  assert.equal(drop.state.carrying, true);
  frames(drop, 1);
  assert.equal(drop.state.carrying, false);
  assert.equal(drop.state.mounted, false);
});

test("both draws use the integer pixel grid", () => {
  let total = 0;
  const g = { fillRect(...p) { assert.ok(p.every(Number.isInteger)); total++; } };
  createPozzaMaree().draw(g, 1.4);
  drawPozzaMareePreview(g, 1.4);
  assert.ok(total > 1300);
});
