export const CAR_SIZE = Object.freeze({ width: 12, length: 22 });
export const VEHICLE_PROFILES = Object.freeze({
  compact: Object.freeze({ width: 12, length: 22, label: "Utilitaria", mass: 1, acceleration: 136,
    topSpeed: 181, reverse: 47, inertia: 1, grip: 1, steering: 1, toughness: 1 }),
  sedan: Object.freeze({ width: 13, length: 24, label: "Berlina", mass: 1.22, acceleration: 124,
    topSpeed: 169, reverse: 45, inertia: 1.22, grip: 1.07, steering: .96, toughness: 1.13 }),
  sport: Object.freeze({ width: 12, length: 23, label: "Sportiva", mass: .94, acceleration: 178,
    topSpeed: 221, reverse: 49, inertia: .89, grip: 1.22, steering: 1.08, toughness: .65 }),
  suv: Object.freeze({ width: 15, length: 27, label: "SUV", mass: 1.56, acceleration: 106,
    topSpeed: 151, reverse: 41, inertia: 1.63, grip: .92, steering: .87, toughness: 1.49 }),
  van: Object.freeze({ width: 15, length: 29, label: "Furgone", mass: 1.83, acceleration: 89,
    topSpeed: 132, reverse: 37, inertia: 1.98, grip: .84, steering: .78, toughness: 1.67 }),
  rally: Object.freeze({ width: 15, length: 25, label: "Pickup da gara", mass: 1.13, acceleration: 198,
    topSpeed: 188, reverse: 49, inertia: 1.13, grip: 1.27, steering: 1.13, toughness: 1.65 }),
});
const profileFor = (type) => Object.hasOwn(VEHICLE_PROFILES, type) ? VEHICLE_PROFILES[type] : VEHICLE_PROFILES.compact;

const PANELS = Object.freeze([
  "frontBumper", "rearBumper", "hood", "trunk",
  "leftDoor", "rightDoor", "leftMirror", "rightMirror",
]);
const MAX_STEP = 1 / 144;
const TAU = Math.PI * 2;
const asphalt = { kind: "asphalt", height: 0, grip: 1, power: 1, drag: 1 };
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
const amount = (n) => clamp(Number.isFinite(n) ? n : 0, 0, 1);
const blend = (from, to, k, dt) => to + (from - to) * Math.exp(-k * dt);
const dot = (ax, ay, bx, by) => ax * bx + ay * by;
const spin = (x, y, xx, yy) => x * yy - y * xx;
const drivenRear = Object.freeze({ compact: .55, sedan: .69, sport: .84, suv: .50, van: .53, rally: .48 });

// At large slip a sliding tyre loses some of its peak side force instead of
// clamping at the same value no matter how far sideways it is travelling.
function tyreForce(slip, stiffness, peak, falloff) {
  const ratio = Math.abs(slip * stiffness) / Math.max(.001, peak);
  const sliding = amount((ratio - 1) / 2.7);
  return Math.sign(slip) * peak * Math.min(ratio, 1) * (1 - falloff * sliding * (2 - sliding));
}

function box(entity) {
  const angle = entity.angle || 0;
  const halfLength = entity.length * .5, halfWidth = entity.width * .5;
  const fx = Math.cos(angle), fy = Math.sin(angle), sx = -fy, sy = fx;
  return { x: entity.x, y: entity.y, fx, fy, sx, sy, halfLength, halfWidth,
    reach: Math.hypot(halfLength, halfWidth),
    extentX: Math.abs(fx) * halfLength + Math.abs(sx) * halfWidth,
    extentY: Math.abs(fy) * halfLength + Math.abs(sy) * halfWidth };
}

function projectedRadius(b, x, y) {
  return Math.abs(dot(x, y, b.fx, b.fy)) * b.halfLength +
    Math.abs(dot(x, y, b.sx, b.sy)) * b.halfWidth;
}

