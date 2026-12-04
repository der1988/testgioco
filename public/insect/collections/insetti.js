import { disk, line, rect } from "../art.js";

const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
const damp = (from, to, k, dt) => from + (to - from) * (1 - Math.exp(-k * dt));
const delta = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const TAU = Math.PI * 2;
const side = "Vista laterale";

function oval(ctx, x, y, rx, ry, ink) {
  for (let d = -ry; d <= ry; d++) {
    const w = Math.floor(rx * Math.sqrt(1 - (d / ry) ** 2));
    rect(ctx, x - w, y + d, 2 * w + 1, 1, ink);
  }
}

function liner(ctx, points, ink) {
  for (let i = 1; i < points.length; i++) line(ctx, ...points[i - 1], ...points[i], ink);
}

function dir(x, y, fallback = 0) {
  return Math.hypot(x, y) > 0.1 ? Math.atan2(y, x) : fallback;
}

function acquire(state, dt, x, y, speed, inertia = 8, bounds = [11, 307, 13, 158]) {
  const scale = Math.max(1, Math.hypot(x, y));
  state.vx = damp(state.vx || 0, speed * x / scale, inertia, dt);
  state.vy = damp(state.vy || 0, speed * y / scale, inertia, dt);
  state.x = clamp(state.x + state.vx * dt, bounds[0], bounds[1]);
  state.y = clamp(state.y + state.vy * dt, bounds[2], bounds[3]);
  if (Math.hypot(x, y) > .12) state.angle = dir(x, y);
}

function rotated(actor, u, v) {
  const a = actor.angle || 0, cos = Math.cos(a), sin = Math.sin(a);
  return [actor.x + u * cos - v * sin, actor.y + u * sin + v * cos];
}

function limb(ctx, actor, a, b, u, v, color) {
  line(ctx, ...rotated(actor, a, b), ...rotated(actor, u, v), color);
}

function dot(ctx, actor, x, y, color) {
  rect(ctx, ...rotated(actor, x, y), 1, 1, color);
}

function sprite(ctx, actor, t, body, trim = "#a58b60", size = 1) {
  const drawLimb = (a, b, u, v, color) => limb(ctx, actor, a * size, b * size, u * size, v * size, color);
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const sway = Math.sin(t * (6 + Math.hypot(actor.vx || 0, actor.vy || 0) * 0.25) + i * 2 + sign) * 2;
      drawLimb(i * 3 - 4, sign, i * 3 - 7 + sway, 4 * sign, body);
      drawLimb(i * 3 - 7 + sway, 4 * sign, i * 3 - 8 + sway, 6 * sign, body);
    }
    drawLimb(3, sign, 7, sign * 2, trim);
  }
  for (let i = -2; i < 2; i++)
    drawLimb(-5 + Math.abs(i), i, 3 - Math.abs(i), i, body);
  drawLimb(-4, -1, 2, -1, trim);
  dot(ctx, actor, 3 * size, 0, body);
}

function spread(ctx, x, y, radius, color, flatten = .68) {
  const n = Math.ceil(Math.max(radius, 1) * 5);
  for (let i = 0; i < n; i++) {
    if (i % 7 === 0) continue;
    const a = i / n * TAU;
    rect(ctx, x + Math.cos(a) * radius, y + Math.sin(a) * radius * flatten, 1, 1, color);
  }
}

function foliage(ctx, x, y, h, t, ink, light) {
  const lean = 6 + Math.sin(t * 1.15 + x) * 3;
  liner(ctx, [[x, y], [x + lean * .3, y - h * .53], [x + lean, y - h]], ink);
  for (let j = 1; j < 5; j++) {
    const f = j / 5, tip = x + lean * f, z = y - h * f;
    const side = j % 2 ? -1 : 1;
    line(ctx, tip, z, tip + side * (h * .16 + j), z - 6, ink);
    line(ctx, tip + side * 4, z - 3, tip + side * (h * .16 + j), z - 7, light);
  }
}

const biomes = {
  bank: ["#aebf99", "#a0b58a", "#8ba278", "#7d875e", "#6a7d57", "#bac6a1"],
  marsh: ["#8cb0a0", "#7ea598", "#6f9c90", "#668778", "#527768", "#acd0b6"],
  bark: ["#a79776", "#9d8b68", "#8e7d60", "#776754", "#685947", "#b4a07c"],
  grass: ["#c2c299", "#b5bc90", "#a2b084", "#949a6f", "#718553", "#ccd0a0"],
  dusk: ["#48565c", "#405354", "#344c4f", "#3b5350", "#304643", "#576f66"],
  cave: ["#6e746d", "#666e65", "#565d56", "#535b51", "#434d46", "#7e8574"],
  blossom: ["#c0bd9b", "#adb495", "#9dac88", "#9a906b", "#77895d", "#d0c6a3"],
};

function backdrop(ctx, t, type, top = 143, plants = true, seed = 0) {
  const [base, upper, low, earth, stem, flecks] = biomes[type];
  rect(ctx, 0, 0, 320, 180, base);
  rect(ctx, 0, 36, 320, 56, upper);
  rect(ctx, 0, 92, 320, 88, low);
  for (let i = 0; i < 63; i++) {
    const x = 6 + (i * 73 + seed * 31) % 304;
    const y = 10 + (i * 41 + seed * 13) % 151;
    rect(ctx, x + (i % 5 === 0 ? Math.sin(t * .93 + i) * 3 : 0), y, i % 6 === 1 ? 1 : 3 + i % 6, 1, i % 3 ? flecks : low);
  }
  if (plants)
    for (const [j, x] of [15, 41, 52, 98, 210, 264, 288, 301].entries())
      foliage(ctx, x, top + 8, 24 + ((j * 17 + seed * 5) % 53), t, stem, earth);
  for (let x = 4; x < 316; x++) {
    const y = top + Math.round(2 * Math.sin(x * 0.113 + seed) + 2 * Math.cos(x * .042 + seed));
    rect(ctx, x, y, 1, 180 - y, earth);
    if ((x + seed) % 4) rect(ctx, x, y, 1, 1, stem);
    if (x % 5 === 1) rect(ctx, x, y + 4 + x % 9, 2, 1, flecks);
  }
  rect(ctx, 0, 0, 320, 4, stem);
  rect(ctx, 0, 176, 320, 4, stem);
  rect(ctx, 0, 0, 4, 180, stem);
  rect(ctx, 316, 0, 4, 180, stem);
}

function hint(ctx, value, ink = "#eee1ae") {
  if (typeof ctx.fillText !== "function") return;
  rect(ctx, 6, 165, 308, 11, "#4e5547");
  ctx.font = "8px monospace";
  ctx.fillStyle = ink;
  ctx.fillText(value, 12, 173);
}

