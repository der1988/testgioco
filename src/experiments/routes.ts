import {
  ball,
  block,
  clamp,
  distance,
  hit,
  integrate,
  move,
  paintBall,
  paintBlocks,
  rand,
} from "../kit";
import { palette, prototype, session } from "./common";

function route(kind: number, name: string, controls: string, goal: string) {
  const p = palette(kind + 4);
  return prototype(
    name,
    controls,
    goal,
    p,
    (fx) => {
      const craft = ball(55, 94, 4);
      const course = Array.from({ length: 18 }, (_, j) => ({
        x: 146 + j * 111,
        y: 53 + ((j * 37) % 82),
        phase: j * 0.89,
      }));
      const depots = Array.from({ length: 8 }, (_, j) => ({
        x: 37 + ((j * 113) % 248),
        y: 46 + ((j * 47) % 104),
      }));
      const history: {
        x: number;
        y: number;
        passed: number;
        misses: number;
      }[] = [];
      let progress = 0,
        passed = 0,
        misses = 0,
        fuel = kind === 2 ? 3 : 4,
        edges = 0,
        cooldown = 0,
        lit = 0,
        parcel = 0,
        exposure = 0;
      return session(p, 65, {
        step(dt, i, t) {
          const power = i.power ?? 1;
          cooldown = Math.max(0, cooldown - dt);
          if (kind === 1 || kind === 4) {
            move(craft, i, dt, kind === 4 ? 118 : 96, kind === 4 ? 2.2 : 10);
            const depot = depots[parcel];
            if (!depot) return;
            if (kind === 4) {
              if (distance(craft, depot) < 12 * power) {
                parcel++;
                fx.effect(depot.x, depot.y, p[4], "power");
              }
            } else {
              const lamp = {
                x: 160 + Math.sin(t * 1.14) * 90,
                y: 94 + Math.cos(t * 1.47) * 35,
              };
              if (distance(craft, lamp) > 72 * power) exposure += dt;
              else {
                exposure = Math.max(0, exposure - dt * 0.8);
                if (distance(craft, depot) < 15) {
                  parcel++;
                  fx.effect(depot.x, depot.y, p[4], "power");
                }
              }
            }
            return;
          }
          if (kind === 2) {
            history.push({ x: progress, y: craft.y, passed, misses });
            if (history.length > 100) history.shift();
            if (i.pressed("a") && fuel && history.length >= 30) {
              const back = history[0];
              progress = back.x;
              craft.y = back.y;
              passed = back.passed;
              misses = back.misses;
              fuel--;
              cooldown = 0.6;
              history.length = 0;
              fx.sound("power");
            }
          }
          if (kind === 3 && i.pressed("a")) {
            lit = 0.8 * power;
            fx.sound("metal");
          }
          lit = Math.max(0, lit - dt);
          const steering = kind === 5 ? i.x : i.y;
          craft.vy += (steering * 110 - craft.vy) * dt * (kind === 5 ? 3 : 10);
          craft.y = clamp(craft.y + craft.vy * dt, 30, 165);
          const speed =
            kind === 5 ? (i.held("a") ? 43 : 127) : kind === 0 ? 108 : 88;
          const previous = progress;
          progress += speed * dt;
          for (const gate of course) {
            const at = gate.x - 55;
            if (previous >= at || progress < at) continue;
            const gap =
              gate.y + Math.sin((kind === 0 ? 1.7 : 0.9) * t + gate.phase) * 11;
            const margin = Math.abs(craft.y - gap);
            if (
              (kind === 3 && lit <= 0) ||
              margin > (kind === 1 ? 18 : 22) * power
            ) {
              if (cooldown === 0) {
                misses++;
                fx.effect(55, craft.y, p[2], "impact", 2);
              }
            } else {
              passed++;
              if (kind === 0 && margin > 15 * power) edges++;
              fx.sound(margin > 15 ? "metal" : "bounce");
            }
          }
        },
        draw(d, t) {
          if (kind === 1 || kind === 4) {
            const to = depots[parcel];
            if (to) {
              d.ring(to.x, to.y, 10, p[3]);
              d.rect(to.x - 2, to.y - 2, 4, 4, p[4]);
            }
            if (kind === 1) {
              const x = 160 + Math.sin(t * 1.14) * 90,
                y = 94 + Math.cos(t * 1.47) * 35;
              d.ring(x, y, 72, p[2]);
              d.disk(x, y, 4, p[3]);
            }
          } else
            for (const gate of course) {
              const x = gate.x - progress,
                y =
                  gate.y +
                  Math.sin((kind === 0 ? 1.7 : 0.9) * t + gate.phase) * 11;
              if (x < 10 || x > 310) continue;
              d.rect(x, 27, 6, y - 49, p[2]);
              d.rect(x, y + 22, 6, 168 - (y + 22), p[2]);
              if (kind === 3 && !lit) d.rect(x, y - 22, 6, 44, p[3]);
              d.rect(x - 2, y - 24, 10, 2, p[4]);
              d.rect(x - 2, y + 22, 10, 2, p[4]);
            }
          paintBall(d, craft, p[4]);
        },
        hud: () =>
          kind === 1
            ? `BEACONS ${parcel}/8  EXP ${Math.floor(exposure)}/8`
            : kind === 4
              ? `STOPS ${parcel}/8`
              : `GATES ${passed}  HITS ${misses}/5` +
                (kind === 2 ? `  REWIND ${fuel}` : ""),
        score: () =>
          kind === 1 || kind === 4
            ? parcel * 150
            : passed * 100 + edges * 35 + Math.floor(progress / 10),
        win: () =>
          kind === 1 || kind === 4 ? parcel >= 8 : progress > course.at(-1)!.x,
        lose: () => misses >= 5 || exposure > 8,
      });
    },
    (d, t) => {
      d.rect(33, 6, 4, 10, p[2]);
      d.rect(33, 24, 4, 8, p[2]);
      d.disk(15 + ((t * 13) % 25), 19 + Math.sin(t * 3) * 3, 3, p[4]);
    },
  );
}
export const routeGames = [
  route(
    0,
    "SLIPSTREAM",
    "UP DOWN STEER",
    "RIDE THE MOVING GAPS AND SKIM THE EDGES",
  ),
  route(
    1,
    "BEACON WALK",
    "ARROWS WALK",
    "COLLECT BEACONS INSIDE THE LAMP LIGHT",
  ),
  route(
    2,
    "REWIND DASH",
    "UP DOWN STEER   A REWIND",
    "REWIND THE RUN TO RETRY A DANGEROUS GAP",
  ),
  route(
    3,
    "TOLLGATE",
    "UP DOWN STEER   A OPEN",
    "OPEN THE GATES JUST BEFORE CROSSING",
  ),
  route(
    4,
    "ICE COURIER",
    "ARROWS SKATE",
    "BRAKE YOUR MOMENTUM AT EIGHT DELIVERY STOPS",
  ),
  route(
    5,
    "ONE BRAKE",
    "LEFT RIGHT STEER   HOLD A BRAKE",
    "BRAKE BEFORE TIGHT GAPS AND COAST THROUGH",
  ),
];
