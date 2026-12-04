import { line, rect } from "./art.js";
import { footLength, legArt } from "./flight-legs.js";

const wood = ["#b2b98b", "#adb587", "#b8bd90", "#a9b186", "#b5b98a"];
const grain = ["#a5ad81", "#adb486", "#aab184", "#bfc196"];
const dust = "#d4cda2";

function beamSpan(y, t) {
  // Window light fans over the floor without creating another solid surface.
  const f = (y - 19) / 160;
  const draft = Math.sin(t * 0.62) * 2;
  return [241 - 131 * f + draft, 302 - 61 * f + draft];
}

export function drawFlyRoom(g, t = 0) {
  rect(g, 0, 0, 320, 180, "#7b8966");
  rect(g, 5, 5, 310, 170, "#b2b98b");
  // Flooring is flat in world Y; widening plank spacing implies a low oblique camera.
  const seams = [19, 31, 45, 62, 82, 105, 132, 163, 175];
  for (let i = 1; i < seams.length; i++) {
    const top = seams[i - 1], bottom = seams[i];
    rect(g, 6, top, 308, bottom - top, wood[(i - 1) % wood.length]);
    rect(g, 6, bottom - 1, 308, 1, "#929c74");
    rect(g, 6, bottom, 308, 1, "#c0c69a");
    const stagger = 37 + (i * 73) % 228;
    rect(g, stagger, top + 1, 1, bottom - top - 2, "#99a078");
    rect(g, stagger + 1, top + 1, 1, bottom - top - 2, "#bcc092");
    for (let j = 0; j < 11; j++) {
      const x = 10 + (i * 33 + j * 57) % 268;
      const y = top + 2 + (j * 7 + i) % Math.max(1, bottom - top - 5);
      const n = Math.min(308 - x, 3 + (j * 13 + i) % (10 + i * 2));
      rect(g, x, y, n, 1, grain[(i + j) % grain.length]);
      if ((j + i) % 3 === 0) rect(g, x + 3, y + 1, Math.max(2, n - 5), 1, "#b8be90");
    }
  }
  for (const [x, y] of [[74, 54], [248, 75], [57, 117], [207, 151]]) {
    line(g, x - 12, y, x + 11, y, "#a2aa7e");
    rect(g, x - 5, y - 1, 10, 3, "#a6ac80");
    rect(g, x - 2, y, 4, 1, "#929a74");
    line(g, x - 8, y - 2, x + 8, y - 2, "#bfc396");
  }
  g.save();
  g.globalAlpha = 0.31;
  for (let y = 19; y < 175; y++) {
    const [left, right] = beamSpan(y, t);
    rect(g, left - 3, y, right - left + 6, 1, "#cfd19b");
    rect(g, left, y, right - left, 1, "#d5d5a4");
    if (y > 22) {
      // The window's mullion and the edge of the moving fabric.
      const stripe = left + (right - left) * .51;
      rect(g, stripe, y, 2 + (y - 19) / 58, 1, "#a1aa81");
      rect(g, left - 2, y, 5 + Math.sin(t * 1.15 + y * .026) * 2, 1, "#a9ad84");
    }
  }
  g.restore();

  rect(g, 5, 5, 310, 13, "#8b9673");
  rect(g, 5, 18, 310, 2, "#a1a982");
  rect(g, 6, 20, 308, 1, "#c4c49a");
  rect(g, 236, 5, 68, 13, "#546953");
  rect(g, 239, 5, 62, 10, "#adbc9b");
  rect(g, 240, 6, 60, 2, "#cad0a7");
  rect(g, 268, 5, 3, 10, "#788968");
  rect(g, 232, 15, 75, 2, "#bcc193");
  for (let j = 0; j < 5; j++) {
    const edge = 231 + j * 3, sway = Math.sin(t * 1.12 + j * .41) * 2;
    line(g, edge, 5, edge + sway, 13 - j % 3, j % 2 ? "#b9b590" : "#c8c39b");
    rect(g, edge + sway, 12 - j % 3, 2, 1, "#d5cba0");
  }
  for (let i = 0; i < 10; i++) {
    const y = 20 + ((i * 29 + t * (2 + i % 3)) % 151);
    const [left, right] = beamSpan(y, t);
    const x = left + 4 + (right - left - 8) * (0.5 + Math.sin(i * 2.4 + t * .16) * .44);
    // Faint and single-pixel: no overlap with the bait's bright two-tone silhouette.
    if (Math.sin(t * .7 + i) > -0.5) rect(g, x, y, 1, 1, dust);
  }
  rect(g, 0, 0, 320, 5, "#606e54");
  rect(g, 0, 175, 320, 5, "#606e54");
  rect(g, 0, 0, 5, 180, "#606e54");
  rect(g, 315, 0, 5, 180, "#606e54");
  rect(g, 5, 5, 1, 170, "#a5ad80");
  rect(g, 314, 5, 1, 170, "#a5ad80");
  for (const x of [2, 316])
    for (const y of [2, 176]) rect(g, x, y, 2, 2, "#9fa480");
}

