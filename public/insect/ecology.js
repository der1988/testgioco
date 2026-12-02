import { bug, disk, line, pigments, rect } from "./art.js";

const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const blooms = [
  { x: 63, y: 58 },
  { x: 235, y: 58 },
  { x: 158, y: 129 },
];
const rocks = [
  { x: 119, y: 65, r: 17 },
  { x: 210, y: 122, r: 21 },
];
const home = { x: 38, y: 138 },
  food = { x: 270, y: 47 };
const reeds = [
  { x: 98, y: 105 },
  { x: 243, y: 76 },
];
const spring = (obj, target, amount) => {
  obj.x += (target.x - obj.x) * amount;
  obj.y += (target.y - obj.y) * amount;
};

const patrols = [
  [
    [63, 135],
    [82, 112],
    [85, 78],
    [71, 57],
    [49, 81],
    [39, 113],
  ],
  [
    [71, 148],
    [146, 146],
    [247, 151],
    [278, 116],
    [276, 69],
    [228, 67],
    [171, 97],
    [82, 103],
  ],
  [
    [68, 108],
    [86, 42],
    [156, 39],
    [213, 55],
    [181, 83],
    [147, 109],
    [98, 138],
  ],
].map((points) => [home, ...points.map(([x, y]) => ({ x, y }))]);

export function antColony() {
  return Array.from({ length: 7 }, (_, index) => {
    const patrol = patrols[index % patrols.length];
    const start = index < 3 ? 0 : (index * 2) % patrol.length;
    return {
      ...patrol[start],
      patrol,
      next: (start + 1) % patrol.length,
      pace: 20 + index * 2.8,
      phase: index * 0.53,
      angle: 0,
      route: null,
      i: 0,
    };
  });
}

export function advanceAnts(ants, trail, dt) {
  const first = trail[0],
    last = trail.at(-1);
  const connected =
    first &&
    gap(first, home) < 22 &&
    gap(last, food) < 20 &&
    trail.every(
      (point, index) => index === 0 || gap(point, trail[index - 1]) < 13,
    );
  let delivered = 0;
  for (const ant of ants) {
    if (!ant.route && connected && gap(ant, home) < 6) {
      ant.route = [home, ...trail, food, ...[...trail].reverse(), home];
      ant.i = 0;
    }
    const target = ant.route ? ant.route[ant.i] : ant.patrol[ant.next];
    const distance = gap(ant, target);
    if (distance > 0.5)
      ant.angle = Math.atan2(target.y - ant.y, target.x - ant.x);
    const step = dt * (ant.route ? 53 : ant.pace);
    if (distance > step) {
      spring(ant, target, step / distance);
      continue;
    }
    ant.x = target.x;
    ant.y = target.y;
    if (!ant.route) ant.next = (ant.next + 1) % ant.patrol.length;
    else if (++ant.i === ant.route.length) {
      ant.route = null;
      ant.next = 1;
      delivered++;
    }
  }
  return delivered;
}

