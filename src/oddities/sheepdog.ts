import { ball, block, clamp, hit, type Ball, type Point } from "../kit";
import { session } from "../experiments/common";
import { odd } from "./common";

const entrance = { x: 239, y: 106 };
const fence = [
  block(240, 61, 62, 3),
  block(240, 148, 62, 3),
  block(300, 61, 3, 90),
  block(240, 61, 3, 25),
  block(240, 126, 3, 25),
];
const count = 9;
const dogColor = "#d49a68";
const grass = [
  [27, 51],
  [54, 83],
  [91, 45],
  [114, 151],
  [157, 57],
  [173, 144],
  [195, 79],
  [220, 153],
  [273, 42],
  [283, 159],
];

type Sheep = Ball & { phase: number; sheltered: boolean };

function walk(animal: Ball, dt: number) {
  const x = animal.x;
  const y = animal.y;
  animal.x = clamp(x + animal.vx * dt, 15 + animal.r, 305 - animal.r);
  if (fence.some((post) => hit(animal, post))) {
    animal.x = x;
    animal.vx = 0;
  }
  animal.y = clamp(y + animal.vy * dt, 31 + animal.r, 164 - animal.r);
  if (fence.some((post) => hit(animal, post))) {
    animal.y = y;
    animal.vy = 0;
  }
}