function define(config) {
  const create = () => {
    const state = { t: 0, held: false, other: false, ...config.init() };
    return {
      state,
      step(dt, input = {}) {
        dt = clamp(dt, 0, .06);
        const x = clamp(input.x || 0, -1, 1), y = clamp(input.y || 0, -1, 1);
        const pressure = clamp(input.pressure ?? Number(Boolean(input.action)), 0, 1);
        const secondary = clamp(input.secondary ?? Number(Boolean(input.fix)), 0, 1);
        const down = Boolean(input.action || pressure > .12);
        const other = Boolean(input.fix || secondary > .12);
        config.step(state, dt, {
          x, y, aim: input.aim, pressure, secondary, down, other,
          press: down && !state.held, release: !down && state.held, alt: other && !state.other,
        });
        state.held = down;
        state.other = other;
        state.t += dt;
      },
      draw(ctx, t) { config.draw(ctx, state, t); },
    };
  };
  return {
    id: config.id,
    specimen: [config.name, config.bio, config.experiment, config.controls],
    animal: {
      create,
      preview(ctx, t) {
        const sim = create();
        const tick = Math.floor(((t % 4) + 4) % 4 * 18);
        for (let i = 0; i <= tick; i++) sim.step(1 / 18, config.demo?.(i / 18, sim.state) || {});
        sim.draw(ctx, t);
      },
      shade: config.shade,
      movePad: config.movePad ?? true,
      ...config.meta,
    },
  };
}

const cicada = define({
  id: 110, name: "Cicala", shade: "#8d795f", meta: { pressure: "VIBRA DX", secondary: "VIBRA SX", view: side },
  bio: "La cicala produce un richiamo ritmico che fa vibrare l’aria intorno al ramo.",
  experiment: "Trova la cadenza dei piccoli colpi del ramo. Due impulsi al ritmo giusto fanno rispondere le punte lontane.",
  controls: "Stick sinistro / frecce / touch: cammina sul ramo. L2/C e R2/X: impulsi sinistri e destri; dosa e alterna, lasciando quasi mezzo secondo fra due colpi.",
  init: () => ({ x: 154, y: 112, angle: -0.07, last: -10, beat: 0, matched: 0, waves: [] }),
  demo: (t) => ({ pressure: Math.floor(t * 1.8) % 2 ? .72 : 0, secondary: Math.floor(t * 1.8) % 2 ? 0 : .69 }),
  step(s, dt, u) {
    s.x = clamp(s.x + u.x * dt * 30, 45, 277);
    s.y = 121 - s.x * .063;
    s.matched = Math.max(0, s.matched - dt);
    for (const [side, pressed, held, pressure] of [
      [1, u.press, u.down, u.pressure],
      [-1, u.alt, u.other, u.secondary],
    ]) {
      if (pressed) {
        const cadence = s.t - s.last;
        if (cadence > .39 && cadence < .76 && s.beat !== side) s.matched = 1.65;
        s.beat = side;
        s.last = s.t;
        s.waves.push({ x: s.x, y: s.y, side, power: Math.max(.18, pressure), age: 0 });
      } else if (held) {
        const wave = s.waves.findLast((w) => w.side === side);
        if (wave && wave.age < .31) wave.power = Math.max(wave.power, pressure);
      }
    }
    for (const pulse of s.waves) pulse.age += dt;
    s.waves = s.waves.filter((p) => p.age < 1.1);
  },
  draw(g, s, t) {
    backdrop(g, t, "bark", 152, true, 1);
    line(g, 9, 124, 311, 105, "#645541");
    line(g, 9, 121, 311, 102, "#8c7755");
    line(g, 9, 122, 311, 103, "#988359");
    for (const [x, sign] of [[35, 1], [66, -1], [101, 1], [236, 1], [273, -1], [292, 1]]) {
      const y = 121 - x * .063;
      const shake = s.matched ? Math.sin(t * 40 + x) * s.matched * 1.7 : Math.sin(t * 1.3 + x) * .6;
      line(g, x, y, x + sign * (15 + shake), y - 25, "#746b4c");
      oval(g, x + sign * (15 + shake), y - 25, 5, 2, s.matched ? "#cbbb7e" : "#899568");
    }
    for (const w of s.waves) {
      const x = w.x + w.side * w.age * 108;
      if (x > 12 && x < 309) spread(g, x, 121 - x * .063, 2 + w.age * 18 * w.power, w.age < .35 ? "#d6c799" : "#ad9d76");
    }
    sprite(g, { ...s, y: s.y - 5 }, t, "#584c3e", "#c5a57a", .9);
    hint(g, s.matched ? "IL RAMO RISPONDE" : "L2 + R2: ASCOLTA IL RAMO");
  },
});

const ladybug = define({
  id: 111, name: "Coccinella", shade: "#a27665", meta: { pressure: "BATTI", secondary: "ELITRE", view: side },
  bio: "Le elitre rigide proteggono le ali ripiegate.",
  experiment: "Apri le elitre prima di battere le ali. Segui una foglia fino al bordo, lasciati cadere e riprendi quota.",
  controls: "Stick sinistro / frecce / touch: cammina o vola. Tieni L2/C per aprire le elitre, dosa R2/X per battere le ali; il volo si interrompe al rilascio.",
  init: () => ({ x: 104, y: 92, angle: 0, vx: 0, vy: 0, elytra: 0, beat: 0, perched: true }),
  demo: (t) => ({ x: 1, secondary: t > .7 && t < 2.8 ? .9 : 0, pressure: t > 1.05 && t < 2.8 ? .85 : 0 }),
  step(s, dt, u) {
    s.elytra = damp(s.elytra, u.secondary, 10, dt);
    s.beat = s.elytra > .25 ? u.pressure * s.elytra : 0;
    const flown = s.beat > .24;
    if (flown) s.perched = false;
    const oldY = s.y;
    s.vx = damp(s.vx, u.x * (flown ? 62 : 34), 10, dt);
    s.x = clamp(s.x + s.vx * dt, 14, 304);
    if (!flown && s.perched && s.y === 92 && (s.x < 52 || s.x > 153)) s.perched = false;
    if (!s.perched) {
      const lift = flown ? 290 * s.beat : 0;
      if (flown && s.vy > 0) s.vy *= Math.exp(-5.4 * s.beat * dt);
      s.vy = clamp(s.vy + (137 - lift + u.y * (flown ? 70 : 0)) * dt, -95, 102);
      s.y += s.vy * dt;
      if (s.y >= 151 || (s.vy > 0 && oldY < 92 && s.y >= 92 && s.x > 52 && s.x < 153)) {
        s.y = s.y >= 151 ? 151 : 92;
        s.vy = 0;
        s.perched = true;
      }
    }
    s.y = Math.max(13, s.y);
    if (s.y === 13 && s.vy < 0) s.vy = 0;
  },
  draw(g, s, t) {
    backdrop(g, t, "blossom", 156, true, 2);
    liner(g, [[39, 160], [57, 127], [100, 96]], "#647e56");
    oval(g, 104, 100, 52, 5, "#6d895d");
    line(g, 52, 96, 153, 96, "#acb278");
    for (let x = 56; x < 152; x += 8) line(g, x, 96, x + 7, 101, "#8c9c6a");
    const { x, y } = s;
    if (s.beat > .02) {
      const flutter = Math.round(Math.sin(t * 67) * 4);
      line(g, x, y - 2, x - 8, y - 7 + flutter, "#dbceaa");
      line(g, x, y - 2, x + 8, y - 7 + flutter, "#dbceaa");
    }
    const split = Math.round(s.elytra * 4);
    oval(g, x - split, y - 2, 4, 3, "#a7584a");
    oval(g, x + split, y - 2, 4, 3, "#bb6651");
    rect(g, x - split - 2, y - 3, 1, 1, "#604744");
    rect(g, x + split + 2, y - 1, 1, 1, "#604744");
    rect(g, x, y + 1, 2, 1, "#594845");
    hint(g, "L2: APRI LE ELITRE   R2: BATTI LE ALI");
  },
});