export function ecology(kind) {
  let energy = 1,
    visits = 0,
    broadcast = [],
    pit = { x: 156, y: 101, depth: 0 },
    shell = 0;
  let prey = { x: 55, y: 105 };
  const dust = Array.from({ length: 16 }, (_, i) => ({
    x: 40 + ((i * 29) % 235),
    y: 52 + ((i * 33) % 92),
    vx: 0,
    vy: 0,
  }));
  return {
    get energy() {
      return energy;
    },
    step(g, s, input, t, dt, previous, old, sound) {
      const { x, y, fire } = input;
      const [ink, shade, middle, light] = pigments[kind];
      if (kind === 1) {
        for (const [x, y, w] of [
          [45, 120, 65],
          [125, 75, 65],
          [225, 115, 55],
        ]) {
          rect(g, x, y, w, 1, light);
          for (let n = x + 7; n < x + w; n += 8)
            line(g, n, y + 5, n + 2, y + 2, middle);
        }
        if (!s.ground) {
          s.vx += x * 28 * dt;
          if (Math.hypot(s.vx, s.vy) > 140)
            rect(g, s.x - s.vx * 0.036, s.y - s.vy * 0.036, 3, 2, middle);
        }
      }
      if (kind === 2) {
        const near = blooms.some((b) => gap(s, b) < 19);
        energy = Math.max(
          0,
          Math.min(
            1,
            energy + dt * (fire && !near ? -0.28 : near ? 0.7 : 0.09),
          ),
        );
        blooms.forEach((b, j) => {
          const lit = gap(s, b) < 20 + s.light * 70 * energy;
          line(g, b.x, b.y + 12, b.x, b.y, lit ? middle : shade);
          disk(g, b.x, b.y, 5, lit ? light : shade);
          if (lit) rect(g, b.x - 1, b.y - 1, 2, 2, ink);
        });
        rect(g, 14, 13, 38 * energy, 2, light);
      }
      if (kind === 3) {
        for (const rock of rocks) {
          disk(g, rock.x + 2, rock.y + 2, rock.r, ink);
          disk(g, rock.x, rock.y, rock.r, middle);
          line(g, rock.x - 8, rock.y - 4, rock.x + 3, rock.y - 8, light);
          if (gap(s, rock) < rock.r + 4) {
            s.x = old.x;
            s.y = old.y;
          }
        }
        disk(g, home.x, home.y, 10, shade);
        disk(g, home.x, home.y, 5, ink);
        disk(g, food.x, food.y, 7, light);
        const harvest = advanceAnts(s.followers, s.trail, dt);
        if (harvest) sound?.("delivery");
        visits += harvest;
        for (const ant of s.followers)
          bug(g, ant.x, ant.y, 3, t + ant.phase, ant.angle);
        for (let i = 0; i < Math.min(12, visits); i++)
          rect(g, home.x - 9 + i * 2, home.y + 12, 1, 2, light);
      }
      if (kind === 4) {
        const b = s.ball;
        disk(g, 273, 143, 12, shade);
        disk(g, 273, 143, 8, ink);
        if (b.r >= 17 && gap(b, { x: 273, y: 143 }) < 13) {
          shell++;
          sound?.("delivery");
          b.r = 8;
          b.x = 75;
          b.y = 130;
          b.vx = b.vy = 0;
          s.bits = dust.map((p) => ({ x: p.x, y: p.y }));
        }
        const spin = (b.x + b.y) / 9;
        disk(
          g,
          b.x + Math.cos(spin) * b.r * 0.53,
          b.y + Math.sin(spin) * b.r * 0.53,
          2,
          light,
        );
        for (let i = 0; i < Math.min(10, shell); i++)
          rect(g, 257 + i * 3, 157, 2, 2, light);
      }
      if (kind === 5) {
        const scout = {
          x: 160 + Math.cos(t * 1.1) * 124,
          y: 91 + Math.sin(t * 1.4) * 53,
        };
        const camouflaged = g.globalAlpha < 1;
        g.globalAlpha = 1;
        disk(g, scout.x, scout.y, 12, camouflaged ? shade : middle);
        disk(g, scout.x, scout.y, 3, ink);
        if (gap(s, scout) < 20 && !camouflaged) spring(s, old, 1);
        if (camouflaged && !s.camouflaged) sound?.("delivery");
        s.camouflaged = camouflaged;
        if (camouflaged) g.globalAlpha = 0.35;
      }
      if (kind === 6) {
        if (fire) energy = Math.max(0, energy - dt * 0.24);
        else energy = Math.min(1, energy + dt * 0.17);
        for (const grain of dust) {
          for (const p of s.particles)
            if (gap(p, grain) < 6) {
              grain.vx += p.vx * dt * 4;
              grain.vy += p.vy * dt * 4;
            }
          grain.x = Math.max(15, Math.min(305, grain.x + grain.vx * dt));
          grain.y = Math.max(20, Math.min(160, grain.y + grain.vy * dt));
          grain.vx *= Math.exp(-dt * 3);
          grain.vy *= Math.exp(-dt * 3);
          rect(g, grain.x, grain.y, 3, 2, middle);
        }
        rect(g, 14, 17, 45 * energy, 2, light);
      }
      if (kind === 7) {
        if (!fire && previous && s.trail.length > 2) {
          broadcast = s.trail.map((q) => ({ ...q }));
          s.followers.forEach((f) => {
            f.i = 0;
          });
        }
        if (fire && !previous) s.trail = [];
        for (const b of blooms) {
          disk(g, b.x, b.y, 8, middle);
          disk(g, b.x, b.y, 3, light);
        }
        for (const f of s.followers) {
          const waypoint = broadcast[f.i];
          if (waypoint) {
            spring(f, waypoint, Math.min(1, dt * 4));
            if (gap(f, waypoint) < 3) f.i++;
          }
          bug(g, f.x, f.y, 7, t);
        }
      }
      if (kind === 8) {
        if (fire) {
          if (gap(s, pit) > 26) {
            pit = { x: s.x, y: s.y, depth: 0 };
          }
          pit.depth = Math.min(28, pit.depth + dt * 21);
        }
        for (let r = pit.depth; r > 4; r -= 6)
          disk(g, pit.x, pit.y, r, r % 12 < 6 ? shade : middle);
        prey.x += dt * 17;
        if (gap(prey, pit) < pit.depth) spring(prey, pit, dt * 2);
        if (prey.x > 309 || (pit.depth > 6 && gap(prey, pit) < 4)) {
          if (prey.x <= 309) sound?.("caught");
          prey = { x: 17, y: 50 + ((visits * 31) % 110) };
          visits++;
        }
        bug(g, prey.x, prey.y, 3, t);
      }
      if (kind === 9) {
        for (const reed of reeds) {
          line(g, reed.x, reed.y + 13, reed.x - 4, reed.y - 8, middle);
          line(g, reed.x, reed.y + 13, reed.x + 6, reed.y - 11, light);
          if (gap(s, reed) < 13) {
            s.vx *= Math.exp(-dt * 6);
            s.vy *= Math.exp(-dt * 6);
          }
        }
        if (!x && !y && fire && !previous) {
          s.vx += Math.cos(s.a) * 88;
          s.vy += Math.sin(s.a) * 88;
        }
      }
    },
  };
}
