import { ball, clamp, distance, paintBall, rand } from "../kit";
import { palette, prototype, session } from "./common";

function rig(kind: number, name: string, controls: string, goal: string) {
  const p = palette(kind);
  return prototype(
    name,
    controls,
    goal,
    p,
    (fx) => {
      const anchor = { x: 160, y: 80 },
        load = ball(160, 110, 4),
        twin = ball(160, 50, 4);
      const hoops = Array.from({ length: 9 }, (_, i) =>
        kind === 3
          ? {
              x: 160 + Math.sin(i * 1.21) * 32,
              y: 90.5 + Math.cos(i * 1.21) * 32,
              r: 12,
            }
          : {
              x: 44 + ((i * 73) % 226),
              y: 48 + ((i * 37) % 86),
              r: 9 + (i % 3) * 2,
            },
      );
      let id = 0,
        len = 29,
        theta = 0,
        omega = 0,
        tilt = 0,
        position = 18,
        fall = 0,
        air = 0,
        matched = 0,
        cool = 0,
        lengthShift = 0;
      return session(p, 75, {
        step(dt, i, t) {
          const power = i.power ?? 1;
          cool = Math.max(0, cool - dt);
          if (kind === 1) {
            const wind = Math.sin(t * 1.75) * 0.48 + Math.sin(t * 4.2) * 0.32;
            tilt += dt * (wind + i.x * 2.1 * power + tilt * 0.72);
            if (i.held("a")) tilt *= Math.exp(-2.9 * dt);
            position +=
              Math.max(0.2, 1 - Math.abs(tilt)) * (i.held("a") ? 13 : 28) * dt;
            fall = Math.abs(tilt) > 1.04 ? fall + dt : Math.max(0, fall - dt);
            id = Math.floor(position / 32);
            return;
          }
          anchor.x = clamp(anchor.x + i.x * 110 * dt, 38, 282);
          anchor.y = clamp(anchor.y + i.y * 94 * dt, 48, 123);
          if (kind === 0) {
            if (i.pressed("a")) lengthShift = lengthShift === 0 ? 1 : 0;
            len += ((lengthShift ? 49 : 27) - len) * dt * 4;
            omega += (Math.sin(t * 0.8) * 2.1 - Math.sin(theta) * 0.7) * dt;
            theta += dt * (omega + 1.75);
          } else if (kind === 2) {
            if (i.held("a")) air = Math.min(1, air + dt * 1.6);
            else air = Math.max(0, air - dt * 0.72);
            theta += dt * (1.6 + (1 - air) * 2.8);
            len = 23 + air * 25 * power;
            anchor.x = clamp(anchor.x + Math.sin(t * 0.9) * 22 * dt, 38, 282);
          } else {
            omega +=
              dt * (i.x * 3.8 + Math.sin(t * 1.2) - Math.sin(theta) * 1.3);
            if (i.held("a")) omega *= Math.exp(-3 * dt);
            theta += omega * dt;
            len = 32 + 6 * Math.cos(t);
          }
          load.x = anchor.x + Math.sin(theta) * len;
          load.y = anchor.y + Math.cos(theta) * len;
          twin.x = anchor.x - Math.sin(theta) * len;
          twin.y = anchor.y - Math.cos(theta) * len;
          const target = hoops[id];
          if (!target) return;
          if (kind === 3) {
            const other = { x: 320 - target.x, y: 181 - target.y };
            if (
              distance(target, load) < 19 * power &&
              distance(other, twin) < 24 * power
            )
              matched += dt;
            else matched = Math.max(0, matched - dt);
            if (matched > 0.18) {
              id++;
              matched = 0;
              fx.effect(target.x, target.y, p[4], "power", 2);
            }
          } else if (distance(load, target) < target.r * power && cool === 0) {
            id++;
            cool = 0.27;
            fx.effect(load.x, load.y, p[4], "metal");
          }
        },
        draw(d, t) {
          if (kind === 1) {
            d.line(24, 104, 296, 104, p[2], 2);
            d.rect(19, 94, 5, 20, p[3]);
            d.rect(296, 94, 5, 20, p[3]);
            const x = Math.min(294, position);
            d.line(x, 105, x + tilt * 14, 89, p[4], 3);
            d.disk(x + tilt * 14, 86, 3, p[4]);
            d.line(x - 13, 97 - tilt * 12, x + 13, 97 + tilt * 12, p[3], 2);
            d.rect(22, 124, 276, 3, p[1]);
            d.rect(22, 124, Math.min(276, position), 3, p[3]);
            return;
          }
          const next = hoops[id];
          if (next) {
            d.ring(next.x, next.y, next.r, p[3]);
            d.rect(next.x - 1, next.y - 1, 2, 2, p[4]);
            if (kind === 3) d.ring(320 - next.x, 181 - next.y, 18, p[2]);
          }
          d.line(anchor.x, anchor.y, load.x, load.y, p[2], 2);
          d.rect(anchor.x - 3, anchor.y - 3, 7, 7, p[3]);
          if (kind === 2)
            d.line(
              anchor.x - 8,
              anchor.y + Math.sin(t) * 3,
              anchor.x + 8,
              anchor.y - Math.sin(t) * 3,
              p[4],
              2,
            );
          if (kind === 3) {
            d.line(anchor.x, anchor.y, twin.x, twin.y, p[3], 2);
            paintBall(d, twin, p[2]);
          }
          paintBall(d, load, p[4]);
        },
        hud: () =>
          kind === 1
            ? `BALANCE ${Math.round((1 - Math.min(1, Math.abs(tilt))) * 100)}%`
            : `RINGS ${id}/9`,
        score: () => (kind === 1 ? Math.round(position) : id * 100),
        win: () => (kind === 1 ? position >= 294 : id >= hoops.length),
        lose: () => fall > 0.65,
      });
    },
    (d, t) => {
      const x = 30 + Math.sin(t * 4) * 13,
        y = 13 + Math.cos(t * 4) * 12;
      d.line(30, 8, x, y, p[2]);
      d.disk(x, y, 4, p[4]);
      d.ring(40, 20, 6, p[3]);
    },
  );
}
export const rigGames = [
  rig(
    0,
    "LOOM",
    "ARROWS ANCHOR   A CHANGE REACH",
    "THREAD THE MOVING SHUTTLE THROUGH HOOPS",
  ),
  rig(
    1,
    "SLACKLINE",
    "LEFT RIGHT BALANCE   A CROUCH",
    "CROSS THE ROPE WITHOUT TIPPING",
  ),
  rig(
    2,
    "GYRO SAIL",
    "ARROWS STEER   HOLD A BRAKE SAIL",
    "STALL OR EXTEND THE SAIL TO CATCH RINGS",
  ),
  rig(
    3,
    "COUNTERWEIGHT",
    "ARROWS PIVOT   A DAMP",
    "PLACE BOTH WEIGHTS IN THE PAIRED RINGS",
  ),
];