const stemBases = [81, 133, 188, 240];
function stemEnd(s, index) {
  return { x: stemBases[index] + s.bend[index], y: 78 - (index % 2) * 13 + Math.abs(s.bend[index]) * .18 };
}
const scorpionfly = define({
  id: 112, name: "Mosca scorpione", shade: "#9b8861", meta: { action: "CAMBIA PRESA", tapAction: true, view: side },
  bio: "La mosca scorpione vive fra foglie e steli; qui il suo peso flette il sostegno.",
  experiment: "Carica lo stelo piegandolo verso il prossimo appiglio. Cambia presa solo quando i due steli sono abbastanza vicini.",
  controls: "Stick sinistro / frecce / touch: sposta il peso a sinistra/destra e risali o scendi. Premi R2/X per agganciarti allo stelo vicino nella direzione del peso.",
  init: () => ({ x: 81, y: 78, angle: 0, grip: 0, bend: [0, 0, 0, 0], load: 0, height: 0, gripFlash: 0 }),
  demo: (t) => ({ x: Math.sin(t) > 0 ? 1 : -1, action: t > .9 && t < 1.1 || t > 2.2 && t < 2.4 }),
  step(s, dt, u) {
    s.load = damp(s.load, u.x, 6, dt);
    s.height = clamp(s.height + u.y * 30 * dt, 0, 49);
    for (let i = 0; i < stemBases.length; i++) {
      const wind = Math.sin(s.t * 1.4 + i * .8) * 3;
      s.bend[i] = damp(s.bend[i], wind + (s.grip === i ? s.load * (29 - s.height * .25) : 0), 5, dt);
    }
    let p = stemEnd(s, s.grip);
    const target = s.grip + (s.load < 0 ? -1 : 1);
    if (u.press && target >= 0 && target < stemBases.length && delta(stemEnd(s, target), p) < 39) {
      s.grip = target;
      p = stemEnd(s, target);
      s.gripFlash = .7;
    }
    s.x = p.x + (stemBases[s.grip] - p.x) * (s.height / 79);
    s.y = p.y + s.height;
    s.angle = -.17 + s.load * .19;
    s.gripFlash = Math.max(0, s.gripFlash - dt);
  },
  draw(g, s, t) {
    backdrop(g, t, "bank", 151, true, 4);
    for (let i = 0; i < stemBases.length; i++) {
      const p = stemEnd(s, i), x = stemBases[i], middle = x + s.bend[i] * .38;
      liner(g, [[x, 151], [middle, 111], [p.x, p.y]], "#617a4d");
      liner(g, [[x + 1, 151], [middle + 1, 111], [p.x + 1, p.y]], "#8da76a");
      oval(g, p.x - 4, p.y - 2, 7, 2, "#7b9b66");
      rect(g, p.x, p.y - 6, 2, 4, i === s.grip ? "#d5b77d" : "#b09f73");
    }
    sprite(g, { ...s, y: s.y - 4 }, t, "#594636", "#b59462", .8);
    limb(g, { ...s, y: s.y - 4 }, -4, 0, -8, -4, "#a27251");
    if (s.gripFlash > 0) spread(g, s.x, s.y - 2, 5 + (1 - s.gripFlash) * 6, "#d4c591");
    hint(g, "PIEGA LO STELO   R2: ALLUNGA LA PRESA");
  },
});

const clayWasp = define({
  id: 113, name: "Vespa vasaia", shade: "#ac8b67", meta: { pressure: "MODELLA" },
  bio: "La vespa vasaia costruisce piccoli nidi con fango modellato.",
  experiment: "Cammina intorno alla coppa e dosa la pressione sul bordo. A pressione media il bordo sale; se schiacci troppo, l’argilla cede.",
  controls: "Stick sinistro / frecce / touch: ruota intorno alla coppa. R2/X: premi sul tratto davanti a te, dolcemente per costruire, forte per schiacciare.",
  init: () => ({ x: 205, y: 121, angle: 0, orbit: .38, rim: Array(34).fill(.26), wet: Array(34).fill(0), touched: 0 }),
  demo: (t) => ({ x: .66, pressure: t < 2 ? .57 : .91 }),
  step(s, dt, u) {
    s.orbit = ((s.orbit + u.x * dt * 1.66) % TAU + TAU) % TAU;
    s.touched = Math.round(s.orbit / TAU * s.rim.length) % s.rim.length;
    s.x = 160 + Math.cos(s.orbit) * 49;
    s.y = 111 + Math.sin(s.orbit) * 25;
    s.angle = s.orbit + Math.PI;
    if (u.pressure > .12) {
      const i = s.touched;
      s.rim[i] = clamp(s.rim[i] + (u.pressure > .77 ? -1.96 * (u.pressure - .48) : 1.5 * (u.pressure - .1)) * dt, .12, 1);
      s.wet[i] = Math.max(s.wet[i], u.pressure);
    }
    for (let i = 0; i < s.wet.length; i++) s.wet[i] = Math.max(0, s.wet[i] - dt * .22);
  },
  draw(g, s, t) {
    backdrop(g, t, "bark", 137, false, 5);
    for (let i = 0; i < 16; i++) {
      const x = 18 + i * 57 % 284, y = 128 + i * 17 % 33;
      oval(g, x, y, 4 + i % 6, 2 + i % 3, i % 2 ? "#997f65" : "#87705b");
    }
    oval(g, 160, 115, 44, 26, "#7a6652");
    oval(g, 160, 112, 39, 23, "#907459");
    oval(g, 160, 110, 30, 17, "#6d6251");
    for (let i = 0; i < s.rim.length; i++) {
      const a = i / s.rim.length * TAU;
      const x = 160 + Math.cos(a) * 37, y = 110 + Math.sin(a) * 20;
      const h = Math.round(2 + s.rim[i] * 9);
      rect(g, x - 2, y - h, 5, h, s.wet[i] > .75 ? "#a27058" : "#ae8966");
      rect(g, x - 2, y - h, 4, 1, s.wet[i] > .75 ? "#c08d6b" : "#c2a27a");
    }
    sprite(g, s, t, "#554a3b", "#d0a570", .87);
    hint(g, "RUOTA INTORNO AL BORDO   R2: MODELLA");
  },
});

