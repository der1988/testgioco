import { createParking } from "./physics.js?v=arena1";

import { createArcadeRaceAI } from "./rally-ai.js?v=arena1";
const TAU = Math.PI * 2;
const WIDTH = 760, HEIGHT = 540, roadWidth = 60;
const mod = (x, n) => ((x % n) + n) % n;
const clamp = (x, low, high) => Math.min(high, Math.max(low, x));
const delta = (a, b) => mod(a - b + Math.PI, TAU) - Math.PI;

// Four sectors: fast north straight, inward horseshoe, south chicane, west sweep.
const bends = [
  [197, 112], [326, 102], [454, 117], [551, 87], [628, 95], [677, 150],
  [679, 202], [630, 229], [559, 204], [495, 208], [447, 244], [468, 302],
  [529, 327], [605, 305], [663, 331], [681, 383], [630, 439],
  [557, 452], [484, 452], [425, 418], [379, 374], [321, 386],
  [269, 448], [192, 450], [133, 414], [103, 351], [143, 283], [105, 223], [122, 153],
];
function spline(a, b, c, d, t) {
  return .5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t +
    (-a + 3 * b - 3 * c + d) * t * t * t);
}
const track = bends.flatMap((b, i) => {
  const a = bends[mod(i - 1, bends.length)], c = bends[(i + 1) % bends.length],
    d = bends[(i + 2) % bends.length];
  const n = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 5.3);
  return Array.from({ length: n }, (_, j) => {
    const t = j / n;
    return { x: spline(a[0], b[0], c[0], d[0], t), y: spline(a[1], b[1], c[1], d[1], t) };
  });
});
let circuitLength = 0;
const segments = track.map((a, i) => {
  const b = track[(i + 1) % track.length], dx = b.x - a.x, dy = b.y - a.y;
  const length = Math.hypot(dx, dy), from = circuitLength;
  circuitLength += length;
  return { x: a.x, y: a.y, dx, dy, length, from, angle: Math.atan2(dy, dx) };
});

function nearest(x, y) {
  let best = Infinity, px = 0, py = 0, arc = 0, angle = 0;
  for (const s of segments) {
    const q = clamp(((x - s.x) * s.dx + (y - s.y) * s.dy) / (s.length * s.length), 0, 1);
    const ax = s.x + s.dx * q, ay = s.y + s.dy * q;
    const d = (x - ax) ** 2 + (y - ay) ** 2;
    if (d >= best) continue;
    best = d; px = ax; py = ay; arc = s.from + q * s.length; angle = s.angle;
  }
  return { x: px, y: py, arc: mod(arc, circuitLength), distance: Math.sqrt(best), angle };
}

function at(distance) {
  const arc = mod(distance, circuitLength);
  let lo = 0, hi = segments.length - 1;
  while (lo < hi) {
    const mid = Math.floor((lo + hi + 1) / 2);
    if (segments[mid].from <= arc) lo = mid;
    else hi = mid - 1;
  }
  const s = segments[lo], t = (arc - s.from) / s.length;
  return { x: s.x + t * s.dx, y: s.y + t * s.dy, angle: s.angle, arc };
}
function arcNear(x, y) { return nearest(x, y).arc; }
function landmark(x, y, width, length, height) {
  return { ...at(arcNear(x, y)), width, length, height };
}

const start = at(0);
// Gate positions follow the actual chicanes instead of being evenly spaced.
const routeGates = [[328,102],[544,89],[677,150],[630,229],[491,210],[449,260],
  [508,325],[610,306],[676,377],[579,452],[425,418],[343,378],[270,446],[135,413],
  [105,350],[142,280],[105,220],[126,148]];
const checkpoints = [start, ...routeGates.map(([x,y])=>at(arcNear(x,y))).sort((a,b)=>a.arc-b.arc)];
const ramps = [landmark(408,118,52,28,8), landmark(547,324,49,26,6),
  landmark(506,457,48,25,7), landmark(113,334,44,27,6)];