// Separating axis test for two rectangles, followed by a contact point on the
// overlapping faces. Penetrations are always resolved away from the obstacle.
function contact(a, b) {
  const dx = a.x - b.x, dy = a.y - b.y;
  if (Math.abs(dx) >= a.extentX + b.extentX || Math.abs(dy) >= a.extentY + b.extentY) return;
  let depth = Infinity, nx = 0, ny = 0;
  for (const [ax, ay] of [[a.fx, a.fy], [a.sx, a.sy], [b.fx, b.fy], [b.sx, b.sy]]) {
    const offset = dot(dx, dy, ax, ay);
    const overlap = projectedRadius(a, ax, ay) + projectedRadius(b, ax, ay) - Math.abs(offset);
    if (overlap <= 0) return;
    if (overlap < depth) {
      depth = overlap;
      const sign = offset < 0 ? -1 : 1;
      nx = ax * sign; ny = ay * sign;
    }
  }
  const tx = -ny, ty = nx,
    centerA = dot(a.x, a.y, tx, ty), centerB = dot(b.x, b.y, tx, ty),
    acrossA = projectedRadius(a, tx, ty), acrossB = projectedRadius(b, tx, ty),
    lo = Math.max(centerA - acrossA, centerB - acrossB),
    hi = Math.min(centerA + acrossA, centerB + acrossB),
    face = dot(a.x, a.y, nx, ny) - projectedRadius(a, nx, ny) + depth * .5;

  // If the car struck with a corner rather than a full side, use the leading
  // vertex along the tangent; otherwise use the center of the face in contact.
  const forwardNormal = dot(nx, ny, a.fx, a.fy), sideNormal = dot(nx, ny, a.sx, a.sy);
  const target = Math.min(Math.abs(forwardNormal), Math.abs(sideNormal)) > .18
    ? centerA - Math.sign(forwardNormal) * a.halfLength * dot(a.fx, a.fy, tx, ty) -
      Math.sign(sideNormal) * a.halfWidth * dot(a.sx, a.sy, tx, ty)
    : (lo + hi) * .5;
  const across = lo <= hi ? clamp(target, lo, hi) : (lo + hi) * .5;
  return { depth, nx, ny, tx, ty, x: nx * face + tx * across, y: ny * face + ty * across };
}

function walls(layout) {
  const { width: w, height: h } = layout;
  return [
    { x: -18, y: h / 2, length: 36, width: h + 72, kind: "wall" },
    { x: w + 18, y: h / 2, length: 36, width: h + 72, kind: "wall" },
    { x: w / 2, y: -18, length: w + 72, width: 36, kind: "wall" },
    { x: w / 2, y: h + 18, length: w + 72, width: 36, kind: "wall" },
  ];
}

const gearShift = [0, 33, 62, 92, 123, 164];
function chooseGear(current, speed, throttle, ratio) {
  let selected = Math.max(1, current);
  if (selected < 5 && speed > gearShift[selected] * ratio * (.89 + throttle * .18)) selected++;
  else if (selected > 1 && speed < gearShift[selected - 1] * ratio * .76) selected--;
  return selected;
}

function initialCar(spawn, id) {
  const type = Object.hasOwn(VEHICLE_PROFILES, spawn.type) ? spawn.type : "compact";
  const profile = profileFor(type);
  return {
    id, type, kind: "car", label: spawn.label ?? profile.label, color: spawn.color ?? "#789ea7",
    width: spawn.width > 0 ? spawn.width : profile.width,
    length: spawn.length > 0 ? spawn.length : profile.length,
    x: spawn.x, y: spawn.y, angle: spawn.angle ?? 0,
    vx: 0, vy: 0, yaw: 0, steer: 0, roll: 0, pitch: 0,
    z: 0, vz: 0, grounded: true, surface: "asphalt",
    speed: 0, rpm: 900, gear: 1, skid: 0, scrape: 0, condition: 1,
    throttle: 0, brake: 0, handbrake: 0,
    panels: Object.fromEntries(PANELS.map((name) => [name, 1])),
  };
}

