type MapPoint = { x: number; y: number };

const mapWidth = 480;
const mapHeight = 270;
const deadZone = .17;
const fullSpeed = 246;
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

export function advanceMapCursor(point: MapPoint, xAxis: number, yAxis: number, dt: number): MapPoint {
  const x = Number.isFinite(xAxis) ? xAxis : 0;
  const y = Number.isFinite(yAxis) ? yAxis : 0;
  const radius = Math.hypot(x, y);
  // Dead zone and speed are radial: diagonals are neither faster nor harder to start.
  const effort = clamp((radius - deadZone) / (1 - deadZone), 0, 1);
  const velocity = radius ? fullSpeed * (.34 * effort + .66 * effort ** 1.65) / radius : 0;
  const tick = Number.isFinite(dt) ? clamp(dt, 0, .08) : 0;
  return {
    x: clamp(point.x + x * velocity * tick, 0, mapWidth),
    y: clamp(point.y + y * velocity * tick, 0, mapHeight),
  };
}

export function mapTarget(point: MapPoint, points: readonly MapPoint[], maxDistance = 13): number {
  if (Number.isNaN(maxDistance) || maxDistance < 0) return -1;
  let index = -1;
  let best = maxDistance ** 2;
  for (const [j, marker] of points.entries()) {
    const dist = (marker.x - point.x) ** 2 + (marker.y - point.y) ** 2;
    if (dist <= best && (index < 0 || dist < best)) {
      index = j;
      best = dist;
    }
  }
  return index;
}

export function mapStickActive(x: number, y: number): boolean {
  return Math.hypot(Number.isFinite(x) ? x : 0, Number.isFinite(y) ? y : 0) > deadZone;
}

export function mapChromeHidden(mode: boolean, moving: boolean, target: number, manual: boolean): boolean {
  return mode && (moving || target < 0 || manual);
}

// A conventional northwest arrow with a pale rim so the tip also reads on water.
const arrow = [
  "l...............",
  "ll..............",
  "lbl.............",
  "lbbl............",
  "lbbbl...........",
  "lbbbbl..........",
  "lbbbbbl.........",
  "lbbbbbbl........",
  "lbbbbbbbl.......",
  "lbbbbbbbbl......",
  "lbbbbllllll.....",
  "lbbllbbl........",
  "lbll.bbl........",
  "ll....bbl.......",
  "l.....bbl.......",
  ".......bbl......",
  ".......ll.......",
];

const ink: Readonly<Record<string, string>> = { l: "#f6e2a8", b: "#172d24" };

export function drawMapCursor(canvas: HTMLCanvasElement): void {
  canvas.width = 16;
  canvas.height = arrow.length;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;
  for (const [y, pattern] of arrow.entries()) {
    for (const [x, code] of [...pattern].entries()) {
      if (!ink[code]) continue;
      ctx.fillStyle = ink[code];
      ctx.fillRect(x, y, 1, 1);
    }
  }
}