const water = [
  { x: 599, y: 223, rx: 28, ry: 16 },
  { x: 221, y: 456, rx: 25, ry: 17 },
];
export const rallyDifficulties = [
  { key: "facile", label: "Facile", speed: .92, line: 1.06, nitro: 0, note: "Ritmo tranquillo e più margine in curva." },
  { key: "normale", label: "Normale", speed: 1.10, line: .80, nitro: 1, note: "Traiettorie più strette e un nitro a disposizione degli avversari." },
  { key: "difficile", label: "Difficile", speed: 1.23, line: .62, anticipation: 4, nitro: 2, note: "Gli avversari frenano prima e usano il nitro in uscita." },
  { key: "difficilissimo", label: "Difficilissimo", speed: 1.42, line: .38, anticipation: 8, nitro: 3, note: "Avversari aggressivi sui rettilinei e tre nitro ciascuno, come te." },
];
export const rallyLapRange = Object.freeze({ min: 1, max: 10 });
const mudBands = Array.from({ length: 10 }, (_, i) => ({
  kind: "mud", height: 0, grip: .99 - i * .025, power: 1 - i * .011,
  drag: 1.02 + i * .044, rearGrip: .93 - i * .021, drift: 1.18 + i * .066,
}));
const turf = Object.freeze({ kind: "grass", height: 0, grip: .72, power: .65, drag: 2.65 });
const puddle = Object.freeze({ kind: "water", height: 0, grip: .38, power: .58, drag: 4.12, rearGrip: .8, drift: 1.3 });
function surfaceAt(x, y) {
  for (const p of ramps) {
    const dx = x - p.x, dy = y - p.y, c = Math.cos(p.angle), s = Math.sin(p.angle);
    const longitudinal = dx * c + dy * s, lateral = -dx * s + dy * c;
    if (Math.abs(lateral) <= p.width / 2 && longitudinal >= -p.length / 2 && longitudinal < p.length / 2) {
      return { kind: "ramp", height: (longitudinal / p.length + .5) * p.height, grip: .96, power: .95, drag: 1.12 };
    }
  }
  if (water.some(w => ((x - w.x) / w.rx) ** 2 + ((y - w.y) / w.ry) ** 2 <= 1)) return puddle;
  const point = nearest(x, y);
  if (point.distance > roadWidth * .5) return turf;
  const wet = .42 + .23 * Math.sin(point.arc / 53) + .13 * Math.cos(point.arc / 21) +
    .13 * Math.cos(point.distance / 4.1);
  return mudBands[clamp(Math.round(wet * 9), 0, 9)];
}

function grid(arc, cross, extras) {
  const p = at(arc), { angle } = p;
  return { ...extras, x: p.x - Math.sin(angle) * cross, y: p.y + Math.cos(angle) * cross, angle };
}
const driver = grid(-36, -11, { id: "player", type: "rally", label: "Tu", color: "#ffbf48" });
const rivals = [
  grid(-36, 11, { kind: "car", id: "rally-coral", type: "rally", label: "Corallo", color: "#ed6255" }),
  grid(-71, -11, { kind: "car", id: "rally-blue", type: "rally", label: "Cobalto", color: "#56b9e8" }),
  grid(-71, 11, { kind: "car", id: "rally-sage", type: "rally", label: "Salvia", color: "#a9cd62" }),
];
// The buffers have the same location in the artwork and the simulation.
const buffers = [
  { x: 208, y: 167, length: 26, width: 12, angle: -.35 },
  { x: 547, y: 147, length: 23, width: 13, angle: -.30 },
  { x: 579, y: 266, length: 25, width: 14, angle: .20 },
  { x: 714, y: 336, length: 26, width: 13, angle: 1.23 },
  { x: 435, y: 345, length: 28, width: 14, angle: -.48 },
  { x: 244, y: 500, length: 24, width: 12, angle: .13 },
  { x: 190, y: 373, length: 25, width: 13, angle: .75 },
  { x: 323, y: 453, length: 22, width: 12, angle: -.80 },
].map(o => ({ kind: "tires", height: 7, ...o }));
export const rallyLayout = {
  width: WIDTH, height: HEIGHT, spawn: driver, obstacles: [...buffers, ...rivals],
  track, roadWidth, start, checkpoints, ramps, water, surfaceAt, circuitLength,
  arenaLabel: { x: 303, y: 242 },
  boards: [
    { x: 458, y: 188, angle: -2.54 },
    { x: 602, y: 358, angle: .38 },
    { x: 399, y: 321, angle: 2.87 },
  ],
  handling: "rally",
  inputResponse: { steer: 14.4, throttle: 12, brake: 17, handbrake: 14.5 },
};

