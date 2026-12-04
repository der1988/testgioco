export const grassPatches = [[22, 72], [134, 174], [244, 294]];
export const hiddenInGrass = (prey) => prey.support === "floor" && prey.y >= 160 && grassPatches.some(([a, b]) => prey.x >= a && prey.x <= b);
export const ledges = [
  [45, 120, 65],
  [125, 75, 65],
  [225, 115, 55],
];
// These are the visible contact planes, not the sprite center.
export const hopperBounds = { left: 10, right: 310, ceiling: 9, floor: 165 };
export const hopperFootGap = 4;
export const ledgeHeight = 5;
const hopperAngle = { floor: 0, ceiling: Math.PI, left: Math.PI / 2, right: -Math.PI / 2 };
const { left, right, ceiling, floor } = hopperBounds;
const gap = hopperFootGap;
const cage = { left: left + gap, right: right - gap, ceiling: ceiling + gap, floor: floor - gap };
const planes = [
  ["x", cage.left, "left", -1, cage.ceiling, cage.floor],
  ["x", cage.right, "right", 1, cage.ceiling, cage.floor],
  ["y", cage.ceiling, "ceiling", -1, cage.left, cage.right],
  ["y", cage.floor, "floor", 1, cage.left, cage.right],
  ...ledges.flatMap(([x,y,w], ledge) => [
    ["y", y-gap, "floor", 1, x, x+w, ledge],
    ["y", y+ledgeHeight+gap, "ceiling", -1, x, x+w, ledge],
    ["x", x-gap, "right", 1, y, y+ledgeHeight, ledge],
    ["x", x+w+gap, "left", -1, y, y+ledgeHeight, ledge],
  ]),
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
  for (const [axis, value, support, sign, min, max, ledge] of planes) {
    const from = point[axis], to = axis === "x" ? x : y;
    const movement = to - from;
    if (movement * sign <= 0) continue;
    const t = (value - from) / movement;
    if (t < 0 || t > 1) continue;
    const hx = point.x + (x - point.x) * t;
    const hy = point.y + (y - point.y) * t;
    const tangent = axis === "x" ? hy : hx;
    if (tangent < min - 1e-8 || tangent > max + 1e-8) continue;
    hits.push({ x: axis === "x" ? value : hx, y: axis === "y" ? value : hy, t, support, ledge });
  }
  const hit = hits.sort((a, b) => a.t - b.t)[0];
  return hit
    ? { x: hit.x, y: hit.y, support: hit.support, ledge: hit.ledge, angle: hopperAngle[hit.support], vx: 0, vy: 0 }
    : { x, y, vx: point.vx, vy: point.vy + 184 * dt };
}

export function jumpPreview(state, direction, charge) {
  let point = { x: state.x, y: state.y, ...jumpVelocity(direction, charge, state.lowJump ? 1 / 2 : 1) };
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
    y: cage.floor,
    vx: 0,
    vy: 0,
    support: "floor",
    ledge: undefined,
    charge: 0,
    lowJump: false,
    facing: 1,
    angle: 0,
    aim: { x: 0.5, y: -0.866 },
  };
  let elapsed = 0,
    held = false;
  function crawl(x, y, dt) {
    const plane = planes.find((p) => p[2] === state.support && p[6] === state.ledge);
    if (!plane) return;
    const [normal, , face, , min, max, ledge] = plane;
    const tangent = normal === "x" ? "y" : "x";
    const move = tangent === "x" ? x : y;
    if (!move) return;
    const destination = state[tangent] + move * dt * 55;
    state[tangent] = limit(destination, min, max);
    state.facing = Math.sign(move * (face === "ceiling" || face === "right" ? -1 : 1));
    if (destination >= min && destination <= max) return;
    if (ledge === undefined) {
      // Transfer around the enclosure corner without releasing the surface.
      state.support = tangent === "x" ? (move < 0 ? "left" : "right") : (move < 0 ? "ceiling" : "floor");
      state.angle = hopperAngle[state.support];
    } else {
      state.support = state.ledge = undefined;
      state.vx = tangent === "x" ? move * 55 : 0;
      state.vy = tangent === "y" ? move * 55 : 2;
    }
  }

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
        // Preserve the charged sprite's orientation on takeoff. This is
        // tangent-relative artwork only; aim and launch velocity stay intact.
        const angle = hopperAngle[state.support];
        const tangent = state.aim.x * Math.cos(angle) + state.aim.y * Math.sin(angle);
        if (Math.abs(tangent) > .12) state.facing = Math.sign(tangent);
      }
    } else if (aim && Math.hypot(aim.x, aim.y) >= 0.22) state.aim = aim;
    if (held && !charging && state.support) {
      Object.assign(state, jumpVelocity(state.aim, state.charge, state.lowJump ? 1 / 2 : 1), {
        support: undefined,
        ledge: undefined,
        charge: 0,
      });
      sound?.("launch");
    }
    held = charging;
    while (elapsed + 1e-9 >= tick) {
      elapsed -= tick;
      if (state.support) {
        state.angle = hopperAngle[state.support];
        if (charging) {
          if (!sling) state.charge = Math.min(1, state.charge + tick * 1.35);
        } else crawl(x, y, tick);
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
