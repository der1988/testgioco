import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

const v = await createServer({ server: { middlewareMode: true }, appType: "custom" });
const { flock, createFlockSimulation, projectFlock, paintFlockBird } = await v.ssrLoadModule("/src/games/flock.ts");
await v.close();
const neutral = { x: 0, y: 0, ry: 0, held: () => false, pressed: () => false };
const toggle = { ...neutral, pressed: (key) => key === "a" };
const frames = (sim, n, input = neutral) => { for (let i = 0; i < n; i++) sim.step(1 / 60, input); };
const spread = ({ birds, leader }) =>
  birds.reduce((value, b) => value + Math.hypot(b.x - leader.x, b.y - leader.y, b.z - leader.z), 0) / birds.length;
const compactness = ({ birds, leader }) =>
  birds.reduce((value, b) => value + Math.hypot((b.x - leader.x) * .38, b.y - leader.y, b.z - leader.z), 0) / birds.length;
const meanZ = (birds) => birds.reduce((value, b) => value + b.z, 0) / birds.length;
const nearest = (birds, at) => Math.min(...birds.map((p, i) => i === at ? Infinity :
  Math.hypot(p.x - birds[at].x, p.y - birds[at].y, p.z - birds[at].z)));

test("one button gradually gathers 336 local-neighbor birds and the same button releases them", () => {
  const sim = createFlockSimulation(22);
  const { state } = sim;
  assert.equal(state.birds.length, 336);
  const initial = spread(state), initialCompactness = compactness(state);
  sim.step(1 / 60, toggle);
  assert.equal(state.follow, true);
  assert.ok(state.birds.every((b) => b.trust > 0 && b.trust < .04));
  assert.ok(Math.abs(spread(state) - initial) < 1);
  frames(sim, 450);
  assert.ok(compactness(state) < initialCompactness * .7, `${compactness(state)} vs ${initialCompactness}`);
  const gathered = compactness(state);
  sim.step(1 / 60, toggle);
  assert.equal(state.follow, false);
  assert.ok(state.birds.every((b) => b.trust > .9));
  frames(sim, 400);
  assert.ok(state.birds.every((b) => b.trust < .01));
  assert.ok(compactness(state) > gathered * 1.6);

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
  assert.ok(pixels.some(p => p.w === 320 && p.h === 1));
  assert.ok(pixels.filter(p => p.w === 1 && p.h === 1 && ["#302940", "#40344d", "#584359"].includes(p.color)).length > 70);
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


test("gathered birds steer from neighbors only; an isolated bird cannot mirror a remote turn", () => {
  const a = createFlockSimulation(22), b = createFlockSimulation(22);
  for (const sim of [a, b]) { sim.step(1 / 60, toggle); frames(sim, 210); }
  const origin = a.state.birds[0];
  const distance = p => Math.hypot(p.x - origin.x, p.y - origin.y, p.z - origin.z);
  const close = a.state.birds.findIndex((p, i) => i > 0 && distance(p) < 14);
  const distant = a.state.birds.findIndex(p => distance(p) > 40);
  assert(close > 0 && distant > 0, "test contains a nearby and a distant bird");
  b.state.birds[0].vx += 38;
  frames(a, 1); frames(b, 1);
  assert(b.state.birds[close].vx > a.state.birds[close].vx, "alignment responds to the faster peer");
  assert.deepEqual(b.state.birds[distant], a.state.birds[distant]);
});

test("gathered flock compresses and unfurls without crowding or locking individual spacing", () => {
  const sim = createFlockSimulation(22);
  sim.step(1 / 60, toggle);
  const framesOfWidth = [], fractionsCramped = [], orderings = [];
  for (let i = 0; i < 7; i++) {
    frames(sim, 120);
    const { birds } = sim.state;
    const mostX = birds.map(b => projectFlock(b, sim.state.camera).x).sort((a, b) => a - b);
    framesOfWidth.push(mostX.at(-16) - mostX[15]);
    fractionsCramped.push(birds.filter((_, j) => nearest(birds, j) < 3).length / birds.length);
    orderings.push([...birds.keys()].sort((a, b) => birds[a].x - birds[b].x).slice(0, 24));
  }
  assert(Math.max(...framesOfWidth) > Math.min(...framesOfWidth) * 1.45, String(framesOfWidth));
  assert(fractionsCramped.slice(1).every(p => p < .055), String(fractionsCramped));
  assert(new Set(orderings.flat()).size > 48, "the edge is not composed of fixed members");
  assert(framesOfWidth.filter(width => width >= 75).length >= 4, String(framesOfWidth));
});

test("scattered birds rejoin a moving player without snaps or unbounded speed", () => {
  const sim = createFlockSimulation(83);
  const flight = { ...neutral, x: .94, y: -.58, ry: .12 };
  frames(sim, 360, flight);
  const scattered = spread(sim.state);
  sim.step(1 / 60, { ...flight, pressed: toggle.pressed });
  for (let i = 0; i < 420; i++) {
    frames(sim, 1, flight);
    assert(sim.state.birds.every(b => Math.hypot(b.vx, b.vy, b.vz) <= 104.001));
  }
  assert(spread(sim.state) < scattered * .56, `${spread(sim.state)} / ${scattered}`);
});


test("depth visibly changes the bird silhouette for player and flock",()=>{
  function size(z){
    const marks=[];
    const d={rect(x,y,w,h){marks.push([Math.round(x),Math.round(y),w,h]);}};
    // Full wings for both views, with the same pose and apparent screen center.
    paintFlockBird(d,{x:0,y:0,z,vx:0,vy:0,vz:0,phase:0,trust:1},Math.PI/13.2,{x:0,y:0},135);
    const left=Math.min(...marks.map(([x])=>x)), right=Math.max(...marks.map(([x,,w])=>x+w));
    return right-left;
  }
  assert(size(3)>=7);
  assert(size(3)>=size(184)*2);
  assert(size(45)>size(184));
});

test("the player settles on the water, slows to a float, and lifts off on up",()=>{
  const sim=createFlockSimulation(22), {leader}=sim.state;
  frames(sim,180,{...neutral,x:.45,y:1,ry:.2});
  assert.equal(leader.floating,true);
  assert.equal(leader.y,120);
  assert.equal(leader.vy,0);
  assert(Math.abs(leader.vx)<8&&leader.rest>.96);
  const x=leader.x;
  frames(sim,360);
  assert(leader.floating&&leader.y===120&&Math.abs(leader.x-x)<2);
  const marks=[];
  paintFlockBird({rect(x,y,w,h,c){marks.push({x,y,w,h,c});}},leader,sim.state.time,sim.state.camera,135);
  assert(marks.every(({y})=>y>135),"the folded silhouette is actually on the water");
  frames(sim,35,{...neutral,y:-1});
  assert(!leader.floating&&leader.y<100&&leader.rest<.05);
});

test("birds that reach the surface fold up and float, and regroup on takeoff",()=>{
  const sim=createFlockSimulation(11);
  sim.step(1/60,toggle);
  frames(sim,440,{...neutral,y:1});
  const landed=sim.state.birds.filter(b=>b.floating);
  assert(landed.length>25);
  assert(landed.every(b=>b.y===120&&b.vy===0));
  assert(landed.some(b=>b.rest>.95));
  frames(sim,180,{...neutral,y:-1});
  assert(landed.filter(b=>b.floating).length<5);
  assert(sim.state.birds.every(b=>b.y<=120));
});

test("the controlled bird is embedded in the gathered flock, including while steering",()=>{
  for(const seed of [11,22,83]){
    const sim=createFlockSimulation(seed), s=sim.state;
    sim.step(1/60,toggle);
    frames(sim,360);
    let framed=0, surrounded=0;
    for(let i=0;i<320;i++){
      const t=i/60;
      frames(sim,1,{...neutral,x:Math.cos(t*.95)*.63,y:Math.sin(t*.8)*.49,ry:Math.sin(t*.91)*.63});
      if(i%20!==0)continue;
      const center=projectFlock(s.leader,s.camera);
      const points=s.birds.map(b=>projectFlock(b,s.camera));
      const sides=["x","y"].map(key=>points.filter(b=>b[key]<center[key]).length);
      if(sides.every(n=>n>16&&n<320))framed++;
      if(points.filter(b=>Math.hypot(b.x-center.x,b.y-center.y)<19).length>14)surrounded++;
    }
    assert(framed>=13,`seed ${seed}, ${framed}/16 inside projected cloud`);
    assert(surrounded>=13,`seed ${seed}, ${surrounded}/16 embedded among neighbors`);
  }
});

test("the player and any other bird at the same depth use identical colors and silhouette",()=>{
  const {leader,birds}=createFlockSimulation(11).state;
  const other={...birds[0],...leader,trust:0};
  const paint=(b)=>{
    const calls=[];
    paintFlockBird({rect:(...a)=>calls.push(a)},b,.33,{x:0,y:0},135);
    return calls;
  };
  assert.deepEqual(paint(leader),paint(other));
  assert(paint(leader).every(rect=>rect[4]==="#302940"));
});