function initialStanding(c) {
  const { arc } = nearest(c.x, c.y);
  return { id: c.id, label: c.label, rank: 0, lap: 1, laps: 0, checkpoint: 1,
    finished: false, finishTime: null, progress: arc - circuitLength, x: c.x, y: c.y };
}

function crossing(old, c, gate, extra = 0) {
  const fx = Math.cos(gate.angle), fy = Math.sin(gate.angle);
  const ax = old.x - gate.x, ay = old.y - gate.y, bx = c.x - gate.x, by = c.y - gate.y;
  const lead = ax * fx + ay * fy, crossed = bx * fx + by * fy;
  if (lead >= 0 || crossed < 0 || crossed - lead < .001) return;
  const mix = -lead / (crossed - lead);
  const lateral = -(ax + (bx - ax) * mix) * fy + (ay + (by - ay) * mix) * fx;
  if (Math.abs(lateral) <= roadWidth / 2 + extra) return mix;
}

function rankAt(c, entry, time, dt, totalLaps) {
  if (!entry.finished) {
    const gate = checkpoints[entry.checkpoint];
    const cross = crossing(entry, c, gate, 5);
    if (cross !== undefined) {
      if (entry.checkpoint === 0) {
        entry.laps++;
        entry.lap = Math.min(totalLaps, entry.laps + 1);
        entry.checkpoint = 1;
        if (entry.laps === totalLaps) {
          entry.finished = true;
          entry.finishTime = time - dt * (1 - cross);
        }
      } else {
        entry.checkpoint = (entry.checkpoint + 1) % checkpoints.length;
      }
    }
    const p = nearest(c.x, c.y);
    const startOver = entry.checkpoint === 1 && p.arc > circuitLength * .73;
    const low = entry.checkpoint === 0 ? checkpoints.at(-1).arc : checkpoints[entry.checkpoint - 1].arc;
    const high = entry.checkpoint === 0 ? circuitLength : checkpoints[entry.checkpoint].arc;
    entry.progress = entry.laps * circuitLength + (entry.finished ? 0 :
      startOver ? p.arc - circuitLength :
        clamp(p.arc, low - 3, high - .1));
  }
  entry.x = c.x; entry.y = c.y;
}

const ai = createArcadeRaceAI({ nearest, at, delta, roadWidth, circuitLength });

