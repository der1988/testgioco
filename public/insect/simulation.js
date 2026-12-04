import { ledges, hiddenInGrass } from "./jump.js";
import { foldLegs } from "./flight-legs.js";

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const approach = (v, target, rate, dt) =>
  target + (v - target) * Math.exp(-rate * dt);

export function beetleWorld() {
  const state = { x: 67, y: 112, angle: 0, stride: 0, pushing: false };
  const ball = { x: 86, y: 112, vx: 0, vy: 0, radius: 11, roll: 0 };
  const crumbs = Array.from({ length: 18 }, (_, i) => ({
    x: 105 + ((i * 57) % 181),
    y: 39 + ((i * 37) % 109),
    collected: false,
  }));
  function step(dt, { x, y, action }, sound) {
    const before = state.pushing;
    const px = state.x,
      py = state.y;
    const speed = 64 / Math.max(1, Math.hypot(x, y));
    let nx = clamp(px + x * speed * dt, 15, 305);
    let ny = clamp(py + y * speed * dt, 16, 163);
    const gap = ball.radius + 6;
    const dx = ball.x - nx,
      dy = ball.y - ny;
    const distance = Math.hypot(dx, dy) || 1;
    const ux = dx / distance,
      uy = dy / distance;
    const pressure = (x * ux + y * uy) * speed;
    state.pushing = distance < gap + 0.4 && pressure > 1;
    if (state.pushing) {
      const mass = (ball.radius / 11) ** 2;
      ball.vx += (ux * pressure * dt * 2.3) / mass;
      ball.vy += (uy * pressure * dt * 2.3) / mass;
    }
    const drag = Math.exp(
      -dt * (action && state.pushing ? 14 : ball.y > 119 ? 4.1 : 2.8),
    );
    ball.vx *= drag;
    ball.vy *= drag;
    const bx = ball.x,
      by = ball.y;
    ball.x = clamp(bx + ball.vx * dt, 9 + ball.radius, 311 - ball.radius);
    ball.y = clamp(by + ball.vy * dt, 9 + ball.radius, 171 - ball.radius);
    if (ball.x !== bx + ball.vx * dt) ball.vx = 0;
    if (ball.y !== by + ball.vy * dt) ball.vy = 0;
    ball.roll += Math.hypot(ball.x - bx, ball.y - by) / ball.radius;
    for (const crumb of crumbs) {
      if (
        !crumb.collected &&
        Math.hypot(crumb.x - ball.x, crumb.y - ball.y) < ball.radius
      ) {
        crumb.collected = true;
        ball.radius += 0.34;
        sound?.("delivery");
      }
    }
    const separation = Math.hypot(nx - ball.x, ny - ball.y);
    if (separation < ball.radius + 6) {
      const angle =
        separation > 0.01
          ? Math.atan2(ny - ball.y, nx - ball.x)
          : state.angle + Math.PI;
      const clearance = ball.radius + 6;
      for (let turn = 0; turn <= 12; turn++) {
        const candidate =
          angle + (Math.ceil(turn / 2) * (turn % 2 ? 1 : -1) * Math.PI) / 12;
        const cx = ball.x + Math.cos(candidate) * clearance;
        const cy = ball.y + Math.sin(candidate) * clearance;
        if (cx < 15 || cx > 305 || cy < 16 || cy > 163) continue;
        nx = cx;
        ny = cy;
        break;
      }
    }
    if (state.pushing) state.angle = Math.atan2(ball.y - ny, ball.x - nx);
    else if (x || y) state.angle = Math.atan2(y, x);
    state.x = nx;
    state.y = ny;
    state.stride += Math.hypot(nx - px, ny - py) * 0.17;
    if (!before && state.pushing) sound?.("attach");
    if (before && !state.pushing) sound?.("release");
  }
  return { state, ball, crumbs, step };
}

export const branches = [
  [31, 49, 276, 87],
  [42, 122, 283, 113],
  [66, 150, 233, 33],
];
export function stickWorld() {
  const state = { x: 68, y: 50, angle: 0, stride: 0, camouflaged: false };
  function step(dt, { x, y, aim }, sound) {
    const px = state.x,
      py = state.y;
    state.x = clamp(px + 53 * x * dt, 16, 304);
    state.y = clamp(py + 53 * y * dt, 16, 164);
    state.stride += Math.hypot(state.x - px, state.y - py) * 0.19;
    if (aim && Math.hypot(aim.x, aim.y) > 0.22) {
      const target = Math.atan2(aim.y, aim.x);
      const difference = Math.atan2(
        Math.sin(target - state.angle),
        Math.cos(target - state.angle),
      );
      state.angle += clamp(difference, -dt * 6, dt * 6);
    }
    const blend =
      !x &&
      !y &&
      branches.some(([a, b, c, d]) => {
        const dx = c - a,
          dy = d - b,
          length = Math.hypot(dx, dy);
        const along = ((state.x - a) * dx + (state.y - b) * dy) / length;
        return (
          along >= 0 &&
          along <= length &&
          Math.abs((state.x - a) * dy - (state.y - b) * dx) / length < 2 &&
          Math.abs(Math.sin(state.angle - Math.atan2(dy, dx))) < 0.075
        );
      });
    if (blend && !state.camouflaged) sound?.("step");
    state.camouflaged = blend;
  }
  return { state, step };
}

