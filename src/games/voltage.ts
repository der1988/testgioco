import {
  aimMarker,
  type Cartridge,
  arena,
  distance,
  levelOf,
  species,
} from "../kit";
const p = ["#14242a", "#294550", "#527a89", "#67bfad", "#e6ef9d"] as const;
export const voltage: Cartridge = {
  name: "VOLTAGE",
  controls: "A  FIRE THE SPARK",
  goal: "ENERGIZE ALL CIRCUIT NODES",
  palette: p,
  preview(d, t) {
    d.disk(17, 22, 3, p[3]);
    d.disk(45, 11, 3, p[3]);
    d.line(17, 22, 30, 13, p[2]);
    d.rect(17 + (t % 1) * 28, 22 - (t % 1) * 11, 3, 3, p[4]);
  },
  create(fx) {
    const nodes = Array.from({ length: 20 }, (_, j) => ({
      x: 28 + (j % 5) * 65,
      y: 42 + Math.floor(j / 5) * 36,
      lit: j === 6,
    }));
    let arcs: {
      from: (typeof nodes)[number];
      to: (typeof nodes)[number];
      until: number;
    }[] = [];
    let origin = nodes[6],
      spark = { x: origin.x, y: origin.y },
      vx = 0,
      vy = 0,
      fired = false,
      angle = 0,
      time = 0,
      combo = 0,
      level = 1,
      energized = 1;
    let result: "win" | "lose" | undefined;
    return {
      step(dt, i) {
        time += dt;
        if (arcs.length) arcs = arcs.filter((arc) => arc.until > time);
        angle += dt * (level > 4 ? 2.7 : 2.15);
        if (!fired) {
          spark.x = origin.x + Math.cos(angle) * 11;
          spark.y = origin.y + Math.sin(angle) * 11;
          if (i.pressed("a")) {
            fired = true;
            const speed = 173 * (i.power ?? 1);
            vx = Math.cos(angle) * speed;
            vy = Math.sin(angle) * speed;
            fx.sound("metal", level);
          }
        } else {
          spark.x += vx * dt;
          spark.y += vy * dt;
          const next = nodes.find(
            (n) => n !== origin && distance(n, spark) < 8 + level * 0.5,
          );
          if (next) {
            fired = false;
            arcs.push({ from: origin, to: next, until: time + 0.18 });
            origin = next;
            if (!next.lit) {
              next.lit = true;
              energized++;
              combo++;
              fx.effect(next.x, next.y, p[4], "power", 2);
              if (combo % 3 === 0) fx.sound("combo", level);
            }
            if (level > 5)
              for (const node of nodes)
                if (!node.lit && distance(node, next) < 25 + (level - 5) * 7) {
                  node.lit = true;
                  energized++;
                  arcs.push({ from: next, to: node, until: time + 0.24 });
                  fx.effect(node.x, node.y, p[3], "metal");
                }
          } else if (
            spark.x < 9 ||
            spark.x > 311 ||
            spark.y < 28 ||
            spark.y > 169
          ) {
            fired = false;
            combo = 0;
            fx.sound("lose");
          }
        }
        level = levelOf(energized - 1, 2);
        if (energized === nodes.length) result = "win";
        else if (time > 95) result = "lose";
      },
      draw(d) {
        arena(d, p, time);
        for (let j = 0; j < nodes.length; j++) {
          const n = nodes[j];
          if (j % 5 !== 4) d.line(n.x, n.y, nodes[j + 1].x, n.y, p[1]);
          if (j < 15) d.line(n.x, n.y, n.x, nodes[j + 5].y, p[1]);
          d.disk(n.x, n.y, 4, n.lit ? p[3] : p[2]);
          d.rect(n.x - 1, n.y - 1, 2, 2, p[0]);
        }
        for (const { from, to } of arcs) {
          let previous = from;
          for (let j = 1; j <= 5; j++) {
            const fraction = j / 5;
            const point = {
              ...from,
              x: from.x + (to.x - from.x) * fraction,
              y:
                from.y +
                (to.y - from.y) * fraction +
                (j < 5 ? Math.sin(time * 73 + j * 2.4) * 5 : 0),
            };
            d.line(
              previous.x,
              previous.y,
              point.x,
              point.y,
              j % 2 ? p[4] : p[3],
            );
            previous = point;
          }
        }
        const a = fired ? vx / 173 : Math.cos(angle),
          b = fired ? vy / 173 : Math.sin(angle);
        d.line(
          spark.x,
          spark.y,
          spark.x + a * (fired ? -12 : 18),
          spark.y + b * (fired ? -12 : 18),
          p[3],
        );
        if (!fired)
          aimMarker(d, spark.x + a * 18, spark.y + b * 18, p[4], p[0]);
        d.disk(spark.x, spark.y, 2 + level * 0.25, species(level));
      },
      hud: () => `NODES ${energized}/20  COMBO ${combo}`,
      score: () => energized * 100 + combo,
      outcome: () => result,
      level: () => level,
    };
  },
};