const flowers = [
  { x: 90, y: 98, frequency: .28, color: "#b4867b" },
  { x: 162, y: 73, frequency: .51, color: "#a28caa" },
  { x: 232, y: 107, frequency: .77, color: "#c5a568" },
];
const bumblebee = define({
  id: 114, name: "Bombo", shade: "#ac9367", meta: { pressure: "VIBRA", secondary: "AFFERRA", view: side },
  bio: "Il bombo può far vibrare un fiore sul quale è aggrappato.",
  experiment: "Agganciati a un fiore e cerca la sua frequenza. Corolle diverse liberano polline a intensità diverse.",
  controls: "Stick sinistro / frecce / touch: vola. Tieni L2/C vicino a un fiore per aggrapparti; dosa R2/X finché il polline si solleva.",
  init: () => ({ x: 87, y: 100, angle: .13, grip: -1, buzz: 0, energy: 0, pollen: [], responses: [0, 0, 0] }),
  demo: (t) => ({ secondary: .9, pressure: Math.min(.95, t * .26) }),
  step(s, dt, u) {
    if (u.secondary <= .12) s.grip = -1;
    else if (s.grip === -1) s.grip = flowers.findIndex((f) => delta(s, f) < 17);
    if (s.grip === -1) acquire(s, dt, u.x, u.y, 63, 8);
    else {
      const flower = flowers[s.grip];
      s.x = damp(s.x, flower.x, 11, dt);
      s.y = damp(s.y, flower.y + 9, 11, dt);
    }
    s.buzz = damp(s.buzz, u.pressure, 8, dt);
    for (let i = 0; i < s.responses.length; i++) s.responses[i] = Math.max(0, s.responses[i] - dt * .8);
    if (s.grip >= 0) {
      const f = flowers[s.grip];
      const match = 1 - Math.abs(s.buzz - f.frequency) / .12;
      if (match > 0) {
        s.responses[s.grip] = Math.max(s.responses[s.grip], match);
        s.energy += match * dt * 25;
        while (s.energy > 1) {
          s.energy--;
          const sign = s.pollen.length % 2 ? -1 : 1;
          s.pollen.push({ x: f.x, y: f.y, vx: sign * (8 + match * 15), vy: -11 - match * 11, age: 0 });
        }
      }
    }
    for (const p of s.pollen) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 15 * dt; }
    s.pollen = s.pollen.filter((p) => p.age < 1.6);
  },
  draw(g, s, t) {
    backdrop(g, t, "blossom", 156, true, 8);
    for (const [i, f] of flowers.entries()) {
      const swing = Math.sin(t * (2 + 24 * s.responses[i]) + i) * (1 + s.responses[i] * 3);
      liner(g, [[f.x - 7, 158], [f.x + 4, (158 + f.y) / 2], [f.x + swing, f.y]], "#6e865b");
      for (let k = 0; k < 5; k++) {
        const a = k / 5 * TAU;
        disk(g, f.x + swing + Math.cos(a) * 8, f.y + Math.sin(a) * 6, 3, f.color);
      }
      oval(g, f.x + swing, f.y, 4, 3, "#cdb47c");
    }
    for (const p of s.pollen) rect(g, p.x, p.y, 1, 1, "#e1c583");
    const bob = Math.sin(t * (8 + s.buzz * 45)) * Math.min(1.7, s.buzz * 3);
    const actor = { ...s, x: s.x + bob };
    sprite(g, actor, t, "#5d5140", "#ceab67", 1.06);
    for (let i = -3; i <= 1; i += 2) limb(g, actor, i, -2, i, 1, "#c6a165");
    hint(g, "L2: TIENI IL FIORE   R2: CERCA LA FREQUENZA");
  },
});

const divingBeetle = define({
  id: 115, name: "Ditisco", shade: "#658978", meta: { pressure: "BOLLA", view: side },
  bio: "Il ditisco porta con sé una riserva d’aria quando si tuffa.",
  experiment: "Scegli quanta aria portare e guarda che cosa succede senza muoverti. Una bolla grande risale; una piccola ti lascia andare a fondo.",
  controls: "Stick sinistro / frecce / touch: nuota. Dosa R2/X per scegliere la bolla; tieni una pressione leggera per ridurla, più forte per ingrandirla.",
  init: () => ({ x: 100, y: 87, angle: .27, vx: 0, vy: 0, air: .31, bubbles: [] }),
  demo: (t) => ({ x: .45, pressure: t < 2.2 ? .82 : .2 }),
  step(s, dt, u) {
    if (u.pressure > .07) {
      const was = s.air;
      s.air = damp(s.air, clamp((u.pressure - .07) / .86, .06, 1), 6, dt);
      if (s.air < was - .015 && Math.floor(s.t * 25) !== Math.floor((s.t + dt) * 25))
        s.bubbles.push({ x: s.x, y: s.y, age: 0 });
    }
    const scale = Math.max(1, Math.hypot(u.x, u.y));
    const tx = u.x / scale * (60 - 12 * s.air);
    const ty = u.y / scale * 61 + 19 - s.air * 48;
    s.vx = damp(s.vx, tx, 5, dt);
    s.vy = damp(s.vy, ty, 5, dt);
    s.x = clamp(s.x + s.vx * dt, 17, 303);
    s.y = clamp(s.y + s.vy * dt, 45, 154);
    if (Math.hypot(s.vx, s.vy) > 4)
      s.angle = dir(s.vx, s.vy, s.angle);
    for (const b of s.bubbles) { b.age += dt; b.y -= (13 + b.age * 20) * dt; }
    s.bubbles = s.bubbles.filter((b) => b.age < 1.5 && b.y > 36);
  },
  draw(g, s, t) {
    backdrop(g, t, "marsh", 156, false, 6);
    rect(g, 4, 4, 312, 30, "#a9b79b");
    rect(g, 4, 37, 312, 57, "#7ca798");
    for (let x = 5; x < 315; x++) {
      const y = 35 + Math.sin(t * 1.9 + x * .088) * 1.4;
      rect(g, x, y, 1, 1, x % 9 < 5 ? "#c2cfac" : "#acd0b6");
    }
    for (const [i, x] of [19, 51, 102, 171, 264, 293].entries())
      foliage(g, x, 157, 21 + i * 19 % 51, t, "#547c69", "#839e72");
    for (const b of s.bubbles) spread(g, b.x + Math.sin(b.age * 13) * 2, b.y, 1 + b.age, "#b1ccae", 1);
    const [bx, by] = rotated(s, -(4 + s.air * 4), 0);
    spread(g, bx, by, 2 + s.air * 6, "#bed7ad", .87);
    sprite(g, s, t, "#414d40", "#b2a57a", 1);
    hint(g, "R2: DOSA L’ARIA   LASCIA CHE TI PORTI");
  },
});