export function createParking(layout) {
  const map = layout.obstacles ?? [];
  const staticSolids = [...walls(layout), ...map.filter(o =>
    o.kind !== "car" && o.solid !== false && o.width > 0 && o.length > 0)];
  const staticBoxes = staticSolids.map(o => ({ ...box(o), height: o.height }));
  const spawn = () => {
    const first = initialCar(layout.spawn, layout.spawn.id ?? "spawn");
    const seen = new Set([first.id]);
    return [first, ...map.flatMap((o, index) => {
      if (o.kind !== "car") return [];
      let id = o.id ?? `parked-${index}`;
      while (seen.has(id)) id = `${id}-${index}`;
      seen.add(id);
      return [initialCar(o, id)];
    })];
  };
  const vehicles = spawn();
  const state = {
    time: 0, car: vehicles[0], inCar: true, vehicles, parts: [], sparks: [], tracks: [], events: [],
  };
  let collisionBoxes = staticBoxes;
  const rallyHandling = layout.handling === "rally";
  let timers = new WeakMap(), seed = 0xa127acdd;
  const surfaceAt = typeof layout.surfaceAt === "function" ? layout.surfaceAt : null;
  function clock(c) {
    if (!timers.has(c)) timers.set(c, { reverseDelay: 0, impactAt: 0, scrapeAt: 0, markAt: 0 });
    return timers.get(c);
  }
  function reset() {
    state.time = 0;
    vehicles.splice(0, vehicles.length, ...spawn());
    state.car = vehicles[0];
    state.inCar = true;
    state.parts.length = state.sparks.length = state.tracks.length = state.events.length = 0;
    timers = new WeakMap();
    seed = 0xa127acdd;
  }

  function exitVehicle() {
    const c = state.car;
    if (!state.inCar || Math.hypot(c.vx, c.vy) > 8 || c.speed > 8) return false;
    c.vx = c.vy = c.yaw = c.speed = 0;
    c.steer = c.roll = c.pitch = c.throttle = c.brake = c.handbrake = c.skid = c.scrape = 0;
    c.gear = 1; c.rpm = 900;
    state.inCar = false;
    state.events.length = 0;
    return true;
  }

  function enterVehicle(id) {
    if (state.inCar) return false;
    const target = vehicles.find(c => c.id === id);
    if (!target) return false;
    state.car = target;
    state.inCar = true;
    timers.set(target, { reverseDelay: 0, impactAt: state.time, scrapeAt: state.time, markAt: state.time });
    return true;
  }

  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  function damage(c, name, strike, hit, b) {
    const last = c.panels[name];
    if (last <= 0) return;
    const next = Math.max(0, last - strike);
    c.panels[name] = next < .045 ? 0 : next;
    if (c.panels[name] > 0) return;
    const power = clamp(.24 + strike * .75, .24, 1);
    state.events.push({ kind: "detach", power, x: hit.x, y: hit.y, vehicleId: c.id });
    const plus = name.startsWith("right") ? 1 : -1,
      longitudinal = name === "frontBumper" || name === "hood" ? 1 :
        name === "rearBumper" || name === "trunk" ? -1 : 0;
    const sx = longitudinal ? b.fx * longitudinal : b.sx * plus;
    const sy = longitudinal ? b.fy * longitudinal : b.sy * plus;
    const x = hit.x + sx * .6, y = hit.y + sy * .6;
    state.parts.push({ x, y, angle: c.angle, name, vehicleId: c.id, color: c.color, age: 0, life: 99,
      vx: c.vx * .44 + sx * (12 + power * 24) + (random() - .5) * 28,
      vy: c.vy * .44 + sy * (12 + power * 24) + (random() - .5) * 28,
      spin: (random() - .5) * (5 + power * 11) });
  }

  function spreadDamage(c, hit, b, power, scrape, dt) {
    const nose = -dot(hit.nx, hit.ny, b.fx, b.fy), side = -dot(hit.nx, hit.ny, b.sx, b.sy);
    const along = dot(hit.x - b.x, hit.y - b.y, b.fx, b.fy) / b.halfLength;
    const lateral = dot(hit.x - b.x, hit.y - b.y, b.sx, b.sy) / b.halfWidth;
    const durability = profileFor(c.type).toughness;
    power /= durability;
    scrape /= durability;
    const hitSide = side > .15 || (Math.abs(side) <= .15 && lateral > 0) ? "right" : "left";
    if (Math.abs(nose) > .42 && power > 0) {
      const front = nose > 0;
      damage(c, front ? "frontBumper" : "rearBumper", 1.28 * power, hit, b);
      damage(c, front ? "hood" : "trunk", .76 * power, hit, b);
    }
    const flank = power * (Math.abs(side) * .88 + (Math.abs(lateral) > .67 ? .16 : 0));
    if (flank > .035 || (scrape > 0 && Math.abs(side) > .4)) {
      damage(c, hitSide + "Door", flank * .82 + scrape * dt * .64, hit, b);
      damage(c, hitSide + "Mirror", flank * (along > -.6 ? 1.68 : 1.07) + scrape * dt * 1.38, hit, b);
    }
    c.condition = clamp(c.condition - power * .078 - scrape * dt * .024, .17, 1);
  }

  function emitSparks(hit, power, vx, vy) {
    const across = dot(vx, vy, hit.tx, hit.ty);
    const s = across < 0 ? -1 : 1;
    const n = Math.round(2 + power * 5);
    for (let i = 0; i < n; i++) {
      const burst = 11 + random() * 36 + Math.abs(across) * .3;
      const rebound = 8 + random() * 27;
      const life = .16 + random() * .28;
      state.sparks.push({ x: hit.x + hit.nx * .5, y: hit.y + hit.ny * .5, age: 0, life,
        vx: -s * hit.tx * burst + hit.nx * rebound,
        vy: -s * hit.ty * burst + hit.ny * rebound });
    }
  }

  function resolve(c, dt, memory, dynamic) {
    const profile = profileFor(c.type);
    for (let pass = 0; pass < 3; pass++) {
      let found = false, body = box(c);
      for (const solid of collisionBoxes) {
        const other = solid.vehicle;
        if (surfaceAt && c.z > (other ? other.z + 7 : solid.height ?? 7)) continue;
        if (surfaceAt && other && other.z > c.z + 7) continue;
        const b = body, hit = contact(b, solid);
        if (!hit) continue;
        found = true;
        const { nx, ny, tx, ty } = hit;
        const rx = hit.x - c.x, ry = hit.y - c.y;
        const mobile = dynamic && other;
        const ratio = mobile ? profile.mass / profileFor(other.type).mass : 0;
        const vx = c.vx - c.yaw * ry - (mobile ? other.vx : 0);
        const vy = c.vy + c.yaw * rx - (mobile ? other.vy : 0);
        const speedIn = Math.max(0, -dot(vx, vy, nx, ny));
        const tangent = dot(vx, vy, tx, ty);
        const separation = (hit.depth + .018) / (1 + ratio);
        c.x += nx * separation;
        c.y += ny * separation;
        if (mobile) {
          other.x -= nx * separation * ratio;
          other.y -= ny * separation * ratio;
          Object.assign(solid, box(other));
        }
        body = box(c);

        const arm = spin(rx, ry, nx, ny);
        const inertia = 44 * profile.inertia;
        const scrimmage = rallyHandling && mobile && speedIn < 37;
        const rebound = other ? ((scrimmage ? .12 : .032) + .065 * amount(speedIn / 130)) *
          Math.sqrt(profileFor(other.type).mass / profile.mass) : (.055 + .08 * amount(speedIn / 130));
        const normal = speedIn * (1 + rebound) /
          (1 + arm * arm / inertia + ratio);
        c.vx += nx * normal; c.vy += ny * normal;
        if (mobile) { other.vx -= nx * normal * ratio; other.vy -= ny * normal * ratio; }
        c.yaw = clamp(c.yaw + arm * normal / inertia * (scrimmage ? .63 : 1), -6.4, 6.4);
        const armT = spin(rx, ry, tx, ty);
        const frictionLimit = normal * .36 + dt * 24;
        const friction = clamp(tangent / (1 + armT * armT / inertia + ratio), -frictionLimit, frictionLimit);
        c.vx -= tx * friction; c.vy -= ty * friction;
        if (mobile) { other.vx += tx * friction * ratio; other.vy += ty * friction * ratio; }
        c.yaw = clamp(c.yaw - armT * friction / inertia, -6.4, 6.4);
        if (pass) continue;
        // A fast tangent with modest compression is a graze, even when the
        // main hit is too soft to dent a bumper. Show sparks before a crash.
        const lateral = Math.abs(dot(nx, ny, b.sx, b.sy));
        const sliding = speedIn < 38 && (lateral > .34 || c.skid > .28) && Math.abs(tangent) > 18;
        const scrape = sliding ? amount((Math.abs(tangent) - 13) / 86) : 0;
        if (scrape > 0) {
          c.scrape = Math.max(c.scrape, scrape);
          if (state.time >= memory.scrapeAt) {
            memory.scrapeAt = state.time + .054 + random() * .044;
            emitSparks(hit, scrape, vx, vy);
            state.events.push({ kind: "scrape", power: scrape, x: hit.x, y: hit.y });
          }
        }
        let power = 0;
        if (speedIn > 17 && state.time >= memory.impactAt) {
          memory.impactAt = state.time + .092;
          power = amount((speedIn - 11) / 117);
          state.events.push({ kind: "impact", power, x: hit.x, y: hit.y, vehicleId: c.id });
          if (power > .43) emitSparks(hit, power, vx, vy);
          c.pitch = clamp(c.pitch - dot(nx, ny, b.fx, b.fy) * power * .61, -1, 1);
          c.roll = clamp(c.roll - dot(nx, ny, b.sx, b.sy) * power * .73, -1, 1);
        }
        if (power > 0 || scrape > 0) {
          const receivingMass = other ? profileFor(other.type).mass : profile.mass;
          spreadDamage(c, hit, b, power * (other ? Math.sqrt(receivingMass / profile.mass) : 1), scrape, dt);
          if (other) {
            // Parked cars keep their handbrake on but take the same local damage
            // on the corresponding surface. Parts remember which car shed them.
            spreadDamage(other, { ...hit, nx: -nx, ny: -ny }, solid,
              power * .78 * Math.sqrt(profile.mass / receivingMass), scrape * .68, dt);
          }
        }
      }
      if (!found) break;
    }
  }

  function vehicle(c, dt, command, dynamic) {
    const profile = profileFor(c.type), ratio = profile.topSpeed / 181, memory = clock(c);
    const surface = surfaceAt ? surfaceAt(c.x, c.y) ?? asphalt : asphalt;
    const planted = c.grounded;
    const traction = planted ? (surface.grip ?? 1) : .014;
    const drivePower = planted ? (surface.power ?? 1) : 0;
    const resistance = planted ? (surface.drag ?? 1) : .13;
    c.steer = blend(c.steer, command.steer, layout.inputResponse?.steer ?? 15, dt);
    c.throttle = blend(c.throttle, command.throttle, layout.inputResponse?.throttle ?? 12, dt);
    c.brake = blend(c.brake, command.brake, layout.inputResponse?.brake ?? 20, dt);
    c.handbrake = blend(c.handbrake, command.handbrake, layout.inputResponse?.handbrake ?? 19, dt);
    const fx = Math.cos(c.angle), fy = Math.sin(c.angle), sx = -fy, sy = fx;
    const u = dot(c.vx, c.vy, fx, fy), v = dot(c.vx, c.vy, sx, sy);
    const over = Math.hypot(u, v);
    const wantsReverse = command.brake > .13 && command.throttle < .05;
    if (wantsReverse && over < 5.2 && c.gear > 0) {
      memory.reverseDelay += dt;
      if (memory.reverseDelay >= .24) { c.gear = -1; memory.reverseDelay = 0; }
    } else if (!wantsReverse || over > 7.5) memory.reverseDelay = 0;
    if (c.gear < 0 && !wantsReverse && (command.throttle > .06 || over < 1.4) && u > -4.4) c.gear = 1;
    if (c.gear > 0) c.gear = chooseGear(c.gear, Math.max(0, u), c.throttle, ratio);
    const reverse = c.gear < 0;
    const torque = (.72 + c.condition * .28) * (1 - .08 * (Math.max(1, c.gear) - 1));
    let gas = 0;
    if (reverse && wantsReverse) {
      gas = -c.brake * (58 * Math.sqrt(profile.acceleration / 136)) * Math.max(0, 1 - (Math.abs(Math.min(0, u)) / profile.reverse) ** 2) * torque;
    } else if (!reverse && u > -4.4) {
      gas = c.throttle * profile.acceleration * Math.max(.025, 1 - (Math.max(0, u) / profile.topSpeed) ** 3) * torque;
    }

    gas *= drivePower;
    if(rallyHandling && !reverse && u > -2 && c.brake < .25){
      gas += command.boost * drivePower * 175 * (1 - amount((u - 143) / 77));
    }
    const effectiveBrake = reverse ? command.throttle : c.brake;
    // At low speed the brakes may bring the longitudinal component exactly to
    // zero; the brake alone cannot reverse it until the gear has engaged.
    const drag = .29 + Math.abs(u) * .0014;
    const rolling = Math.abs(u) > .3 ? 5 * resistance : 0;
    const opposed = Math.sign(u) * Math.min(Math.abs(u) / dt,
      Math.abs(u) * drag * resistance + rolling + (effectiveBrake * 228 + c.handbrake * 46) * traction / Math.sqrt(profile.mass));
    const longitudinal = gas - opposed;
    const speedSteer = rallyHandling ? amount((over - 33) / 88) : 0;
    const correcting = Math.max(amount((-c.yaw * c.steer - .06) / .70),
      amount((v * c.steer - 1.5) / 12));
    // Keep the low-speed lock, with less road-wheel angle for a fast input.
    // Leave room for deliberate countersteer and a turn on the handbrake.
    const steerLimit = 1 - speedSteer * (.52 - correcting * .31) * (1 - c.handbrake * .65);
    const steerAngle = c.steer * profile.steering * (.66 - .29 * amount(Math.abs(u) / (115 * ratio))) * steerLimit;
    const axle = c.length * (6.4 / CAR_SIZE.length);
    // Slip is measured separately at each contact patch. Longitudinal
    // acceleration moves load rearward, braking forward; using that patch
    // for drive/brake leaves less tread available to turn.
    const cosSteer = Math.cos(steerAngle), sinSteer = Math.sin(steerAngle);
    const frontSlip = u * sinSteer - (v + c.yaw * axle) * cosSteer;
    const rearSlip = -(v - c.yaw * axle);
    const grip = Math.min(1, .16 + over * .115) * profile.grip / Math.pow(profile.mass, .21) * traction;
    const transfer = clamp(longitudinal / 830, -.22, .17);
    const brakeShare = effectiveBrake * .36;
    const driveDemand = Math.abs(gas) / Math.max(100, 145 * traction * profile.grip);
    const turnDemand = amount(Math.abs(c.steer) * .68 + Math.abs(v) / 39 - .12);
    const rollingSpeed = amount((Math.abs(u) - 21) / 42);
    const rearMix = drivenRear[c.type];
    const drift = planted ? (surface.drift ?? 1) : 1;
    const powerSlide = amount((driveDemand * rearMix - .18 / drift) * 2.45 * drift) * turnDemand * rollingSpeed;
    const frontLimit = 126 * grip * (1 - transfer) *
      (1 - brakeShare * .55 - Math.min(.13, driveDemand * (1 - rearMix) * .17));
    const driftRelease = rallyHandling && planted ? (1 - c.handbrake) ** 2 : 0;
    const rearLimit = 115 * grip * (planted ? surface.rearGrip ?? 1 : 1) * (1 + transfer) *
      (1 - c.handbrake * .92) * (1 - brakeShare - powerSlide * (.77 - driftRelease * .30));
    const catching = v * c.steer > 0 && rearSlip * c.yaw > 0 ? amount((Math.abs(v) - 9) / 24) : 0;
    const counter = c.yaw * c.steer < 0 ? amount((Math.abs(c.steer) - .07) / .64) : 0;
    const recovery = (drift - 1) * (1 - c.handbrake) * Math.max(catching, counter);
    // A drive slide or a wet landing should build and then recover its lateral
    // force progressively. Nothing snaps the car's angle or velocity.
    const loose = amount((Math.abs(v) / Math.max(34, over) - .105) / .42);
    const regain = driftRelease * (.24 + loose * .29);
    const frontWheel = tyreForce(frontSlip, 13, frontLimit * (1 + catching * .24 * drift), .14);
    const front = frontWheel * cosSteer;
    const rear = tyreForce(rearSlip, 10.1 - c.handbrake * 7.8, rearLimit * (1 + recovery * .61 + regain),
      .26 + powerSlide * .24 + (drift - 1) * .17 - recovery * .19 - driftRelease * .13);
    const lat = front + rear;
    const cornerScrub = -frontWheel * sinSteer * .42;
    const stabilize = driftRelease * (1.48 + speedSteer * 1.85 + loose * 3.8 + correcting * .55 +
      (c.type === "rally" ? loose * 1.85 : 0));
    c.yaw += ((front - rear) * axle / (48 * profile.inertia) - c.yaw * (planted ? 1.36 + Math.max(0, 1 - grip) * 3.8 + (drift - 1) * .88 + recovery * 3.2 + stabilize : .39)) * dt;
    c.yaw = clamp(c.yaw, -6.4, 6.4);
    if (over < 1.4 && Math.abs(gas) < 3) {
      c.vx *= Math.exp(-dt * 11); c.vy *= Math.exp(-dt * 11);
      c.yaw *= Math.exp(-dt * 15);
    }
    c.vx += (fx * (longitudinal + cornerScrub) + sx * lat) * dt;
    c.vy += (fy * (longitudinal + cornerScrub) + sy * lat) * dt;
    c.x += c.vx * dt; c.y += c.vy * dt;
    c.angle += c.yaw * dt;
    if (Math.abs(c.angle) > TAU) c.angle %= TAU;
    c.pitch = blend(c.pitch, clamp(-longitudinal / 175, -1, 1), 8, dt);
    c.roll = blend(c.roll, clamp(-lat / 139, -1, 1), 7.2, dt);
    const tyre = amount((Math.max(Math.abs(frontSlip) * .65, Math.abs(rearSlip)) - 5) / 28);
    const slide = amount((Math.abs(v) - 4.5) / Math.max(15, over * .43));
    const lock = c.handbrake * amount((over - 15) / 62);
    c.skid = blend(c.skid, amount(tyre * .72 + slide * .29 + lock * .64), 10, dt);
    c.scrape *= Math.exp(-dt * 7);
    resolve(c, dt, memory, dynamic);
    if (surfaceAt) {
      const after = surfaceAt(c.x, c.y) ?? asphalt;
      const floor = after.height ?? 0;
      if (planted && c.z - floor <= .25) {
        c.vz = clamp((floor - c.z) / dt, -36, 68);
        c.z = floor;
        c.grounded = true;
      } else {
        c.vz -= 154 * dt;
        c.z += c.vz * dt;
        if (c.z <= floor) {
          c.z = floor;
          c.vz = 0;
          c.grounded = true;
        } else c.grounded = false;
      }
      c.surface = c.grounded ? after.kind : "air";
    }

    c.speed = Math.hypot(c.vx, c.vy);
    const engineSpeed = Math.abs(dot(c.vx, c.vy, Math.cos(c.angle), Math.sin(c.angle)));
    const engagement = reverse ? profile.reverse + 1 : gearShift[c.gear] * 1.19 * ratio;
    const power = reverse && wantsReverse ? c.brake : c.throttle;
    const wanted = clamp(900 + engineSpeed / engagement * 4560 + power * 720 + c.skid * power * 320, 900, 6500);
    c.rpm = blend(c.rpm, wanted, 9.5, dt);
    if (c.grounded && (c.skid > .28 || (c.surface === "mud" && c.speed > 18)) && c.speed > 13 && state.time >= memory.markAt) {
      memory.markAt = state.time + .04;
      for (const side of [-1, 1]) {
        const f = -c.length * (7.3 / CAR_SIZE.length), cross = side * c.width * (4.65 / CAR_SIZE.width);
        state.tracks.push({ x: c.x + fx * f + sx * cross, y: c.y + fy * f + sy * cross,
          angle: Math.atan2(c.vy, c.vx), age: 0, life: c.surface === "mud" ? 22 : 15, power: c.skid,
          ...(c.surface === "mud" ? { length: Math.max(2.4, c.speed * .041), width: 1.55, mud: true } : {}) });
      }
      if (state.tracks.length > 420) state.tracks.splice(0, state.tracks.length - 420);
    }
  }

  function debris(dt) {
    for (const p of state.parts) {
      p.age += dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.angle += p.spin * dt;
      p.vx *= Math.exp(-dt * 1.8); p.vy *= Math.exp(-dt * 1.8);
      p.spin *= Math.exp(-dt * 2.2);
      if (Math.abs(p.vx) + Math.abs(p.vy) > .08) {
        for (const solid of collisionBoxes) {
          if (Math.abs(p.x - solid.x) > solid.reach + 3 || Math.abs(p.y - solid.y) > solid.reach + 3) continue;
          const hit = contact(box({ ...p, length: 3.2, width: 2.7 }), solid);
          if (!hit) continue;
          p.x += hit.nx * (hit.depth + .03); p.y += hit.ny * (hit.depth + .03);
          const bump = dot(hit.nx, hit.ny, p.vx, p.vy);
          if (bump < 0) {
            p.vx -= hit.nx * bump * 1.36; p.vy -= hit.ny * bump * 1.36;
            p.spin *= -.53;
          }
        }
      }
    }
    for (const s of state.sparks) {
      s.age += dt; s.x += s.vx * dt; s.y += s.vy * dt;
      s.vx *= Math.exp(-dt * 4); s.vy *= Math.exp(-dt * 4);
    }
    for (const t of state.tracks) t.age += dt;
  }

  function normalize(input) {
    return {
      steer: clamp(Number.isFinite(input.steer) ? input.steer : 0, -1, 1),
      throttle: amount(input.throttle), brake: amount(input.brake),
      handbrake: amount(Number(input.handbrake)), boost: amount(input.boost),
    };
  }
  function colliders(exclude) {
    return [...staticBoxes, ...vehicles.filter(c => c !== exclude)
      .map(vehicle => ({ ...box(vehicle), vehicle }))];
  }
  function integrate(dt, driven, dynamic) {
    state.events.length = 0;
    if (!Number.isFinite(dt) || dt <= 0) return;
    dt = Math.min(.25, dt);
    const n = Math.ceil(dt / MAX_STEP), h = dt / n;
    if (!dynamic) collisionBoxes = colliders(state.inCar ? state.car : null);
    for (let i = 0; i < n; i++) {
      state.time += h;
      for (const [c, command] of driven) {
        if (dynamic) collisionBoxes = colliders(c);
        vehicle(c, h, command, dynamic);
      }
      debris(h);
    }
    state.parts = state.parts.filter(p => p.age < p.life);
    state.sparks = state.sparks.filter(s => s.age < s.life);
    state.tracks = state.tracks.filter(t => t.age < t.life);
  }
  function step(dt, input = {}) {
    integrate(dt, state.inCar ? [[state.car, normalize(input)]] : [], false);
  }
  function stepFleet(dt, commands) {
    const inputFor = (id) => commands instanceof Map ? commands.get(id) : commands?.[id];
    integrate(dt, vehicles.map(c => [c, normalize(inputFor(c.id) ?? {})]), true);
  }
  return { state, step, stepFleet, reset, exitVehicle, enterVehicle, get solids() { return [...staticSolids, ...vehicles]; } };
}