export function flyWorld() {
  const state = {
    x: 72,
    y: 118,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    angle: 0,
    wings: false,
    tuck: 0,
    idle: 0,
    grooming: false,
  };
  let flightHeld = false;
  function step(dt, { x, y, aim, flight, pressure }, sound) {
    if (flight && !flightHeld) {
      state.wings = !state.wings;
      if (state.wings && state.z === 0) state.vz = 53;
      sound?.(state.wings ? "launch" : "off");
    }
    flightHeld = Boolean(flight);
    state.tuck = foldLegs(state.tuck, pressure, dt);
    const grounded = state.z === 0;
    const altitude = aim?.y ?? 0;
    // As with the mosquito, extended feet brake an intentional landing.
    const nearFloor = state.z < 24 && altitude > 0;
    const descent = nearFloor ? .58 + state.tuck * .42 : 1;
    if (state.wings) state.vz = approach(state.vz, -altitude * 80 * descent,
      nearFloor && state.tuck < .42 ? 10 : 5, dt);
    else if (!grounded) state.vz -= 173 * dt;

    if (state.wings || grounded) {
      const speed = state.wings ? 86 : 25;
      state.vx = approach(state.vx, x * speed, state.wings ? 3.8 : 13, dt);
      state.vy = approach(state.vy, y * speed, state.wings ? 3.8 : 13, dt);
    } else {
      state.vx *= Math.exp(-dt * 0.55);
      state.vy *= Math.exp(-dt * 0.55);
    }
    state.x = clamp(state.x + state.vx * dt, 14, 306);
    state.y = clamp(state.y + state.vy * dt, 20, 162);
    if (state.x === 14 || state.x === 306) state.vx = 0;
    if (state.y === 20 || state.y === 162) state.vy = 0;
    state.z = clamp(state.z + state.vz * dt, 0, Math.min(68, state.y - 14));
    if (state.z === 0 && state.vz < 0) {
      if (!grounded) sound?.("land");
      state.vz = 0;
    }
    if (state.z >= Math.min(68, state.y - 14) && state.vz > 0) state.vz = 0;
    if (Math.hypot(state.vx, state.vy) > 2)
      state.angle = Math.atan2(state.vy, state.vx);
    const resting =
      state.z === 0 &&
      !state.wings &&
      !x &&
      !y &&
      Math.hypot(state.vx, state.vy) < 1;
    state.idle = resting ? state.idle + dt : 0;
    state.grooming =
      state.idle > 4 && state.idle % 7 > 4 && state.idle % 7 < 5.2;
  }
  return { state, step };
}

export function birdWorld() {
  const state = { x: 303, y: 38, phase: "scan", facing: -1, timer: 0 };
  function step(dt, prey, sound) {
    state.timer += dt;
    const distance = Math.hypot(prey.x - state.x, prey.y - state.y);
    const visible = !hiddenInGrass(prey) && ledges.every(([x, y, width]) => {
      if (state.y < y === prey.y < y) return true;
      const cross =
        state.x + ((prey.x - state.x) * (y - state.y)) / (prey.y - state.y);
      return cross < x || cross > x + width;
    });
    if (state.phase === "scan" && distance < 145 && visible) {
      state.phase = "alert";
      state.timer = 0;
      sound?.("action");
    }
    if (state.phase === "alert" && state.timer > 0.65) state.phase = "chase";
    if (state.phase === "chase" && distance < 8) {
      state.phase = "retreat";
      state.timer = 0;
      sound?.("caught");
      return true;
    }
    if (
      (state.phase === "chase" || state.phase === "alert") &&
      (distance > 169 || !visible)
    ) {
      state.phase = "scan";
      state.timer = 0;
    }
    if (state.phase === "retreat" && state.timer > 2.1) state.phase = "scan";
    const direction =
      state.phase === "chase"
        ? { x: prey.x, y: prey.y }
        : {
            x: 160 + Math.cos(state.timer * 0.75) * 142,
            y: 32 + Math.sin(state.timer) * 12,
          };
    const dx = direction.x - state.x,
      dy = direction.y - state.y;
    const rate = Math.min(
      1,
      (dt * (state.phase === "chase" ? 57 : 31)) /
        Math.max(1, Math.hypot(dx, dy)),
    );
    if (state.phase !== "alert") {
      state.x += dx * rate;
      state.y += dy * rate;
    }
    if (Math.abs(dx) > 1) state.facing = Math.sign(dx);
    return false;
  }
  return { state, step };
}