function eggPoint(egg, t) {
  const sway = Math.sin(t * 2.1 + egg.x * .045) * egg.length ** 1.45 * .020;
  return { x: egg.x + Math.cos(egg.angle) * egg.length + sway,
    y: egg.y + Math.sin(egg.angle) * egg.length };
}

const lacewing = define({
  id: 116, name: "Crisopa", shade: "#87996f", meta: { aim: "STELO", pressure: "LUNGHEZZA", view: side },
  bio: "La crisopa lascia le uova sulla punta di sottili filamenti.",
  experiment: "Inclina il filamento, scegli quanto farlo lungo e posalo. Gli steli più alti oscillano di più al vento.",
  controls: "Stick sinistro / frecce / touch: cammina sul ramo. Stick destro/WASD: orienta. Tieni e dosa R2/X, rilascia per deporre.",
  init: () => ({ x: 92, y: 123, angle: 0, heading: -Math.PI / 2, length: 0, eggs: [] }),
  demo: (t) => ({ x: .38, aim: { x: Math.sin(t * 2), y: -1 }, pressure: t % .71 < .46 ? .2 + (t % 2) * .34 : 0 }),
  step(s, dt, u) {
    s.x = clamp(s.x + 37 * u.x * dt, 21, 293);
    s.y = 126 - s.x * .03;
    if (Math.abs(u.x) > .12) s.angle = u.x < 0 ? Math.PI : 0;
    if (u.aim && Math.hypot(u.aim.x, u.aim.y) > .19)
      s.heading = dir(u.aim.x, Math.min(-.17, u.aim.y), s.heading);
    if (u.down) s.length = Math.max(s.length, 6 + 31 * (u.pressure || .24));
    if (u.release) {
      s.eggs.push({ x: s.x, y: s.y, angle: s.heading, length: Math.max(8, s.length) });
      if (s.eggs.length > 21) s.eggs.shift();
      s.length = 0;
    }
  },
  draw(g, s, t) {
    backdrop(g, t, "bank", 155, true, 7);
    line(g, 10, 128, 307, 119, "#556f4c");
    line(g, 10, 129, 307, 120, "#798956");
    for (const egg of s.eggs) {
      const tip = eggPoint(egg, t);
      line(g, egg.x, egg.y, (egg.x + tip.x) / 2, (egg.y + tip.y) / 2, "#819467");
      line(g, (egg.x + tip.x) / 2, (egg.y + tip.y) / 2, tip.x, tip.y, "#a4b181");
      oval(g, tip.x, tip.y, 2, 1, "#e1d9a8");
    }
    if (s.length) {
      const tip = eggPoint({ x: s.x, y: s.y, length: s.length, angle: s.heading }, t);
      line(g, s.x, s.y, tip.x, tip.y, "#b5c194");
      rect(g, tip.x, tip.y, 1, 1, "#e7dcaa");
    }
    const actor = { ...s, y: s.y - 5 };
    sprite(g, actor, t, "#5c794b", "#bac47f", .84);
    limb(g, actor, 0, -1, -8, -4 + Math.sin(t * 6), "#e0d9b2");
    limb(g, actor, 0, 0, -7, 2 - Math.sin(t * 6), "#d0ce9f");
    hint(g, "DESTRO: ORIENTA   R2: DOSA E RILASCIA");
  },
});

