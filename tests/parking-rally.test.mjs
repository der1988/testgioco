import test from "node:test";
import assert from "node:assert/strict";
import { rallyProjection } from "../public/circuito/render.js";
import { createParking } from "../public/circuito/physics.js";
import { createRally, rallyDifficulties, rallyLayout } from "../public/circuito/rally.js";

const drive = (sim, n, input = {}) => {
  for (let i = 0; i < n; i++) sim.step(1 / 60, input);
};

test("a real clockwise grid opens four distinct starts, no driving before green, and has four physical ramps", () => {
  const race = createRally(), s = race.state;
  const { track, roadWidth, start, checkpoints, water, ramps } = rallyLayout;
  assert.ok(track.length > 200 && roadWidth > 35);
  const polygonArea = track.reduce((area, p, k) => {
    const next = track[(k + 1) % track.length];
    return area + p.x * next.y - p.y * next.x;
  }, 0);
  assert.ok(polygonArea > 0, "positive loop winding means clockwise on a y-down canvas");
  assert.deepEqual(checkpoints[0], start);
  assert.ok(checkpoints.length >= 8 && water.length >= 2 && ramps.length === 4);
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
  assert.equal(a.state.car.surface, "mud");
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
  for (let i = 0; i < 60 * 142 && !s.standings.every(e => e.finished); i++) {
    race.step(1 / 60, race.guide());
    wetSpray ||= s.spray.some(p => p.kind === "water");
    airborne ||= s.vehicles.some(c => !c.grounded && c.z > 3);
  }
  assert.ok(wetSpray && airborne);
  assert.equal(s.finished, true);
  assert.equal(s.lap, 3);
  assert.equal(s.winner, s.standings[0].id);
  assert.deepEqual(s.standings.map(e => e.rank), [1, 2, 3, 4]);
  assert.ok(s.standings.every(e => e.finished && e.laps === 3 && e.finishTime > 40 && e.finishTime < 140));
  assert.ok(s.standings.every((e, i, entries) => !i || entries[i - 1].finishTime < e.finishTime));
  race.reset();
  assert.equal(s.finished, false);
  assert.equal(s.lap, 1);
  assert.equal(s.raceTime, 0);
  assert.equal(s.spray.length, 0);
  assert.ok(s.standings.every(e => e.checkpoint === 1 && e.laps === 0));
});

test("the selected number of laps is enforced and settings survive an ordinary restart", () => {
  const race = createRally({ laps: 1, difficulty: "difficile" });
  for (let i = 0; i < 60 * 70 && !race.state.standings.every(e => e.finished); i++) {
    race.step(1 / 60, race.guide());
  }
  assert.ok(race.state.standings.every(e => e.finished && e.laps === 1));
  assert.equal(race.state.totalLaps, 1);
  race.reset();
  assert.deepEqual(race.state.settings, { laps: 1, difficulty: "difficile" });
  assert.equal(race.state.finished, false);
  race.reset({ laps: 99, difficulty: "invalid" });
  assert.deepEqual(race.state.settings, { laps: 10, difficulty: "normale" });
});

test("difficulty changes opponent throttle, not the player or number of opponents", () => {
  const easy = createRally({ difficulty: "facile" }), hard = createRally({ difficulty: "difficile" });
  for (const race of [easy, hard]) {
    const rival = race.state.vehicles.find(c => c.id === "rally-coral");
    Object.assign(rival, { x: 216, y: 109, speed: 73, angle: -.16 });
  }
  assert.deepEqual(easy.guide(), hard.guide());
  assert.ok(hard.guide("rally-coral").throttle > easy.guide("rally-coral").throttle + .2);
  assert.equal(easy.state.vehicles.length, 4);
  assert.equal(hard.state.vehicles.length, 4);
});

