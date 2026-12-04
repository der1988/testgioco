import { createParking } from "./physics.js?v=rally2";

const TAU = Math.PI * 2;
const WIDTH = 760, HEIGHT = 540, roadWidth = 52;
const mod = (x, n) => ((x % n) + n) % n;
const clamp = (x, low, high) => Math.min(high, Math.max(low, x));
const delta = (a, b) => mod(a - b + Math.PI, TAU) - Math.PI;

const bends = [
  [197, 112], [327, 101], [454, 122], [570, 91], [654, 134],
  [667, 204], [623, 264], [627, 323], [675, 375], [623, 441],
  [485, 445], [376, 414], [271, 452], [157, 418], [108, 347],
  [153, 276], [107, 218], [122, 153],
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
const checkpoints = Array.from({ length: 10 }, (_, i) => at(circuitLength * i / 10));
const ramps = [landmark(408, 118, 43, 26, 6), landmark(510, 447, 42, 24, 5)];
const water = [
  { x: 642, y: 242, rx: 30, ry: 18 },
  { x: 219, y: 443, rx: 33, ry: 16 },
];
export const rallyDifficulties = [
  { key: "facile", label: "Facile", speed: .78, line: 1.04, note: "Ritmo tranquillo e più margine in curva." },
  { key: "normale", label: "Normale", speed: 1, line: .77, note: "Ritmo regolare e traiettorie più strette." },
  { key: "difficile", label: "Difficile", speed: 1.13, line: .57, note: "Più velocità in uscita e meno tempo per recuperare." },
  { key: "difficilissimo", label: "Difficilissimo", speed: 1.30, line: .28, anticipation: 6, note: "Frenate anticipate, traiettorie pulite e più ritmo in uscita." },
];
export const rallyLapRange = Object.freeze({ min: 1, max: 10 });
const mudBands = Array.from({ length: 10 }, (_, i) => ({
  kind: "mud", height: 0, grip: .88 - i * .019, power: .96 - i * .011,
  drag: 1.15 + i * .038, rearGrip: .83 - i * .025, drift: 1.45 + i * .046,
}));
const turf = Object.freeze({ kind: "grass", height: 0, grip: .71, power: .62, drag: 2.8 });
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
  const wet = .52 + .23 * Math.sin(point.arc / 53) + .13 * Math.cos(point.arc / 21) +
    .13 * Math.cos(point.distance / 4.1);
  return mudBands[clamp(Math.round(wet * 9), 0, 9)];
}

function grid(arc, cross, extras) {
  const p = at(arc), { angle } = p;
  return { ...extras, x: p.x - Math.sin(angle) * cross, y: p.y + Math.cos(angle) * cross, angle };
}
const driver = grid(-34, -9, { id: "player", type: "sport", label: "Tu", color: "#e5ad68" });
const rivals = [
  grid(-34, 9, { kind: "car", id: "rally-coral", type: "compact", label: "Corallo", color: "#c8786f" }),
  grid(-64, -9, { kind: "car", id: "rally-blue", type: "sport", label: "Cobalto", color: "#80a5b7" }),
  grid(-64, 9, { kind: "car", id: "rally-sage", type: "sedan", label: "Salvia", color: "#94a96b" }),
];
const rocks = [
  { x: 221, y: 181, length: 21, width: 15, angle: .38 },
  { x: 714, y: 311, length: 15, width: 13, angle: 1.33 },
  { x: 462, y: 362, length: 19, width: 11, angle: -.37 },
  { x: 78, y: 256, length: 12, width: 12, angle: .17 },
  { x: 281, y: 496, length: 18, width: 10, angle: .94 },
].map(o => ({ kind: "rock", color: "#948b76", height: 5, ...o }));

export const rallyLayout = {
  width: WIDTH, height: HEIGHT, spawn: driver, obstacles: [...rocks, ...rivals],
  track, roadWidth, start, checkpoints, ramps, water, surfaceAt, circuitLength,
  handling: "rally",
  inputResponse: { steer: 10.5, throttle: 8.7, brake: 14.5, handbrake: 11.6 },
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

function ai(racer, lane, vigor, anticipation = 0) {
  const closeness = nearest(racer.x, racer.y), speed = racer.speed;
  const look = 17 + speed * .28;
  const near = at(closeness.arc + 6), mid = at(closeness.arc + look), far = at(closeness.arc + look + 35 + anticipation);
  const bend = Math.max(Math.abs(delta(mid.angle, near.angle)), Math.abs(delta(far.angle, mid.angle)));
  const line = lane * (1 - clamp(bend / 2, 0, .66));
  const tx = mid.x - Math.sin(mid.angle) * line, ty = mid.y + Math.cos(mid.angle) * line;
  const wish = Math.atan2(ty - racer.y, tx - racer.x);
  const turn = delta(wish, racer.angle);
  const steady = Math.max(40, vigor - bend * 61);
  const targetSpeed = steady - Math.max(0, Math.abs(turn) - .32) * 31 -
    Math.max(0, closeness.distance - 15) * .32;
  const throttle = clamp((targetSpeed - speed) * .027 + .33, .05, 1);
  const brake = speed > targetSpeed + 12 && speed > 26 ? clamp((speed - targetSpeed - 11) * .036, 0, .75) : 0;
  let steer = clamp(turn * 2.2 - (racer.yaw ?? 0) * .15, -1, 1);

  if (Math.abs(turn) > 2.5 && closeness.distance > 30 && speed < 9 && racer.gear < 0)
    steer = -steer;
  return { steer, throttle: brake ? 0 : throttle, brake, handbrake: 0 };
}

export function createRally(options = {}) {
  const parking = createParking(rallyLayout);
  const { state } = parking;
  const roster = new Map(), splashedAt = new Map();
  let seed = 0xbb3f6b3, difficulty = rallyDifficulties[1];
  function reset(settings = state.settings ?? options) {
    const totalLaps = Number.isFinite(settings.laps) ?
      clamp(Math.round(settings.laps), rallyLapRange.min, rallyLapRange.max) : 3;
    difficulty = rallyDifficulties.find(item => item.key === settings.difficulty) ?? rallyDifficulties[1];
    parking.reset();
    roster.clear(); splashedAt.clear(); seed = 0xbb3f6b3;
    for (const c of state.vehicles) {
      roster.set(c.id, initialStanding(c));
      c.surface = surfaceAt(c.x, c.y).kind;
    }
    Object.assign(state, {
      settings: { laps: totalLaps, difficulty: difficulty.key }, totalLaps,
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
    player: [0, 92], "rally-coral": [6.8, 89], "rally-blue": [-7.3, 93], "rally-sage": [3.7, 86],
  };
  function guide(id = state.car.id) {
    const c = state.vehicles.find(v => v.id === id);
    if (!c || roster.get(id)?.finished) return { brake: 1 };
    const [lane, pace] = tactics[id] ?? [0, 100];
    if (c === state.car) return ai(c, lane, pace);
    return ai(c, lane * difficulty.line, pace * difficulty.speed, difficulty.anticipation);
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
    const commands = Object.fromEntries(state.vehicles.map(c =>
      [c.id, roster.get(c.id).finished ? { brake: c.speed > 5.9 ? 1 : 0 } :
        c === state.car ? input : guide(c.id)]));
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
  return { state, layout: rallyLayout, step, reset, guide };
}