const gravel = [[91, 94, 3], [125, 68, 2], [162, 85, 4], [150, 128, 3], [199, 100, 4], [236, 116, 2], [236, 60, 3], [280, 141, 2]];
const caddis = define({
  id: 117, name: "Larva di tricottero", shade: "#7c8e78", meta: { aim: "LATO", action: "FISSA", tapAction: true },
  bio: "La larva fissa materiali del fondale per costruire un astuccio.",
  experiment: "Raccogli i sassolini sul fondo e fissali su uno dei due lati. La corrente gira l’astuccio dalla parte più pesante.",
  controls: "Stick sinistro / frecce / touch: avvicinati ai sassi per raccoglierli. Stick destro/WASD sceglie il lato, R2/X fissa il sasso.",
  init: () => ({ x: 87, y: 95, angle: .12, helm: 0, carry: null, flank: [[], []], stones: gravel.map(([x, y, mass]) => ({ x, y, mass, taken: 0 })), yaw: 0, aim: { x: 0, y: -1 } }),
  demo: (t) => ({ x: .7, y: Math.sin(t) * .48, aim: { x: 0, y: -1 }, action: Math.floor(t * 5) % 2 === 0 }),
  step(s, dt, u) {
    const current = .24 + Math.sin(s.t * 1.13) * .13;
    if (u.aim && Math.hypot(u.aim.x, u.aim.y) > .18) s.aim = u.aim;
    if (Math.hypot(u.x, u.y) > .13) s.helm = dir(u.x, u.y, s.helm);
    const weight = s.flank.map((a) => a.reduce((n, m) => n + m, 0));
    s.yaw = damp(s.yaw, clamp((weight[1] - weight[0]) * current * .38, -1.05, 1.05), 3, dt);
    acquire(s, dt, clamp(u.x + current * .33, -1, 1), clamp(u.y + s.yaw * .08, -1, 1), 44, 5);
    s.angle = s.helm + s.yaw;
    for (const rock of s.stones) {
      rock.taken = Math.max(0, rock.taken - dt);
      if (!s.carry && rock.taken === 0 && delta(s, rock) < 10) {
        s.carry = rock.mass;
        rock.taken = 18;
      }
    }
    if (u.press && s.carry) {
      const intended = -Math.sin(s.angle) * s.aim.x + Math.cos(s.angle) * s.aim.y;
      const side = Math.abs(intended) < .16 ? (s.aim.x < 0 ? 0 : 1) : Number(intended > 0);
      s.flank[side].push(s.carry);
      if (s.flank[side].length > 5) s.flank[side].shift();
      s.carry = null;
    }
  },
  draw(g, s, t) {
    backdrop(g, t, "marsh", 147, false, 9);
    for (let i = 0; i < 33; i++) {
      const x = 8 + (i * 73 + t * (8 + i % 5)) % 297, y = 20 + i * 37 % 132;
      rect(g, x, y, 3 + i % 12, 1, i % 3 ? "#96b7a3" : "#a8c4a8");
    }
    for (const rock of s.stones) if (!rock.taken) {
      oval(g, rock.x, rock.y, rock.mass + 1, rock.mass, "#677867");
      rect(g, rock.x - 1, rock.y - rock.mass / 2, rock.mass, 1, "#b1b296");
    }
    for (let k = -2; k <= 2; k++) limb(g, s, -8, k, 3, k, k === -2 ? "#9a9075" : "#777861");
    const [headX, headY] = rotated(s, 6, 0);
    sprite(g, { ...s, x: headX, y: headY }, t, "#575a46", "#b9a887", .58);
    for (const [side, weights] of s.flank.entries()) {
      for (const [i, mass] of weights.entries()) {
        const [x, y] = rotated(s, 1 - i * 2, (side ? 1 : -1) * (2.1 + mass * .57));
        disk(g, x, y, Math.ceil(mass / 2), side ? "#9f9780" : "#aeab90");
        rect(g, x, y - 1, 1, 1, "#ccc39d");
      }
    }
    if (s.carry) {
      const [x, y] = rotated(s, 11, 0);
      disk(g, x, y, 2, "#c8bc92");
    }
    hint(g, "RACCOGLI   DESTRO: LATO   R2: FISSA");
  },
});

const leafWidth = 28;
const leafSurface = (s, x) => {
  const d = x - s.leafX;
  const local = Math.max(0, 1 - Math.abs(d - s.bendAt) / 18);
  return s.leafY + d * s.tilt + s.bend * local * local;
};
const onLeaf = (s, x) => Math.abs(x - s.leafX) <= leafWidth - 3;
const footLength = (tuck) => 7.7 - 5.2 * tuck;

function mosquitoArt(ctx, s, t) {
  const facing = s.facing, pitch = s.angle;
  const cos = Math.cos(pitch), sin = Math.sin(pitch);
  const at = (u, v) => [s.x + facing * (cos * u - sin * v), s.y + sin * u + cos * v];
  const edge = (u, v, a, b, ink) => line(ctx, ...at(u, v), ...at(a, b), ink);
  const pixel = (u, v, ink) => rect(ctx, ...at(u, v), 1, 1, ink);
  const dark = "#493e3a", body = "#685745", far = "#71684e";
  const wingPhase = Math.floor(t * 43) % 4;
  const dryWing = !s.perched ? [-6, -2, 1, -3][wingPhase] : -1;
  for (const [j, color] of [[1, "#c2cfab"], [0, "#e0d9b8"]]) {
    const y = dryWing - j * 2;
    edge(-1, -1, -8 + j, y, color);
    edge(-8 + j, y, -10 + j, y + 1, "#9fae96");
    edge(-10 + j, y + 1, -3 + j, y + 2, color);
    if (!s.perched) edge(-6 + j, y, -3, -1, "#a9b79a");
  }

  for (const [side, color] of [[-1, far], [1, dark]]) {
    for (let i = 0; i < 3; i++) {
      const sway = Math.sin(t * (s.perched ? 4 : 12) + i * 1.7 + side) *
        (s.perched ? Math.min(1, Math.abs(s.vx) / 14) : 1);
      const hip = (i - 1) * 2.2;
      const knee = hip + (i - 1) * (1.8 + s.tuck) + side;
      const kneeY = 2.1 + (1 - s.tuck) * 1.8 + side * .25;
      const tip = knee + (i - 1) * (2.6 - s.tuck * .48) - s.tuck * 3.2 + sway;
      const tipX = s.x + tip * facing;
      const tipY = s.perched && onLeaf(s, tipX)
        ? leafSurface(s, tipX)
        : s.y + s.feet + side * .7 + sway * .45;
      edge(hip, .5, knee, kneeY, color);
      line(ctx, ...at(knee, kneeY), tipX, tipY, color);
    }
  }

  edge(-9, 1, 3, 0, dark);
  edge(-7, 0, 0, -1, body);
  for (const i of [-6, -4, -2]) pixel(i, 0, "#a98b69");
  edge(-1, 1, 2, 1, body);
  edge(2, 0, 4, -1, dark);
  pixel(4, -1, "#b47f61");
  edge(4, 0, 9, 2, dark);
  edge(4, -1, 7, -3, far);
}

