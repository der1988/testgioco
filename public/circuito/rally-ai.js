const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
const mod = (x, length) => ((x % length) + length) % length;

function lateral(car, sample) {
  return -(car.x - sample.x) * Math.sin(sample.angle) + (car.y - sample.y) * Math.cos(sample.angle);
}

export function createArcadeRaceAI({ nearest, at, delta, roadWidth, circuitLength }) {
  const relativeArc = (forward, origin) => mod(forward - origin + circuitLength / 2, circuitLength) - circuitLength / 2;
  const half = roadWidth / 2;
  return (racer, fleet, lane, pace, level, context = {}) => {
    const closeness = nearest(racer.x, racer.y), speed = racer.speed;
    const anticipation = level.anticipation ?? 0;
    const look = 17 + speed * .28;
    const near = at(closeness.arc + 6), mid = at(closeness.arc + look), far = at(closeness.arc + look + 35 + anticipation);
    const midTurn = delta(mid.angle, near.angle), farTurn = delta(far.angle, mid.angle);
    const bend = Math.max(Math.abs(midTurn), Math.abs(farTurn));
    const roadOffset = lateral(racer, closeness);
    const bias = lane * (level.line ?? 1);
    const levelPace = level.speed ?? 1;
    // The inside line changes continuously with the shape of the bend, rather
    // than forcing every car to converge on the same invisible center point.
    const apex = clamp(midTurn * (levelPace > 1 ? 5 : 3.8) + farTurn * 1.5, -5, 5);
    const preferred = bias * (1 - clamp(bend / 2, 0, .66)) + apex;
    const margin = Math.max(4, half - (racer.width ?? 12) * .5 - 4);
    const pack = [];
    const trafficRange = Math.max(66, look + 32);
    for (const other of fleet) {
      if (other === racer || racer.id === other.id && racer.id !== undefined ||
          Math.abs(other.x - racer.x) > trafficRange || Math.abs(other.y - racer.y) > trafficRange ||
          Math.abs((other.z ?? 0) - (racer.z ?? 0)) > 8) continue;
      const p = nearest(other.x, other.y), gap = relativeArc(p.arc, closeness.arc);
      const otherOffset = lateral(other, p);
      if (gap > trafficRange || gap < -26 || p.distance > half + 12) continue;
      const tangentSpeed = Number.isFinite(other.vx) && Number.isFinite(other.vy)
        ? other.vx * Math.cos(p.angle) + other.vy * Math.sin(p.angle) : other.speed;
      const separation = ((racer.width ?? 12) + (other.width ?? 12)) * .5;
      const nose = ((racer.length ?? 22) + (other.length ?? 22)) * .5;
      pack.push({ gap, otherOffset, separation, nose, tangentSpeed: Math.max(0, tangentSpeed ?? 0) });
    }
    const leaderFound = pack.some(p => p.gap > -3 && p.gap < look + 23 &&
      Math.abs(p.otherOffset - preferred) < p.separation + 4 &&
      (p.gap < p.nose + 7 || p.tangentSpeed < speed + 7));
    let line = preferred;
    if (pack.length) {
      const passLanes = (levelPace < .9 ? .63 : .78) * margin;
      const candidates = [
        preferred,
        clamp(roadOffset, -margin, margin),
        preferred - 10, preferred + 10, -passLanes, passLanes,
      ];
      let best = Infinity;
      for (let i = 0; i < candidates.length; i++) {
        const candidate = clamp(candidates[i], -margin, margin);
        let cost = Math.abs(candidate - preferred) * (leaderFound ? .38 : .78) +
          Math.abs(candidate - roadOffset) * .26;
        for (const p of pack) {
          const closing = Math.max(0, speed - p.tangentSpeed);
          const hazard = p.nose + 9 + closing * .40;
          if (p.gap > hazard + 11 || p.gap < -p.nose - 2) continue;
          const time = clamp((p.gap + p.nose * .5) / Math.max(22, speed), .18, .72);
          // We cannot move to the other side instantly: cost the path there
          // as well as the intended passing line when cars run side by side.
          const phase = clamp(time * 1.2, .30, .88);
          const offset = roadOffset + (candidate - roadOffset) * phase;
          const distance = Math.min(Math.abs(p.otherOffset - candidate), Math.abs(p.otherOffset - offset));
          const clearance = p.separation + (p.gap < p.nose ? 3 : 1);
          const squeeze = clamp((clearance - distance) / clearance, 0, 1);
          cost += squeeze * (leaderFound ? 44 : 33) *
            clamp((hazard + 14 - Math.max(0, p.gap)) / 22, .15, 1);
        }
        // Bias by a different lane per rival without random per-frame changes.
        cost -= Math.sign(bias) * candidate * .025;
        if (cost < best) {
          best = cost;
          line = candidate;
        }
      }
    }
    // A very wide drift points away from the racing line, so aim back at the
    // actual tarmac entrance, not a shallow diagonal toward the next bend.
    const reversing = (racer.gear ?? 1) < 0;
    const out = closeness.distance > half + 13;
    const returning = reversing && closeness.distance > half - 4;
    if (out || returning) line = 0;
    const aiming = out || returning ? at(closeness.arc + 13) : mid;
    const tx = aiming.x - Math.sin(aiming.angle) * line;
    const ty = aiming.y + Math.cos(aiming.angle) * line;
    const wish = Math.atan2(ty - racer.y, tx - racer.x);
    const turn = delta(wish, racer.angle);
    const almostBackwards = Math.abs(turn) > 2.45;
    if ((out && almostBackwards && speed < 10) || (returning && Math.abs(turn) > 1.55 && speed < 27)) {
      // Brake allows the simulation to engage reverse. Steering is inverted
      // while backing up; changing gear and rejoining still takes real time.
      const reverseTurn = delta(wish, racer.angle + Math.PI);
      return { steer: clamp(-reverseTurn * 2.3, -1, 1), throttle: 0, brake: .72, handbrake: 0 };
    }
    if (reversing) {
      return { steer: 0, throttle: .15, brake: 0, handbrake: 0 };
    }
    const steady = Math.max(40, pace * levelPace - bend * 61);
    let targetSpeed = steady - Math.max(0, Math.abs(turn) - .32) * 31 -
      Math.max(0, closeness.distance - 15) * .32;
    if (out) targetSpeed = clamp(targetSpeed, 18, 45);
    if (speed < 14 && Math.abs(turn) > 1.3) targetSpeed = Math.max(20, targetSpeed);
    // If both lanes are occupied, lift or brake. A pilot that has already
    // opened enough space for a pass can stay on the power.
    for (const p of pack) {
      if (p.gap <= 0 || p.gap >= p.nose + 21 || Math.abs(p.otherOffset - roadOffset) > p.separation + 4) continue;
      const available = Math.abs(p.otherOffset - line) - p.separation;
      if (available > 4 && p.gap > p.nose + 1) continue;
      const follow = Math.max(10, p.tangentSpeed + (p.gap - p.nose - 3) * .85);
      targetSpeed = Math.min(targetSpeed, follow);
    }
    const throttle = clamp((targetSpeed - speed) * .027 + .33, .05, 1);
    const brake = speed > targetSpeed + 10 && speed > 22 ? clamp((speed - targetSpeed - 9) * .037, 0, .77) : 0;
    const steer = clamp(turn * 2.2 - (racer.yaw ?? 0) * .16, -1, 1);
    return { steer, throttle: brake ? 0 : throttle, brake, handbrake: 0 };
  };
}