export function drawFlyAnimal(g, state, time = 0) {
  const { x, y, wings, grooming } = state;
  const z = state.z ?? 0;
  // Only the silhouette projects by altitude; shadow is always on the ground.
  const shadowWidth = z > 47 ? 5 : z > 12 ? 7 : 9;
  const shadowInk = z > 30 ? "#a5ac82" : "#818e69";
  rect(g, x - (shadowWidth - 1) / 2, y, shadowWidth, 1, shadowInk);
  if (z < 20) rect(g, x - (shadowWidth - 3) / 2, y + 1, shadowWidth - 2, 1, shadowInk);

  const angle = state.angle ?? 0;
  const cs = Math.cos(angle), sn = Math.sin(angle);
  const yy = y - z - 6.5 * Math.max(0, 1 - z / 12);
  const point = (u, v) => [x + u * cs - v * sn, yy + u * sn + v * cs];
  const pixel = (u, v, color) => rect(g, ...point(u, v), 1, 1, color);
  const stroke = (u, v, a, b, color) => line(g, ...point(u, v), ...point(a, b), color);
  const ink = "#2f382d", limb = "#4e5944", body = "#59634e", highlight = "#7a8367";
  const speed = Math.hypot(state.vx ?? 0, state.vy ?? 0);
  const walking = !wings && z <= 0 && speed > 1;
  const tuck = state.tuck ?? 0;
  // Heading turns the legs around the thorax in the floor plane. Their
  // drop is a separate world-vertical axis, exactly like the mosquito:
  // a fly turning around never ends up with its feet above its back.
  const legPoint = (u, v, drop) => [
    x + u * cs - v * sn,
    yy + (u * sn + v * cs) * .34 + drop,
  ];
  for (const side of [-1, 1]) {
    const color = side < 0 ? "#647052" : "#404b39";
    for (let leg = 0; leg < 3; leg++) {
      const sway = Math.sin(time * (walking ? 17 : 12) + leg * 1.7 + side) *
        (walking ? 1.6 : wings ? 1 : 0);
      const { hip, knee, kneeY, tip } = legArt(leg, side, tuck, sway);
      const root = legPoint(hip, side * 1.15, .5);
      const joint = legPoint(knee, side * 1.45, kneeY);
      const foot = legPoint(tip, side * 1.6, footLength(tuck) + side * .7 + sway * .45);
      if (grooming && leg === 2) {
        const brush = legPoint(4, side * 1.4, 2.8);
        line(g, ...root, ...brush, color);
        line(g, ...brush, ...legPoint(4 + Math.sin(time * 29 + side * .4) * 2, side, 1.1), color);
      } else {
        line(g, ...root, ...joint, color);
        line(g, ...joint, ...foot, color);
      }
    }
  }
  for (const side of [-1, 1]) {
    const flap = Math.round(Math.abs(Math.cos(time * 53)) * 4);
    if (wings) {
      const tip = side * (4 + flap);
      stroke(-1, side, -6, tip, "#e5e6bf");
      stroke(-2, side, -7, tip - side * 2, "#cad5b4");
      stroke(-4, tip - side, -7, tip - side * 2, "#b9c9ad");
      if (flap > 2) pixel(-6, tip - side, "#f0ebc8");
    } else {
      stroke(-1, side, -6, 2 * side, "#a6b492");
      stroke(-2, 2 * side, -5, 3 * side, "#c2cca8");
      pixel(-5, 2 * side, "#c7cfaa");
    }
  }
  for (let u = -5; u <= 3; u++) {
    const r = u === -5 || u === 3 ? 1 : 2;
    for (let v = -r; v <= r; v++)
      pixel(u, v, Math.abs(v) === r ? ink : u % 3 === 0 ? highlight : body);
  }
  pixel(4, 0, ink);
  for (const side of [-1, 1]) {
    pixel(3, side, "#755648");
    pixel(4, side, "#9d7057");
    pixel(5, side, limb);
  }
}

export function drawFlyRoomPreview(ctx, t = 0) {
  drawFlyRoom(ctx, t);
  drawFlyAnimal(ctx, {
    x: 144 + Math.sin(t * 1.3) * 42, y: 112 + Math.sin(t * .7) * 16,
    z: 20 + Math.sin(t * 2.1) * 11, wings: true, grooming: false,
    angle: Math.cos(t * 1.3) > 0 ? -0.18 : Math.PI + 0.19,
  }, t);
}