const mosquito = define({
  id: 118, name: "Zanzara", shade: "#839480", meta: { pressure: "PIEGA LE ZAMPE", view: side },
  bio: "Sei piccola abbastanza da sentire galleggiare una foglia sotto le zampe.",
  experiment: "Scendi spedita con le zampe raccolte; distendile appena prima della foglia per frenare. Un tocco leggero quasi non la muove, un urto fa partire increspature e gocce.",
  controls: "Stick sinistro / frecce / touch: vola. Dosa R2/X per raccogliere le zampe; alleggerisci o rilascia prima del contatto per riaprirle e frenare. Da posata, premi in su per ripartire.",
  init: () => ({
    x: 138, y: 62, angle: 0, facing: 1, vx: 0, vy: 0, tuck: 0, feet: footLength(0),
    leafX: 161, leafY: 117, heave: 0, wobble: 0, tilt: 0, tiltSpeed: 0,
    landing: 0, perched: false, touchFlash: 0, wakes: [], droplets: [], bend: 0, bendAt: 0, bendSpeed: 0,
  }),
  demo: (t) => ({
    x: t < .65 ? .55 : 0,
    y: t < 2.4 ? .61 : -.55,
    pressure: t > .03 && t < .69 ? .83 : 0,
  }),
  step(s, dt, u) {
    const previousX = s.x, previousFoot = s.y + s.feet;
    const previousLeafX = s.leafX, oldSurface = leafSurface(s, previousX);
    s.tuck = damp(s.tuck, u.pressure, 16, dt);
    s.feet = footLength(s.tuck);
    s.wobble += (-22 * s.heave - 3.7 * s.wobble) * dt;
    s.heave = clamp(s.heave + s.wobble * dt, -5, 6);
    s.bendSpeed += (-76 * s.bend - 11 * s.bendSpeed) * dt;
    s.bend = clamp(s.bend + s.bendSpeed * dt, -1.2, 4);
    s.tiltSpeed += (-23 * s.tilt - 4.3 * s.tiltSpeed) * dt;
    s.tilt = clamp(s.tilt + s.tiltSpeed * dt, -.19, .19);
    s.leafX = 161 + Math.sin(s.t * .88) * 3.6;
    s.leafY = 117 + s.heave + Math.sin(s.t * 1.22) * 1.38;
    s.touchFlash = Math.max(0, s.touchFlash - dt);
    for (const wake of s.wakes) wake.age += dt;
    s.wakes = s.wakes.filter((wake) => wake.age < (wake.hard ? 1.15 : .69));
    for (const drop of s.droplets) {
      drop.age += dt;
      drop.x += drop.vx * dt;
      drop.h += drop.vz * dt;
      drop.vz -= 250 * dt;
      if (drop.h <= 0 && drop.vz < 0 && drop.age > .025)
        s.wakes.push({ x: drop.x, y: drop.y, age: .12, hard: false, strength: .10, secondary: true });
    }
    s.droplets = s.droplets.filter((drop) => drop.h > 0 || drop.age <= .025);

    const liftOff = s.perched && u.y < -.17;
    if (liftOff) {
      s.perched = false;
      s.y = leafSurface(s, s.x) - s.feet - 1;
      s.vy = -22;
    }
    const speed = 61 + s.tuck * 26;
    s.vx = damp(s.vx, u.x * (s.perched ? 21 : speed), 11, dt);
    if (Math.abs(s.vx) > 3) s.facing = Math.sign(s.vx);
    s.x = clamp(s.x + s.vx * dt + (s.perched ? s.leafX - previousLeafX : 0), 16, 303);
    s.angle = damp(s.angle, s.perched ? s.tilt * s.facing : u.x * .21 + u.y * .16 + s.tuck * .24, 10, dt);
    const surface = leafSurface(s, s.x);
    if (s.perched) {
      if (onLeaf(s, s.x)) { s.y = surface - s.feet; return; }
      s.perched = false;
    }

    const close = onLeaf(s, s.x) && s.y + s.feet < surface + 1 && s.y + s.feet > surface - 30;
    const descent = u.y > 0 && close ? .58 + s.tuck * .42 : 1;
    const desired = u.y * (54 + s.tuck * 56) * descent;
    s.vy = damp(s.vy, desired, s.tuck < .42 && close ? 14 : 9, dt);
    const y = s.y + s.vy * dt;
    const nextFoot = y + s.feet;
    const wasAbove = previousFoot <= oldSurface + .15;
    if (onLeaf(s, s.x) && wasAbove && !liftOff && s.vy > -5 && nextFoot >= surface) {
      const impact = Math.max(0, s.vy) * (.44 + s.tuck * .93) + Math.abs(s.vx) * .10;
      const arm = (s.x - s.leafX) / leafWidth;
      const hard = impact > 47, strength = clamp(impact / 100, .04, 1);
      const pulse = clamp((impact - 6) / 72, 0, 1) ** 1.45;
      s.wobble += 29 * pulse;
      s.tiltSpeed += arm * 4.7 * pulse;
      s.bendAt = s.x - s.leafX;
      s.bendSpeed += 43 * pulse;
      s.landing = impact;
      s.touchFlash = hard ? .86 : .43;
      s.wakes.push({ x: s.x, y: s.leafY + 5, age: 0, hard, strength });
      if (hard) {
        const count = 4 + Math.round(5 * strength);
        for (let i = 0; i < count; i++) {
          const side = i % 2 ? 1 : -1;
          s.droplets.push({
            x: s.leafX + side * (13 + i * 1.8), y: s.leafY + 5 + i % 3,
            h: 1.6 + i % 3, age: 0,
            vx: side * (23 + i * 2.8) * (.58 + strength * .60),
            vz: (30 + (i * 13) % 26) * (.66 + strength * .80),
          });
        }
      }
      s.y = leafSurface(s, s.x) - s.feet;
      s.vy = 0;
      s.perched = true;
    } else {
      s.y = clamp(y, 15, 151 - s.feet);
      if (s.y !== y && Math.sign(s.y - y) !== Math.sign(s.vy)) s.vy = 0;
    }
  },
  draw(g, s, t) {
    rect(g, 0, 0, 320, 180, "#a5b79b");
    rect(g, 0, 24, 320, 38, "#a0b499");
    rect(g, 0, 62, 320, 35, "#90aa94");
    rect(g, 0, 97, 320, 83, "#749d8e");
    rect(g, 0, 132, 320, 48, "#6b9187");

    for (let i = 0; i < 48; i++) {
      const x = 10 + i * 67 % 303;
      const y = 12 + i * 37 % 80;
      rect(g, x, y, 4 + i % 9, 1, i % 5 === 1 ? "#b3c2a2" : "#a3b69a");
    }
    for (const [i, x] of [15, 39, 67, 93, 204, 230, 257, 280, 300].entries()) {
      const high = 25 + i * 23 % 58;
      foliage(g, x, 98 + i % 9, high, t, i % 4 ? "#819e83" : "#758f74", "#96ac8c");
      for (let k = 0; k < 4; k++)
        rect(g, x + Math.sin(t * .84 + k + i) * 3, 101 + k * 5 + i % 5, 2, 1, "#83a994");
    }
    for (let i = 0; i < 49; i++) {
      const x = 6 + (i * 43 + t * (7 + i % 4)) % 306, y = 99 + i * 17 % 65;
      rect(g, x, y, 3 + i % 13, 1, i % 5 === 1 ? "#a3bea2" : "#83aa98");
      if (i % 7 === 0) rect(g, x - 4, y + 2, 4, 1, "#7ca596");
    }

    const reflection = s.leafY + 4;
    oval(g, s.leafX, reflection + 2, 33, 5, "#648c78");
    oval(g, s.leafX + Math.sin(t) * 2, reflection + 5, 28, 2, "#7da18a");
    for (const wake of s.wakes) {
      if (wake.secondary) {
        if (wake.age < .52) spread(g, wake.x, wake.y, 1 + wake.age * 11, "#8eb3a1", .28);
        continue;
      }
      const r = (wake.hard ? 12 : 4) + wake.age * (15 + 29 * wake.strength);
      const ink = wake.age > .67 ? "#82a897" : wake.hard ? "#d9e3be" : "#91b5a2";
      spread(g, wake.x, wake.y, r, ink, .24);
      if (wake.hard && wake.age > .06) {
        spread(g, wake.x, wake.y + 2, Math.max(5, r - 7), "#a7c3a8", .21);
        if (wake.age < .54) spread(g, wake.x, wake.y + 2, Math.max(4, r - 14), "#86ad98", .19);
      }
    }

    for (let x = -leafWidth; x <= leafWidth; x++) {
      const arch = Math.sqrt(Math.max(0, 1 - (x / leafWidth) ** 2));
      const split = x > 17 ? Math.floor((x - 17) * .24) : 0;
      const head = leafSurface(s, s.leafX + x);
      const depth = 1 + Math.round(6 * arch);
      rect(g, s.leafX + x, head - Math.round(arch * 2) + split, 1, Math.max(1, depth - split), "#617c56");
      if (arch > .2) rect(g, s.leafX + x, head - 1 + split, 1, Math.max(1, depth - 3 - split), "#7e9b65");
      if (x % 5 !== 2 && arch > .52)
        rect(g, s.leafX + x, head - 1, 1, 1, x % 4 ? "#a2b17b" : "#9aae73");
    }
    for (let x = -20; x < 18; x += 2)
      line(g, s.leafX + x, leafSurface(s, s.leafX + x) + 2,
        s.leafX + x + 2, leafSurface(s, s.leafX + x + 2) + 2, "#96a976");
    for (const x of [-14, -5, 4, 12]) {
      const px = s.leafX + x, y = leafSurface(s, px);
      line(g, px, y + 2, px - 3, y + 4, "#6b895b");
    }

    for (const drop of s.droplets) {
      const y = drop.y - drop.h;
      if (drop.vz < 0) rect(g, drop.x - Math.sign(drop.vx), y - 1, 1, 1, "#9ac2ab");
      rect(g, drop.x, y, 1, drop.age < .19 ? 2 : 1, "#e1e9c2");
    }
    mosquitoArt(g, s, t);
    rect(g, 0, 0, 320, 4, "#7c967d");
    rect(g, 0, 176, 320, 4, "#577c72");
    rect(g, 0, 0, 4, 180, "#6f8e79");
    rect(g, 316, 0, 4, 180, "#6f8e79");
    hint(g, s.touchFlash > 0
      ? (s.landing > 47 ? "LA FOGLIA OSCILLA" : "APPOGGIO LEGGERO")
      : s.perched ? "IN SU: DECOLLA" : "R2: RACCOGLI   RILASCIA: DISTENDI E FRENA");
  },
});

