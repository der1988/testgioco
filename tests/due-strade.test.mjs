import test from "node:test";
import assert from "node:assert/strict";
import { createDueStrade, drawDueStradePreview } from "../public/insect/due-strade.js";

function play(room, seconds, input = {}) {
  for (let i = 0; i < Math.round(120 * seconds); i++) room.step(1 / 120, input);
}
function aimFor(end, target) {
  return target ? {
    x: Math.max(-1, Math.min(1, (target[0] - end.x) / 5)),
    y: Math.max(-1, Math.min(1, (target[1] - end.y) / 5)),
  } : { x: 0, y: 0 };
}
function go(room, targets, seconds = 3) {
  for (let i = 0; i < Math.round(120 * seconds); i++) {
    const [a, b] = room.state.ends.map((e, n) => aimFor(e, targets[n]));
    room.step(1 / 120, { ...a, aim: b });
  }
}
function toggle(room) {
  room.step(1 / 120, {});
  room.step(1 / 120, { action: true });
}
function across() {
  const room = createDueStrade();
  toggle(room);
  go(room, [[110, 62], [110, 123]]);
  go(room, [[196, 62], [196, 123]]);
  return room;
}

test("ends are controlled separately and a joined body has finite anchored reach", () => {
  const room = createDueStrade(), [left, right] = room.state.ends;
  play(room, 1, { x: -1 });
  assert.equal(right.x, 79);
  assert.equal(right.y, 97);
  assert.ok(left.x < 60 && room.state.tension > .9);
  const x = left.x;
  play(room, 0.3, { aim: { x: -1, y: 0 } });
  assert.equal(left.x, x);
  assert.ok(right.x < 77);
});

test("whole body is blocked by both fissures; split ends can take the two distinct paths", () => {
  const joined = createDueStrade();
  go(joined, [[121, 62], [121, 62]]);
  go(joined, [[179, 62], [179, 62]]);
  assert.ok(joined.state.ends.every((e) => e.x < 143));
  go(joined, [[119, 123], [119, 123]]);
  go(joined, [[182, 123], [182, 123]]);
  assert.ok(joined.state.ends.every((e) => e.x < 143));

  const room = across(), [a, b] = room.state.ends;
  assert.ok(a.x > 192 && b.x > 192);
  assert.ok(a.y < 65 && b.y > 119);
  toggle(room);
  assert.equal(room.state.split, true);
  go(room, [[210, 107], [220, 121]]);
  assert.ok(room.state.joinable);
  toggle(room);
  assert.equal(room.state.split, false);
});

test("stone opens only using actually joined leverage; inner chamber is reachable with both ends", () => {
  const room = across();
  go(room, [[208, 138], [230, 120]]);
  play(room, .20, { aim: { x: 0, y: -1 } });
  assert.equal(room.state.lift, 0);
  go(room, [[210, 130], [226, 121]]);
  toggle(room);
  assert.equal(room.state.split, false);
  go(room, [[208, 138], [230, 120]]);
  play(room, 1.6, { aim: { x: 0, y: -1 } });
  assert.equal(room.state.open, true);
  assert.equal(room.state.lift, 38);
  go(room, [[208, 148], [230, 148]]);
  go(room, [[277, 149], [289, 151]]);
  assert.ok(room.state.explored);
});

test("room preview uses native pixel drawing", () => {
  let calls = 0;
  drawDueStradePreview({ fillRect(...p) { assert.ok(p.every(Number.isInteger)); calls++; } }, 1.6);
  assert.ok(calls > 500);
});
