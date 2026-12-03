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

// A small mandrill-style portrait, rather than a crosshair: swept tawny cheeks,
// indigo cheek ridges, central rust nose, and a pale one-pixel silhouette.
const face = [
  ".......LLL.......",
  ".....LLDDDLL.....",
  "....LDOOFOODL....",
  "..LLDOOFFFOODLL..",
  ".LDDOOFFFFFOODDL.",
  ".LDKOFWOFOWFOKDL.",
  ".LDDOFEDFDEFODDL.",
  "..LDOFKCDCCKODL..",
  "..LDOFKCRCKODL...",
  "...LDFKCRCKFDL...",
  "...LDFKCRCKFDL...",
  "....LDFMKMFDL....",
  "....LDOQQQODL....",
  ".....LDDPDDL.....",
  "......LLLLL......",
];

const faceInk: Readonly<Record<string, string>> = {
  L: "#f6e2a8", D: "#302922", O: "#975231", F: "#c78042",
  K: "#39576b", C: "#79b7c1", E: "#211c1b", W: "#eac987",
  R: "#a95854", M: "#e9ab83", Q: "#d0a669", P: "#9b6b4c",
};

export function drawBaboonCursor(canvas: HTMLCanvasElement): void {
  canvas.width = 17;
  canvas.height = 15;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;
  for (const [y, pattern] of face.entries()) {
    for (const [x, code] of [...pattern].entries()) {
      if (!faceInk[code]) continue;
      ctx.fillStyle = faceInk[code];
      ctx.fillRect(x, y, 1, 1);
    }
  }
}
