export const grassPatches = [[22, 72], [134, 174], [244, 294]];
export const hiddenInGrass = (prey) => prey.support === "floor" && prey.y >= 160 && grassPatches.some(([a, b]) => prey.x >= a && prey.x <= b);
export const ledges = [
  [45, 120, 65],
  [125, 75, 65],
  [225, 115, 55],
];
const limit = (v, min, max) => Math.max(min, Math.min(max, v));
const tick = 1 / 120;

export function jumpVelocity(direction, charge, power = 1) {
  const magnitude = Math.hypot(direction.x, direction.y) || 1;
  const speed = (66 + 194 * limit(charge, 0, 1)) * power;
  return {
    vx: (direction.x / magnitude) * speed,
    vy: (direction.y / magnitude) * speed,
  };
}

// Keep the full outward semicircle available, apart from 10° at each tangent.
export function surfaceJumpDirection(direction, support) {
  const normal = { floor: -Math.PI / 2, ceiling: Math.PI / 2, left: 0, right: Math.PI }[support];
  if (normal === undefined) return direction;
  const desired = Math.atan2(direction.y, direction.x);
  const delta = Math.atan2(Math.sin(desired - normal), Math.cos(desired - normal));
  const arc = 80 * Math.PI / 180;
  const angle = normal + limit(delta, -arc, arc);
  return { x: Math.cos(angle), y: Math.sin(angle) };
}

export function advanceFlight(point, dt) {
  const x = point.x + point.vx * dt;
  const y = point.y + point.vy * dt + 92 * dt * dt;
  const hits = [];
  function cross(axis, value, support, accept = () => true) {
    const from = point[axis],
      to = axis === "x" ? x : y;
    const t = (value - from) / (to - from);
    const hx = point.x + (x - point.x) * t,
      hy = point.y + (y - point.y) * t;
    if (t >= 0 && t <= 1 && accept(hx) && Number.isFinite(t))
      hits.push({
        x: axis === "x" ? value : hx,
        y: axis === "y" ? value : hy,
        t,
        support,
      });
  }
  if (x < 14) cross("x", 14, "left");
  if (x > 306) cross("x", 306, "right");
  if (y < 13) cross("y", 13, "ceiling");
  if (y > 161) cross("y", 161, "floor");
  for (const [left, height, width] of ledges) {
    const face = y > point.y ? height - 4 : height + 8;
    cross(
      "y",
      face,
      y > point.y ? "floor" : "ceiling",
      (px) => px >= left && px <= left + width,
    );
  }
  const hit = hits.sort((a, b) => a.t - b.t)[0];
  return hit
    ? { x: hit.x, y: hit.y, support: hit.support, vx: 0, vy: 0 }
    : { x, y, vx: point.vx, vy: point.vy + 184 * dt };
}

export function jumpPreview(state, direction, charge) {
  let point = { x: state.x, y: state.y, ...jumpVelocity(direction, charge, state.lowJump ? 1 / 3 : 1) };
  const path = [point];
  for (let frame = 1; frame <= 360; frame++) {
    point = advanceFlight(point, tick);
    if (frame % 7 === 0 || point.support) path.push(point);
    if (point.support) break;
  }
  return path;
}

export function hopWorld({ sling = false } = {}) {
  const state = {
    x: 40,
    y: 161,
    vx: 0,
    vy: 0,
    support: "floor",
    charge: 0,
    lowJump: false,
    facing: 1,
    angle: 0,
    aim: { x: 0.5, y: -0.866 },
  };
  let elapsed = 0,
    held = false;
  const angle = {
    floor: 0,
    ceiling: Math.PI,
    left: Math.PI / 2,
    right: -Math.PI / 2,
  };

  function step(dt, { x, y, aim, charging, lowJump = false }, sound) {
    state.lowJump = lowJump;
    elapsed += Math.min(0.05, dt);
    if (sling) {
      const magnitude = Math.hypot(aim?.x ?? 0, aim?.y ?? 0);
      charging = Boolean(state.support && magnitude > .22);
      if (charging) {
        state.aim = surfaceJumpDirection({ x: -aim.x / magnitude, y: -aim.y / magnitude }, state.support);
        // Remember the deepest pull while the spring returns through its deadzone.
        state.charge = Math.max(state.charge, limit((magnitude - .22) / .78, 0, 1));
        if (Math.abs(state.aim.x) > .1) state.facing = Math.sign(state.aim.x);
      }
    } else if (aim && Math.hypot(aim.x, aim.y) >= 0.22) state.aim = aim;
    if (held && !charging && state.support) {
      Object.assign(state, jumpVelocity(state.aim, state.charge, state.lowJump ? 1 / 3 : 1), {
        support: undefined,
        charge: 0,
      });
      sound?.("launch");
    }
    held = charging;
    while (elapsed + 1e-9 >= tick) {
      elapsed -= tick;
      if (state.support) {
        state.angle = angle[state.support];
        if (charging) {
          if (!sling) state.charge = Math.min(1, state.charge + tick * 1.35);
        }
        else if (state.support === "floor" || state.support === "ceiling") {
          state.x = limit(state.x + x * tick * 55, 14, 306);
          if (x) state.facing = Math.sign(x * Math.cos(state.angle));
          if (
            state.y !== 161 &&
            state.y !== 13 &&
            !ledges.some(
              ([a, h, w]) =>
                state.x >= a &&
                state.x <= a + w &&
                (state.y === h - 4 || state.y === h + 8),
            )
          ) {
            state.support = undefined;
            state.vx = x * 55;
            state.vy = 2;
          }
        } else {
          state.y = limit(state.y + y * tick * 55, 13, 161);
          if (y) state.facing = Math.sign(y * Math.sin(state.angle));
        }
      } else {
        const next = advanceFlight(state, tick);
        Object.assign(state, next);
        if (next.support) sound?.("land");
        else state.angle += x * tick * 4;
      }
    }
  }
  return {
    state,
    step,
    preview: () => jumpPreview(state, state.aim, state.charge),
  };
}
