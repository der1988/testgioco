import { strict as assert } from "node:assert";
import test from "node:test";
import { createGeco, drawGecoPreview } from "../public/insect/geco.js";

const tick = (g, n, input) => {
  for (let i = 0; i < n; i++) g.step(1 / 120, input);
};

test("walking moves the body and replants only one foot at a time", () => {
  const g = createGeco(), before = g.state.feet.map(f => ({ ...f }));
  let stepped = false;
  for (let i = 0; i < 80; i++) {
    tick(g, 1, { x: 1 });
    const lifted = g.state.feet.filter(f => f.phase !== undefined);
    assert(lifted.length <= 1);
    stepped ||= lifted.length === 1;
  }
  assert(g.state.x > 96);
  assert(stepped);
  assert(g.state.feet.some((f, i) => f.x !== before[i].x));
});

test("damp glass slips downhill until the grip button is held", () => {
  const g = createGeco();
  Object.assign(g.state, { x: 148, y: 101, grip: 0.33 });
  tick(g, 48, { y: -1 });
  assert(g.state.slipping);
  assert(g.state.vy > 20);
  const oldY = g.state.y;
  tick(g, 60, { y: -1, action: true });
  assert(!g.state.slipping);
  assert.equal(g.state.grip, 1);
  assert(g.state.y - oldY < 2);
  assert(Math.abs(g.state.vy) < 0.01);
  tick(g, 40, { y: -0.44 });
  assert(g.state.y < oldY);
  assert(!g.state.slipping, "a delicate approach remains stable in the mist");
});

test("pane and preview draw only on the integer pixel grid", () => {
  let marks = 0;
  const ctx = { fillRect(x, y, w, h) {
    assert([x, y, w, h].every(Number.isInteger));
    assert(w > 0 && h > 0 && x >= 0 && y >= 0 && x + w <= 320 && y + h <= 180);
    marks++;
  } };
  const g = createGeco();
  tick(g, 55, { x: 1, y: -1 });
  g.draw(ctx, 1);
  assert(marks > 500);
  marks = 0;
  drawGecoPreview(ctx, 2);
  assert(marks > 500);
});