const targets = [[.2, .79], [.86, .33], [.59, .54], [.35, .91]];
const plume = define({
  id: 119, name: "Falena piumata", shade: "#7d896f", meta: { dual: true, action: "ALTRA FOGLIA", tapAction: true, view: "Vista frontale" },
  bio: "Le ali strette e frangiate possono confondersi fra foglie e rametti quando la falena è ferma.",
  experiment: "Sistema le due ali separatamente finché le punte coincidono con la sagoma. Non cambia colore: cambia solo il profilo.",
  controls: "Stick sinistro / frecce piega l’ala sinistra; stick destro/WASD piega l’ala destra. Premi R2/X per provare un’altra foglia.",
  init: () => ({ x: 160, y: 103, shape: 0, left: .5, right: .5, match: 0 }),
  demo: (t) => ({ y: Math.sin(t * 1.2), aim: { x: 0, y: Math.cos(t * 1.4) }, action: t > 2.5 && t < 2.6 }),
  step(s, dt, u) {
    const inertia = 6.5;
    s.left = damp(s.left, clamp(s.left + (u.y || u.x * .56) * dt * 13, .08, .96), inertia, dt);
    const right = u.aim?.y || (u.aim?.x || 0) * .56;
    s.right = damp(s.right, clamp(s.right + right * dt * 13, .08, .96), inertia, dt);
    if (u.press) s.shape = (s.shape + 1) % targets.length;
    const [a, b] = targets[s.shape];
    const error = Math.abs(s.left - a) + Math.abs(s.right - b);
    s.match = damp(s.match, clamp(1 - error * 3.8, 0, 1), 6, dt);
  },
  draw(g, s, t) {
    backdrop(g, t, "dusk", 153, true, 12);
    const base = { x: 160, y: 105 };
    liner(g, [[40, 142], [82, 127], [113, 120], [146, 107], [185, 98], [229, 85], [279, 84]], "#69765e");
    const [tl, tr] = targets[s.shape];
    const wing = (fold, direction) => [base.x + direction * (40 - fold * 25), base.y - 7 - fold * 49];
    for (const [i, goal] of [tl, tr].entries()) {
      const d = i ? 1 : -1;
      const [x, y] = wing(goal, d);
      line(g, base.x, base.y, x, y, "#52685a");
      for (let j = 0; j < 11; j++) {
        const f = j / 12;
        const root = base.x + (x - base.x) * f;
        const end = base.y + (y - base.y) * f;
        const w = 5 * Math.sin(f * Math.PI) + 2;
        line(g, root - w, end, root + w, end - 3, "#5e735e");
      }
      rect(g, x - 1, y - 1, 2, 2, "#97a47a");
    }
    for (const [i, value] of [s.left, s.right].entries()) {
      const d = i ? 1 : -1;
      const [x, y] = wing(value, d);
      line(g, base.x, base.y, x, y, "#929779");
      for (let j = 0; j < 14; j++) {
        const f = j / 14;
        const root = base.x + (x - base.x) * f;
        const end = base.y + (y - base.y) * f;
        const width = Math.sin(f * Math.PI) * (3 + j % 3);
        line(g, root - width, end + 1, root + width, end - 2, j % 2 ? "#858d71" : "#7e876c");
      }
    }
    oval(g, 160, 104, 3, 6, "#74745e");
    line(g, 159, 100, 155, 94, "#a39c7c");
    line(g, 161, 100, 165, 94, "#a39c7c");
    hint(g, s.match > .84 ? "IL PROFILO COMBACIA" : "DUE LEVETTE, DUE ALI   R2: ALTRA FOGLIA");
  },
});

export const entries = [
  cicada, ladybug, scorpionfly, clayWasp, bumblebee, divingBeetle, lacewing, caddis, mosquito, plume,
];
