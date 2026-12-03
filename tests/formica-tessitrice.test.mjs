import { test } from "node:test";
import assert from "node:assert/strict";
import { createFormicaTessitrice, drawFormicaTessitricePreview } from "../public/insect/formica-tessitrice.js";

const frames = (world, n, input = {}, onSound) => {
  for (let i = 0; i < n; i++) world.step(1 / 60, input, onSound);
};
const sameHeight = (height) => ({ x: 1, y: height, aim: { x: -1, y: height } });

test("grips pull independently, mismatched heights and one hand cannot stitch", () => {
  const w = createFormicaTessitrice();
  frames(w, 45, { x: 1, y: -1 });
  assert.equal(w.state.left.row, 0);
  assert.ok(w.state.left.pull > 0.9);
  assert.equal(w.state.right.row, 1);
  assert.equal(w.state.right.pull, 0);
  frames(w, 120, { x: 1, y: -1, aim: { x: -1, y: 1 }, fix: true });
  assert.equal(w.state.ready, -1);
  assert.deepEqual(w.state.seams, [false, false, false]);
  assert.equal(w.state.right.row, 2);
});

test("releasing an unsewn grip cancels tension; a sustained hold or fix sews different spots durably", () => {
  const w = createFormicaTessitrice();
  frames(w, 23, sameHeight(0));
  assert.equal(w.state.ready, 1);
  frames(w, 24);
  assert.equal(w.state.ready, -1);
  assert.ok(w.state.left.pull < 0.03);
  assert.deepEqual(w.state.seams, [false, false, false]);

  const sounds = [];
  const sound = (event) => sounds.push(event);
  frames(w, 24, sameHeight(-1), sound);
  assert.equal(w.state.ready, 0);
  frames(w, 1, { ...sameHeight(-1), fix: true }, sound);
  frames(w, 35, {}, sound);
  assert.deepEqual(w.state.seams, [true, false, false]);
  frames(w, 80, sameHeight(1), sound);
  frames(w, 35, {}, sound);
  assert.deepEqual(w.state.seams, [true, false, true]);
  assert.deepEqual(sounds, ["fix", "fix"]);
  assert.equal(w.state.stitchCount, 2);
});

test("stitched attachment changes leaf silhouette and both draws stay pixel aligned", () => {
  const capture = () => ({
    fills: [], fillRect(...p) { assert.ok(p.every(Number.isInteger)); this.fills.push([this.fillStyle, ...p]); }
  });
  const w = createFormicaTessitrice();
  const before = capture(), after = capture(), preview = capture();
  w.draw(before, 1.4);
  frames(w, 90, sameHeight(-1));
  frames(w, 60);
  w.draw(after, 1.4);
  drawFormicaTessitricePreview(preview, 1.4);
  const lipWidth = (context) => context.fills
    .filter(([color, , y]) => color === "#82994f" && y === 48)[0][3];
  assert.ok(lipWidth(after) > lipWidth(before) + 10);
  assert.ok(preview.fills.length > 1300);
});