export function createRally(options = {}) {
  const parking = createParking(rallyLayout);
  const { state } = parking;
  const roster = new Map(), splashedAt = new Map(), rivalBoost = new Map();
  let seed = 0xbb3f6b3, difficulty = rallyDifficulties[1];
  function reset(settings = state.settings ?? options) {
    const totalLaps = Number.isFinite(settings.laps) ?
      clamp(Math.round(settings.laps), rallyLapRange.min, rallyLapRange.max) : 3;
    difficulty = rallyDifficulties.find(item => item.key === settings.difficulty) ?? rallyDifficulties[1];
    parking.reset();
    roster.clear(); splashedAt.clear(); rivalBoost.clear(); seed = 0xbb3f6b3;
    for (const c of state.vehicles) {
      roster.set(c.id, initialStanding(c));
      if(c!==state.car) rivalBoost.set(c.id,{charges:difficulty.nitro,time:0,next:0});
      c.surface = surfaceAt(c.x, c.y).kind;
    }
    Object.assign(state, {
      settings: { laps: totalLaps, difficulty: difficulty.key }, totalLaps, nitro: 3, boostTime: 0,
      raceTime: 0, countdown: 1.8, finished: false, winner: null, standings: [], rank: 1, lap: 1, spray: [],
    });
    place();
  }
  function place() {
    state.standings = [...roster.values()].sort((a, b) => {
      if (a.finished || b.finished) return (a.finishTime ?? Infinity) - (b.finishTime ?? Infinity);
      return b.progress - a.progress;
    });
    state.standings.forEach((v, i) => { v.rank = i + 1; });
    const main = roster.get(state.car.id);
    state.rank = main.rank; state.lap = main.lap; state.finished = main.finished;
    state.winner = state.standings[0]?.finished ? state.standings[0].id : null;
  }
  function rand() { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }
  function makeSpray(c) {
    if (!c.grounded || c.speed < 22 || (splashedAt.get(c.id) ?? 0) > state.raceTime) return;
    if (!["water", "mud", "grass"].includes(c.surface)) return;
    const wet = c.surface === "water";
    const muddy = c.surface === "mud";
    splashedAt.set(c.id, state.raceTime + (wet ? .039 : muddy ? .049 : .093));
    if (!wet && c.throttle < .42 && c.skid < .15) return;
    const f = Math.cos(c.angle), s = Math.sin(c.angle);
    for (let i = 0; i < (wet ? 5 : muddy ? 4 : 2); i++) {
      const side = i % 2 ? 1 : -1, lateral = (c.width / 2 - 1) * side;
      state.spray.push({ x: c.x - f * 7 - s * lateral, y: c.y - s * 7 + f * lateral,
        vx: c.vx * .25 - f * (12 + 15 * rand()) - s * side * (11 + rand() * 27),
        vy: c.vy * .25 - s * (12 + 15 * rand()) + f * side * (11 + rand() * 27),
        age: 0, life: .24 + rand() * .28, kind: wet ? "water" : muddy ? "mud" : "dust" });
    }
  }
  const tactics = {
    player: [0, 103], "rally-coral": [6.8, 96], "rally-blue": [-7.3, 101], "rally-sage": [3.7, 94],
  };
  function guide(id = state.car.id) {
    const c = state.vehicles.find(v => v.id === id);
    if (!c || roster.get(id)?.finished) return { brake: 1 };
    const [lane, pace] = tactics[id] ?? [0, 100];
    if (c === state.car) return ai(c, [], lane, pace, { speed: 1.08, line: 1 });
    return ai(c, state.vehicles, lane, pace, difficulty);
  }
  function rivalInput(c, dt) {
    const input=guide(c.id), nitro=rivalBoost.get(c.id);
    // Opponents use the same timed torque burst as the player, with a limited
    // budget. The spotter looks along the course, not at the player's rank.
    if(nitro.charges && nitro.time<=0 && state.raceTime>nitro.next && c.grounded &&
        c.surface!=="water" && c.speed>71 && c.speed<140 && Math.abs(input.steer)<.23 &&
        !input.brake && input.throttle>.49){
      const p=nearest(c.x,c.y), bend=at(p.arc+37), exit=at(p.arc+92);
      const straight=Math.abs(delta(bend.angle,p.angle))<.32 &&
        Math.abs(delta(exit.angle,bend.angle))<.48;
      const clean=state.vehicles.every(o=>o===c || Math.hypot(o.x-c.x,o.y-c.y)>34 ||
        (o.x-c.x)*Math.cos(c.angle)+(o.y-c.y)*Math.sin(c.angle)<0);
      if(straight && clean){
        nitro.charges--;
        nitro.time=.78;
        nitro.next=state.raceTime+7.5;
      }
    }
    const boost=clamp(nitro.time/.26,0,1);
    c.nitroGlow=boost;
    nitro.time=Math.max(0,nitro.time-dt);
    return {...input,boost};
  }
  function boost() {
    const c = state.car;
    if (state.countdown > 0 || state.finished || state.nitro <= 0 ||
        state.boostTime > 0 || !c.grounded || c.gear < 0 || c.brake > .25) return false;
    state.nitro--;
    state.boostTime = .78;
    return true;
  }
  function step(dt, input = {}) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    dt = Math.min(.25, dt);
    if (state.countdown > 0) {
      state.countdown = Math.max(0, state.countdown - dt);
      parking.stepFleet(dt, {});
      return;
    }
    state.raceTime += dt;
    const boostLevel = clamp(state.boostTime / .26, 0, 1);
    state.car.nitroGlow = boostLevel;
    state.boostTime = Math.max(0, state.boostTime - dt);
    const commands = Object.fromEntries(state.vehicles.map(c =>
      [c.id, roster.get(c.id).finished ? { brake: c.speed > 5.9 ? 1 : 0 } :
        c === state.car ? { ...input, boost: boostLevel } : rivalInput(c, dt)]));
    parking.stepFleet(dt, commands);
    for (const c of state.vehicles) {
      const entry = roster.get(c.id);
      rankAt(c, entry, state.raceTime, dt, state.totalLaps);
      makeSpray(c);
    }
    for (const p of state.spray) {
      p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= Math.exp(-dt * 3); p.vy *= Math.exp(-dt * 3);
    }
    state.spray = state.spray.filter(p => p.age < p.life);
    place();
  }
  reset();
  return { state, layout: rallyLayout, step, reset, guide, boost };
}
