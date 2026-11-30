import {
  type Cartridge,
  arena,
  ball,
  block,
  clamp,
  distance,
  grid,
  levelOf,
  move,
  paintBlocks,
  species,
} from "../kit";
const p = ["#151e26", "#293e4d", "#608099", "#809cce", "#e6e2aa"] as const;
export const echo: Cartridge = {
  name: "ECHO",
  controls: "ARROWS  MOVE   A  PULSE",
  goal: "BREAK THE FIELD WITH REFLECTED WAVES",
  palette: p,
  preview(d, t) {
    d.disk(30, 17, 3, p[4]);
    d.ring(30, 17, 4 + (t % 1) * 12, p[3]);
    d.rect(46, 12, 3, 8, p[2]);
  },
  create(fx) {
    const targets = grid(5, 12, (r, c) =>
      block(
        17 + c * 24,
        40 + r * 25,
        13,
        7,
        (r + c) % 3,
        (r + c) % 4 === 0 ? 3 : 1,
      ),
    );
    const b = ball(160, 101, 4);
    let waves: {
      x: number;
      y: number;
      r: number;
      power: number;
      duration: number;
      seen: Uint8Array;
      paths: { x: number; y: number }[];
    }[] = [];
    let time = 0,
      charge = 1,
      level = 1,
      count = 0;
    let result: "win" | "lose" | undefined;
    return {
      step(dt, i) {
        time += dt;
        move(b, i, dt, 99);
        charge = Math.min(1, charge + dt * 0.92);
        if (i.pressed("a") && charge >= 0.3) {
          const power = (charge + level * 0.2) * (i.power ?? 1);
          charge = 0;
          waves.push({
            x: b.x,
            y: b.y,
            r: 1,
            power,
            duration: 59 + level * 7,
            seen: new Uint8Array(targets.length),
            paths: [
              { x: b.x, y: b.y },
              { x: 20 - b.x, y: b.y },
              { x: 620 - b.x, y: b.y },
              { x: b.x, y: 54 - b.y },
              { x: b.x, y: 336 - b.y },
            ],
          });
          fx.sound("metal", level);
        }
        for (const wave of waves) {
          const old = wave.r;
          wave.r += dt * 112;
          for (let j = 0; j < targets.length; j++) {
            const target = targets[j];
            if (target.hp <= 0) continue;
            const point = {
              x: target.x + target.w / 2,
              y: target.y + target.h / 2,
            };
            let wavesHere = 0;
            for (const [id, path] of wave.paths.entries()) {
              const flag = 1 << id;
              if (wave.seen[j] & flag) continue;
              const length = distance(path, point);
              if (length < old || length > wave.r + 5) continue;
              wave.seen[j] |= flag;
              wavesHere++;
            }
            if (!wavesHere) continue;
            const interference =
              wavesHere > 1 ||
              waves.some(
                (other) =>
                  other !== wave &&
                  other.paths.some(
                    (path) => Math.abs(distance(path, point) - other.r) < 10,
                  ),
              );
            target.hp -= interference || wave.power > 1.9 ? 2 : 1;
            if (target.hp <= 0) {
              count++;
              fx.effect(point.x, point.y, p[3], "break");
            }
          }
        }
        waves = waves.filter((w) => w.r < w.duration).slice(-8);
        const n = levelOf(count, 6);
        if (n > level) {
          level = n;
          fx.sound("power", n);
        }
        if (count === targets.length) result = "win";
        else if (time > 95) result = "lose";
      },
      draw(d) {
        arena(d, p, time);
        paintBlocks(d, targets, p);
        for (const wave of waves) {
          d.c.save();
          d.c.beginPath();
          d.c.rect(10, 27, 301, 142);
          d.c.clip();
          d.ring(wave.x, wave.y, wave.r, p[3]);
          if (wave.r > wave.x - 10) d.ring(20 - wave.x, wave.y, wave.r, p[2]);
          if (wave.r > 310 - wave.x) d.ring(620 - wave.x, wave.y, wave.r, p[2]);
          if (wave.r > wave.y - 27) d.ring(wave.x, 54 - wave.y, wave.r, p[2]);
          if (wave.r > 168 - wave.y) d.ring(wave.x, 336 - wave.y, wave.r, p[2]);
          d.c.restore();
        }
        d.disk(b.x, b.y, b.r, species(level));
      },
      hud: () =>
        `CHARGE ${Math.floor(clamp(charge, 0, 1) * 100)}%  LEFT ${targets.length - count}`,
      score: () => count * 100,
      outcome: () => result,
      level: () => level,
    };
  },
};