export const sheepdog = odd(
  "SHEEPDOG",
  "ARROWS DOG   A BARK",
  "GUIDE ALL NINE SHEEP INTO THE OPEN PEN",
  3,
  (fx, p) => {
    const dog = ball(74, 110, 4);
    const flock: Sheep[] = Array.from({ length: count }, (_, j) => ({
      ...ball(105 + (j % 3) * 18, 86 + Math.floor(j / 3) * 18 + (j % 2) * 5, 4),
      phase: j * 2.399,
      sheltered: false,
    }));
    let home = 0,
      bark = 0,
      heading = 0,
      barks = 0,
      panic = 0;
    return session(p, 90, {
      step(dt, input, time) {
        const alpha = 1 - Math.exp(-dt * 9);
        const speed = input.x && input.y ? 105 * Math.SQRT1_2 : 105;
        dog.vx += (input.x * speed - dog.vx) * alpha;
        dog.vy += (input.y * speed - dog.vy) * alpha;
        if (Math.hypot(dog.vx, dog.vy) > 4)
          heading = Math.atan2(dog.vy, dog.vx);
        walk(dog, dt);

        bark = Math.max(0, bark - dt);
        if (input.pressed("a") && bark === 0) {
          bark = 0.65;
          barks++;
          fx.sound("bounce");
        }
        const useBark = bark > 0.34;
        const moving = Math.hypot(dog.vx, dog.vy);
        const influence = (useBark ? 79 : 57) * (input.power ?? 1);
        panic = 0;

        // Flock forces are evaluated from a snapshot so sheep react simultaneously.
        const snapshot = flock.map((sheep) => ({ ...sheep }));
        for (const [index, sheep] of flock.entries()) {
          const original = snapshot[index];
          const dx = sheep.x - dog.x,
            dy = sheep.y - dog.y;
          const gap = Math.max(1, Math.hypot(dx, dy));
          let vx = Math.cos(time * 0.7 + sheep.phase) * 5;
          let vy = Math.sin(time * 0.8 + sheep.phase) * 5;
          let near = 0;
          for (const other of snapshot) {
            if (other === original || other.sheltered !== sheep.sheltered)
              continue;
            const x = other.x - sheep.x,
              y = other.y - sheep.y;
            const distance = Math.hypot(x, y);
            if (distance < 54 && distance > 0.001) {
              near++;
              vx += x * 0.27 + other.vx * 0.1;
              vy += y * 0.27 + other.vy * 0.1;
              if (distance < 13) {
                vx -= (x / distance) * (13 - distance) * 2.3;
                vy -= (y / distance) * (13 - distance) * 2.3;
              }
            }
          }
          if (near > 3) {
            vx *= 3 / near;
            vy *= 3 / near;
          }

          if (sheep.sheltered) {
            const paddock: Point = {
              x: 254 + (index % 3) * 16,
              y: 83 + Math.floor(index / 3) * 22,
            };
            vx += (paddock.x - sheep.x) * 0.9;
            vy += (paddock.y - sheep.y) * 0.9;
          } else {
            if (gap < influence) {
              const scattered = gap < 22 && moving > 73;
              const force =
                (1 - gap / influence) * (scattered || useBark ? 128 : 86);
              const scatter = scattered ? Math.sin(sheep.phase * 4) * 18 : 0;
              vx += (dx / gap) * force - (dy / gap) * scatter;
              vy += (dy / gap) * force + (dx / gap) * scatter;
              if (scattered) panic++;
            }

            // Close to the mouth they line up with the gap, rather than press into a fencepost.
            if (sheep.x > 207 && sheep.x < 248) {
              const linedUp = Math.abs(sheep.y - entrance.y) < 15;
              vy += clamp((entrance.y - sheep.y) * 1.6, -42, 42);
              if (linedUp) vx += 29;
              else vx = Math.min(vx, 7);
            }
          }
          const max = sheep.sheltered ? 17 : 61;
          const norm = Math.max(1, Math.hypot(vx, vy) / max);
          sheep.vx += (vx / norm - sheep.vx) * alpha * 0.57;
          sheep.vy += (vy / norm - sheep.vy) * alpha * 0.57;
          walk(sheep, dt);
          if (
            !sheep.sheltered &&
            sheep.x > 249 &&
            sheep.y > 68 &&
            sheep.y < 145
          ) {
            sheep.sheltered = true;
            home++;
            fx.effect(sheep.x, sheep.y, p[3], "power");
          }
        }
      },
      draw(d, time) {
        for (const [x, y] of grass) {
          d.rect(x, y - 1, 1, 3, p[2]);
          d.rect(x - 2, y, 1, 2, p[1]);
          d.rect(x + 2, y + 1, 1, 1, p[2]);
        }
        d.rect(244, 65, 56, 83, p[1]);
        d.rect(240, 87, 1, 38, p[3]);
        d.text("PEN", 272, 54, p[3], 1, "center");
        for (const post of fence) {
          d.rect(post.x + 1, post.y + 2, post.w, post.h, "#10231a");
          d.rect(post.x, post.y, post.w, post.h, "#9f8358");
          d.rect(post.x, post.y, post.w, 1, "#cdb37f");
        }
        for (const sheep of flock) {
          const step =
            Math.hypot(sheep.vx, sheep.vy) > 6
              ? Math.sign(Math.sin(time * 14 + sheep.phase))
              : 0;
          d.rect(sheep.x - 3, sheep.y + 3, 7, 2, "#10231a");
          d.rect(sheep.x - 2, sheep.y + 2, 1, 2 + step, p[2]);
          d.rect(sheep.x + 1, sheep.y + 2, 1, 2 - step, p[2]);
          d.disk(sheep.x, sheep.y, 4, p[4]);
          d.disk(sheep.x + Math.sign(sheep.vx || 1) * 4, sheep.y, 2, "#5b5547");
        }
        if (bark > 0.34) d.ring(dog.x, dog.y, 12 + (0.65 - bark) * 79, p[3]);
        const ux = Math.cos(heading),
          uy = Math.sin(heading);
        d.line(
          dog.x - ux * 3,
          dog.y - uy * 3,
          dog.x - ux * 8,
          dog.y - uy * 8,
          dogColor,
        );
        d.disk(dog.x, dog.y, 4, dogColor);
        d.rect(dog.x - 2, dog.y - 1, 4, 2, "#644535");
        d.disk(dog.x + ux * 4, dog.y + uy * 4, 2, "#f9dcac");
        d.rect(dog.x + ux * 6, dog.y + uy * 6, 1, 1, "#251c1b");
      },
      hud: () =>
        `IN PEN ${home}/${count}  ${panic ? "FLOCK SCATTERING" : "FLOCK CALM"}`,
      score: () => Math.max(0, home * 200 - Math.min(80, barks * 5)),
      win: () => home === count,
    });
  },
  (d, t, p) => {
    d.line(36, 8, 52, 8, "#cdb37f", 2);
    d.line(52, 8, 52, 27, "#cdb37f", 2);
    d.line(36, 27, 52, 27, "#cdb37f", 2);
    const x = 25 + Math.sin(t * 3) * 6;
    d.disk(x + 8, 14, 3, p[4]);
    d.disk(x + 14, 20, 3, p[4]);
    d.disk(x, 23, 3, p[4]);
    d.disk(x - 10, 18, 3, dogColor);
  },
);
