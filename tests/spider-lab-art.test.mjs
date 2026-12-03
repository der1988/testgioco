import test from "node:test";
import assert from "node:assert/strict";
import { drawPlatform, drawSpider, renderHunt } from "../public/insect/spider-vs-fly/hunt-render.js";
import { HEIGHT, WIDTH, platforms } from "../public/insect/spider-vs-fly/hunt.js";
import { spiderWorld } from "../public/insect/web.js";

function context() {
  const calls = [], colors = [], transforms = [];
  return {
    calls, colors, transforms,
    save() {}, restore() {}, translate() {}, scale() {},
    transform(...matrix) { transforms.push(matrix); },
    fillRect(...p) { calls.push(p); colors.push(this.fillStyle); },
    fillText() { assert.fail("the Lab hunt must not paint an arcade HUD"); },
  };
}

test("refresh paints integer pixels at the original shelf bounds without changing hunt state", () => {
  const {run: {hunt, spider, aim}} = spiderWorld(42, undefined, {simulation:true});
  const oldHunt = JSON.stringify(hunt), oldSpider = JSON.stringify(spider);
  const g = context();
  renderHunt(g, hunt, spider, aim, {time:3.64,beat:0});
  assert.deepEqual(g.calls[0], [0,0,WIDTH,HEIGHT]);
  for (const {x,y,w,h} of platforms)
    assert(g.calls.some((q) => q[0]===x && q[1]===y && q[2]===w && q[3]===h));
  assert(g.calls.every((q)=>q.every(Number.isInteger)));
  assert.equal(JSON.stringify(hunt), oldHunt);
  assert.equal(JSON.stringify(spider), oldSpider);
});

test("idle eight-leg pose changes by tiny pixel steps and aligns to each support", () => {
  const stands = [
    ["floor", [1,0,0,1], 7],
    ["left", [0,1,-1,0], 6],
    ["right", [0,-1,1,0], 6],
    ["ceiling", [-1,0,0,-1], 7],
  ];
  for (const [support, matrix, feet] of stands) {
    const s = {x: 40.2, y: 29.7, support, facing: 1, grounded: true, vx: 0, vy: 0};
    const a = context(), b = context();
    drawSpider(a, s, 0, {time:0, beat:0});
    drawSpider(b, s, 0.4, {time:0.4, beat:0});
    assert.deepEqual(a.transforms[0], [...matrix,40,30]);
    const front = a.calls.filter((p,i) => a.colors[i] === '#303834');
    assert(front.some(([,y]) => y===feet));
    assert(front.every(([,y]) => y<=feet));
    assert.notDeepEqual(front, b.calls.filter((p,i) => b.colors[i] === '#303834'));
  }
});

test("the cocoon has its own pixels, and grasshopper's shared platform art is unchanged", () => {
  const {run: {hunt, spider, aim}} = spiderWorld(42, undefined, {simulation:true});
  hunt.phase = "caught";
  hunt.clock = 4;
  hunt.cocoon = {p:{x:120,y:81},readyAt:2};
  const g = context();
  renderHunt(g, hunt, spider, aim, {time:4,beat:0});
  assert(g.calls.some(([x,y,w,h],i) =>
    Math.abs(x-119) <= 1 && y===83 && w===3 && h===5 && g.colors[i]==='#dfddc3'));
  const ledge = context();
  drawPlatform(ledge, {x:30,y:20,w:20,h:5}, 0);
  assert.deepEqual(ledge.calls[0], [30,20,20,5]);
  assert.equal(ledge.colors[0], '#243c2d');
});
