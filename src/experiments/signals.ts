import { ball, move, distance, clamp, paintBall } from "../kit";
import { palette, prototype, session } from "./common";

function signal(kind: number, name: string, controls: string, goal: string) {
  const p = palette(kind + 1);
  return prototype(
    name,
    controls,
    goal,
    p,
    (fx) => {
      const b = ball(160, 98, 4);
      const nodes = Array.from({ length: 28 }, (_, j) => ({
        x: 40 + (j % 7) * 40,
        y: 50 + Math.floor(j / 7) * 34,
        lit: false,
        tone: j % 3,
        sector: Math.floor((j % 7) / 3),
        charge: 0,
      }));
      const waves: {
        x: number;
        y: number;
        r: number;
        strength: number;
        tone: number;
        seen: Set<number>;
      }[] = [];
      let found = 0,
        energy = 1,
        tone = 0,
        held = false,
        charge = 0;
      function light(j: number) {
        const n = nodes[j];
        if (n.lit) return;
        n.lit = true;
        found++;
        fx.effect(n.x, n.y, p[n.tone + 2], "metal");
      }
      return session(p, 70, {
        step(dt, i, t) {
          move(b, i, dt, 105);
          const power = i.power ?? 1;
          energy = Math.min(1, energy + dt * 0.72);
          if (kind === 3 && i.held("a"))
            charge = Math.min(1, charge + dt * 0.83);
          if (kind === 1 && i.pressed("s")) {
            tone = (tone + 1) % 3;
            fx.sound("metal");
          }
          const emit = kind === 3 ? held && !i.held("a") : i.pressed("a");
          held = i.held("a");
          if (emit && energy >= 0.27) {
            const strength = (kind === 3 ? charge : energy) * power;
            if (kind === 3 && charge >= 0.98) {
              energy = 0;
              fx.effect(b.x, b.y, p[2], "impact", 2);
            } else {
              if (kind === 0) {
                let closest = -1,
                  dist = 38 * power;
                for (const [j, n] of nodes.entries())
                  if (distance(n, b) < dist) {
                    dist = distance(n, b);
                    closest = j;
                  }
                if (closest >= 0) {
                  nodes[closest].charge = 0.1;
                  nodes[closest].lit = false;
                  found = nodes.filter((n) => n.lit).length;
                }
              } else
                waves.push({
                  x: b.x,
                  y: b.y,
                  r: 0,
                  strength,
                  tone,
                  seen: new Set(),
                });
              energy -= 0.27;
              fx.sound("power");
            }
            charge = 0;
          }
          if (kind === 0)
            for (const [j, n] of nodes.entries()) {
              if (n.charge <= 0) continue;
              n.charge -= dt;
              if (n.charge > 0) continue;
              light(j);
              for (const [k, next] of nodes.entries())
                if (
                  !next.lit &&
                  !next.charge &&
                  distance(n, next) < 42 &&
                  n.tone !== next.tone &&
                  n.sector === next.sector
                )
                  next.charge = 0.18 + (k % 3) * 0.04;
            }
          for (const pulse of waves) {
            pulse.r += dt * (kind === 2 ? 90 : 125);
            for (const [j, n] of nodes.entries()) {
              if (
                n.lit ||
                pulse.seen.has(j) ||
                Math.abs(distance(n, pulse) - pulse.r) > 6
              )
                continue;
              pulse.seen.add(j);
              if (kind === 1 && pulse.tone !== n.tone) continue;
              if (kind === 3 && pulse.strength < 0.35 + n.tone * 0.13) continue;
              light(j);
              if (kind === 2 && !((j + Math.floor(t)) % 3) && waves.length < 15)
                waves.push({
                  x: n.x,
                  y: n.y,
                  r: 0,
                  strength: 0.25,
                  tone: n.tone,
                  seen: new Set([j]),
                });
            }
          }
          for (let j = waves.length - 1; j >= 0; j--)
            if (waves[j].r > 30 + waves[j].strength * (kind === 3 ? 128 : 72))
              waves.splice(j, 1);
        },
        draw(d) {
          for (const n of nodes) {
            d.ring(n.x, n.y, 5, n.charge ? p[4] : p[n.tone + 2]);
            if (n.lit) d.disk(n.x, n.y, 4, p[n.tone + 2]);
            else d.rect(n.x - 1, n.y - 1, 2, 2, p[1]);
          }
          for (const pulse of waves)
            d.ring(pulse.x, pulse.y, pulse.r, p[pulse.tone + 2]);
          paintBall(d, b, p[kind === 1 ? tone + 2 : 4]);
          d.rect(18, 161, 50, 2, p[1]);
          d.rect(18, 161, 50 * (kind === 3 ? charge : energy), 2, p[4]);
        },
        hud: () =>
          `LIVE ${found}/28` + (kind === 1 ? `  TONE ${tone + 1}` : ""),
        score: () => found * 100,
        win: () => found === nodes.length,
      });
    },
    (d, t) => {
      d.ring(30, 17, 4 + (t % 1) * 13, p[3]);
      d.disk(30, 17, 3, p[4]);
      d.rect(41, 19, 5, 3, p[2]);
    },
  );
}

export const signalGames = [
  signal(
    0,
    "RELAY",
    "ARROWS MOVE   A CONNECT",
    "BRIDGE THE NETWORK BY TRIGGERING NEARBY NODES",
  ),
  signal(
    1,
    "OVERTONE",
    "ARROWS MOVE   A PULSE   S TONE",
    "MATCH THE COLOR OF EACH RESONATOR",
  ),
  signal(
    2,
    "SEED SPARK",
    "ARROWS MOVE   A IGNITE",
    "MAKE IGNITED SEEDS TRIGGER SHORTER WAVES",
  ),
  signal(
    3,
    "CAPACITOR",
    "ARROWS MOVE   HOLD / RELEASE A",
    "CHARGE TO BREAK STRONG NODES. AVOID OVERLOAD.",
  ),
];
