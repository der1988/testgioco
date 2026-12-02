import {
  aimMarker,
  type Cartridge,
  arena,
  ball,
  clamp,
  distance,
  enclosure,
  integrate,
  paintBall,
  levelOf,
  species,
} from "../kit";
const p = ["#192126", "#30454b", "#67818b", "#8daea1", "#e5dfad"] as const;
export const pendulum: Cartridge = {
  name: "PENDULUM",
  controls: "A  SHORTEN   DOWN  EXTEND   S  DROP",
  goal: "SWING OR DETACH TO HIT EVERY TARGET",
  palette: p,
  preview(d, t) {
    const a = Math.sin(t * 3),
      x = 30 + Math.sin(a) * 15,
      y = 6 + Math.cos(a) * 22;
    d.line(30, 6, x, y, p[3]);
    d.disk(x, y, 4, p[4]);
  },
  create(fx) {
    const anchors = [
      { x: 68, y: 41 },
      { x: 160, y: 37 },
      { x: 251, y: 44 },
    ];
    const targets = Array.from({ length: 30 }, (_, j) => ({
      x: 24 + (j % 10) * 30,
      y: 84 + Math.floor(j / 10) * 31 + Math.sin(j) * 7,
      alive: true,
    }));
    let anchor = anchors[1],
      b = ball(160, 93, 6),
      angle = -0.86,
      angular = 1.25,
      len = 69,
      level = 1,
      hits = 0,
      combo = 0,
      time = 0,
      free = false,
      cool = 0;
    let result: "win" | "lose" | undefined;
    return {
      step(dt, i) {
        time += dt;
        cool = Math.max(0, cool - dt);
        if (!free) {
          const old = len;
          len = clamp(
            len +
              dt *
                (i.held("a") ? -67 * (i.power ?? 1) : i.held("down") ? 66 : 0),
            25,
            125,
          );
          angular *= 1 + ((old - len) / Math.max(1, len)) * 0.35;
          angular +=
            ((-Math.sin(angle) * 230) / len + Math.cos(time * 1.5) * 0.34) * dt;
          angle = clamp(angle + angular * dt, -1.6, 1.6);
          if (angle === -1.6 || angle === 1.6) angular *= -0.72;
          b.x = anchor.x + Math.sin(angle) * len;
          b.y = anchor.y + Math.cos(angle) * len;
          b.vx = Math.cos(angle) * len * angular;
          b.vy = -Math.sin(angle) * len * angular;
          if (i.pressed("s")) {
            free = true;
            cool = 0.25;
            fx.sound("metal");
          }
        } else {
          integrate(b, dt, 111);
          enclosure(b, false);
          if (!cool) {
            const next = anchors.find(
              (a) => distance(a, b) < 77 && b.y > a.y + 10,
            );
            if (next && (b.vy < 0 || i.held("a"))) {
              anchor = next;
              len = clamp(distance(anchor, b), 25, 125);
              angle = Math.atan2(b.x - anchor.x, b.y - anchor.y);
              angular = (b.vx * Math.cos(angle) - b.vy * Math.sin(angle)) / len;
              free = false;
              fx.sound("bounce");
            }
          }
          if (b.y > 178) {
            free = false;
            anchor = anchors[(anchors.indexOf(anchor) + 1) % 3];
            angle = -0.7;
            angular = 1.4;
            len = 67;
            combo = 0;
            fx.sound("lose");
          }
        }
        for (const t of targets)
          if (t.alive && distance(b, t) < b.r + 8 + level * 0.32) {
            t.alive = false;
            hits++;
            combo++;
            fx.effect(t.x, t.y, p[3], "break", 2);
          }
        const n = levelOf(hits, 3);
        if (n > level) {
          level = n;
          b.r = 6 + level * 0.55;
          fx.sound("power", n);
        }
        if (hits === targets.length) result = "win";
        else if (time > 100) result = "lose";
      },
      draw(d) {
        arena(d, p, time);
        for (const a of anchors) {
          d.disk(a.x, a.y, 4, p[3]);
          d.rect(a.x - 1, a.y - 1, 3, 3, p[0]);
        }
        for (const t of targets)
          if (t.alive) {
            d.ring(t.x, t.y, 5, p[2]);
            d.rect(t.x - 1, t.y - 1, 3, 3, p[4]);
          }
        if (!free) d.line(anchor.x, anchor.y, b.x, b.y, p[3]);
        if (!free && Math.hypot(b.vx, b.vy) > 9) {
          const velocity = Math.hypot(b.vx, b.vy);
          aimMarker(
            d,
            clamp(b.x + (b.vx * 16) / velocity, 11, 308),
            clamp(b.y + (b.vy * 16) / velocity, 28, 168),
            p[4],
            p[0],
          );
        }
        paintBall(d, b, species(level));
      },
      hud: () => `TARGETS ${30 - hits}  MASS ${level}  CHAIN ${combo}`,
      score: () => hits * 100 + combo,
      outcome: () => result,
      level: () => level,
    };
  },
};