test("wet rear grip makes a smoother, bigger slide that countersteering can catch", () => {
  const mud = rallyLayout.surfaceAt(197, 112);
  function exercise(surface) {
    const race = createParking({ ...rallyLayout, spawn: { type: "sport", x: 310, y: 260, angle: 0 },
      obstacles: [], surfaceAt: () => surface });
    const c = race.state.car;
    Object.assign(c, { vx: 65, speed: 65 });
    const turn = { steer: .68, throttle: .84, handbrake: .75 };
    const slip = () => Math.abs(Math.atan2(c.vy * Math.cos(c.angle) - c.vx * Math.sin(c.angle),
      c.vx * Math.cos(c.angle) + c.vy * Math.sin(c.angle)));
    drive(race, 1, turn);
    assert.ok(c.steer > 0 && c.steer < .15, "steering builds up instead of snapping");
    drive(race, 18, turn);
    let peak = slip();
    for (let i = 0; i < 40; i++) {
      race.step(1/60, { steer: -.65, throttle: .55 });
      peak = Math.max(peak, slip());
    }
    assert.ok(race.state.tracks.some(mark => mark.mud));
    return { peak, end: slip(), speed: c.speed };
  }
  const wet = exercise(mud), neutral = exercise({ ...mud, rearGrip: 1, drift: 1 });
  assert.ok(wet.peak > .10 && wet.peak > neutral.peak + .025);
  assert.ok(wet.end < .12 && wet.speed > 68);
});


test("a fast Rally turn does not spin up under ordinary steering and power", () => {
  const mud = rallyLayout.surfaceAt(197, 112);
  for (const [steer, speed] of [[.42, 105], [1, 105], [-1, 105], [1, 130]]) {
    const sim = createParking({ ...rallyLayout, spawn: { type: "sport", x: 310, y: 260 },
      obstacles: [], surfaceAt: () => mud });
    const c = sim.state.car;
    Object.assign(c, { vx: speed, speed });
    let worst = 0;
    for (let i = 0; i < 62; i++) {
      sim.step(1/60, { steer, throttle: 1 });
      worst = Math.max(worst, slipAngle(c));
    }
    assert.ok(worst < .35 && c.speed > 75, "no spin or stall");
    assert.ok(Math.abs(c.angle) > .65, "the car still turns decisively");
  }
});

function slipAngle(c) {
  return Math.abs(Math.atan2(c.vy * Math.cos(c.angle) - c.vx * Math.sin(c.angle),
    c.vx * Math.cos(c.angle) + c.vy * Math.sin(c.angle)));
}

test("hard handbrake still drifts on mud and countersteer regains grip after release", () => {
  const mud = rallyLayout.surfaceAt(197, 112);
  const sim = createParking({ ...rallyLayout, spawn: { type: "sport", x: 310, y: 260 },
    obstacles: [], surfaceAt: () => mud });
  const c = sim.state.car;
  Object.assign(c, { vx: 78, speed: 78 });
  drive(sim, 19, { steer: .85, throttle: .84, handbrake: .95 });
  let peak = slipAngle(c);
  for (let i = 0; i < 41; i++) {
    sim.step(1/60, { steer: -.65, throttle: .55 });
    peak = Math.max(peak, slipAngle(c));
  }
  assert.ok(peak > .3, "the deliberate handbrake turn still puts the car sideways");
  assert.ok(slipAngle(c) < .18 && c.speed > 65);
});

test("in Difficilissimo the same three rivals finish with a quicker pace than on Facile", () => {
  assert.deepEqual(rallyDifficulties.map(d => d.label), ["Facile", "Normale", "Difficile", "Difficilissimo"]);
  const results = [];
  for (const level of rallyDifficulties) {
    const race = createRally({ laps: 1, difficulty: level.key });
    for (let i = 0; i < 60 * 68 && !race.state.standings.every(e => e.finished); i++) {
      race.step(1/60, race.guide());
    }
    assert.ok(race.state.standings.every(e => e.finished));
    results.push(race.state.standings.filter(e => e.id !== race.state.car.id).map(e => e.finishTime));
    race.reset();
    assert.deepEqual(race.state.settings, { laps: 1, difficulty: level.key });
  }
  assert.ok(results.every((times, i) => !i || times[0] < results[i - 1][0]));
  assert.ok(results.at(-1)[1] < results[0][1] - 5, "a quicker pack even after overtakes and contact");
});


test("both cabinet views keep every corner of the arena visible", () => {
  for (const [w,h] of [[768,432],[384,216],[390,230],[480,350]]) {
    const p = rallyProjection(w,h,rallyLayout);
    assert.ok(p.x>0&&p.y>0);
    assert.ok(p.x+rallyLayout.width*p.sx<w && p.y+rallyLayout.height*p.sy<h);
    assert.ok(p.sy<p.sx);
    assert.ok(rallyLayout.track.every(point=>{
      const x=p.x+point.x*p.sx, y=p.y+point.y*p.sy;
      return x>0&&x<w&&y>0&&y<h;
    }));
  }
});

test("three nitro bursts are manual, add torque without teleporting and reset with the race", () => {
  const race=createRally(), other=createRally();
  assert.equal(race.boost(),false,"countdown must finish");
  for (const sim of [race,other]) drive(sim,110,{ throttle: .3 });
  const point=[race.state.car.x,race.state.car.y];
  assert.ok(race.boost());
  assert.equal(race.state.nitro,2);
  assert.deepEqual([race.state.car.x,race.state.car.y],point);
  assert.equal(race.boost(),false,"no stacking a running burst");
  for (const sim of [race,other]) drive(sim,17,{ throttle: .3 });
  assert.ok(race.state.car.speed>other.state.car.speed+19);
  assert.ok(race.state.car.nitroGlow>0);
  race.reset();
  assert.equal(race.state.nitro,3);
  assert.equal(race.state.boostTime,0);
});


test("the new hairpin threads the infield without crossing another part of the track", () => {
  const { track, circuitLength, roadWidth, checkpoints } = rallyLayout;
  assert.ok(circuitLength > 2100 && checkpoints.length >= 17);
  assert.ok(track.some(p=>p.x>420 && p.x<480 && p.y>210 && p.y<265),"inward hairpin");
  let mile = 0;
  const marks = track.map((p,i)=>{
    if(i) mile += Math.hypot(p.x-track[i-1].x,p.y-track[i-1].y);
    return mile;
  });
  for (let a=0;a<track.length;a++) for(let b=a+1;b<track.length;b++) {
    const gap=marks[b]-marks[a];
    if(Math.min(gap,circuitLength-gap)<155)continue;
    assert.ok(Math.hypot(track[a].x-track[b].x,track[a].y-track[b].y)>roadWidth+8);
  }
  assert.ok(checkpoints.slice(1).every((p,i)=>p.arc-checkpoints[i].arc>52),"gates are distinct");
});

test("hardest rivals deploy bounded real nitro and all finish ahead of Easy pace", () => {
  for (const [level,budget] of [["facile",0],["difficilissimo",3]]) {
    const race=createRally({ laps: 3, difficulty: level });
    const rivals=race.state.vehicles.filter(c=>c!==race.state.car);
    const usage=new Map(rivals.map(c=>[c.id,{last:0,count:0}]));
    for(let i=0;i<60*132&&!race.state.standings.filter(e=>e.id!==race.state.car.id).every(e=>e.finished);i++) {
      race.step(1/60);
      for(const c of rivals) {
        const obs=usage.get(c.id), level=c.nitroGlow??0;
        if(level>0 && obs.last===0)obs.count++;
        obs.last=level;
      }
    }
    const finish=race.state.standings.filter(e=>e.id!==race.state.car.id);
    assert.ok(finish.every(e=>e.finished));
    assert.ok([...usage.values()].every(o=>o.count<=budget));
    if(budget!==0) {
      assert.ok([...usage.values()].every(o=>o.count>=1));
      assert.ok(finish.every(e=>e.finishTime<79));
    } else assert.ok(finish.every(e=>e.finishTime>94));
  }
});
