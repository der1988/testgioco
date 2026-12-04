import { drawGrasshopper, grasshopperPose, line, rect } from "./art.js";
import { grassPatches, hopperBounds, hopperFootGap, ledges, ledgeHeight } from "./jump.js";

const { left, right, ceiling, floor } = hopperBounds;
const W = 320, H = 180;

// Distant grasses use lower contrast than the three playable cover patches.
function distantGrass(ctx, x, y, height, t, tint) {
  const sway = Math.sin(t * 0.94 + x * 0.07) * 2.4;
  const tip = x - height * 0.16 + sway;
  line(ctx, x, y, x + sway * 0.45, y - height * 0.52, tint);
  line(ctx, x + sway * 0.45, y - height * 0.52, tip, y - height, tint);
  line(ctx, x + sway * 0.45, y - height * 0.52, tip + height * 0.55, y - height * 0.74, tint);
  if (height > 18) rect(ctx, tip, y - height + 1, 2, 4, tint);
}

function oakStem(ctx, x, y, t) {
  const bend = Math.sin(t * 1.03 + x * 0.08) * 2.6;
  line(ctx, x, y, x - 1 + bend * 0.45, y - 10, "#9ca36c");
  line(ctx, x - 1 + bend * 0.45, y - 10, x + bend * 0.55 + 3, y - 21, "#a7ad75");
  for (let i = 0; i < 3; i++) {
    const branchY = y - 9 - i * 4;
    const dx = i % 2 ? 5 : -5;
    line(ctx, x + bend * 0.45, branchY, x + dx + bend, branchY - 5, "#a2a870");
    rect(ctx, x + dx + bend, branchY - 6, 2, 1, "#e0cea0");
  }
}

export function drawMeadowRoom(ctx, t) {
  rect(ctx, 0, 0, W, H, "#858963");
  rect(ctx, left, ceiling, right - left, floor - ceiling, "#c1c38f");

  for (const [y, h, color] of [
    [ceiling, 22, "#cecc9e"], [31, 26, "#c9c999"], [57, 34, "#c3c594"],
    [91, 34, "#bcc08e"], [125, 40, "#b2b787"],
  ]) rect(ctx, left, y, right - left, h, color);

  // The highlights break into broad stippled steps, not continuous blur.
  for (let i = 0; i < 77; i++) {
    const x = 15 + i * 89 % 283;
    const y = 16 + i * 47 % 144;
    const color = y > 114 ? "#b9be8a" : y > 61 ? "#c7c795" : "#d3cea1";
    rect(ctx, x, y, 4 + i % 9, 1, color);
    if (i % 5 === 0) rect(ctx, x + 3, y + 1, 2 + i % 5, 1, color);
  }

  for (let x = left; x < right; x++) {
    const hill = 124 + Math.round(6 * Math.sin(x * 0.016) + 4 * Math.cos(x * 0.045));
    const bank = 145 + Math.round(3 * Math.sin(x * 0.042) + 2 * Math.cos(x * 0.071));
    rect(ctx, x, hill, 1, floor - hill, "#abb583");
    rect(ctx, x, bank, 1, floor - bank, "#a2ad7c");
  }
  for (let i = 0; i < 28; i++) {
    const x = 14 + i * 11;
    const y = floor - 6 - (i * 3) % 7;
    const tall = 10 + i * 17 % 19;
    distantGrass(ctx, x, y, tall, t, i % 3 === 0 ? "#a4af7e" : "#99a777");
  }
  for (const x of [19, 84, 121, 186, 233, 299]) oakStem(ctx, x, floor - 2, t);

  // A sparse sweep of wind-borne seeds makes the meadow feel open. Contrast is
  // intentionally below the dark gnats and the predator's alert marks.
  for (let i = 0; i < 16; i++) {
    const x = 14 + ((i * 53 + t * (4 + i % 3)) % 287);
    const y = 33 + i * 47 % 113 + Math.sin(t * 1.23 + i * 2.97) * 2.5;
    rect(ctx, x, y, i % 4 === 1 ? 2 : 1, 1, y < 95 ? "#d9d4a9" : "#c3c195");
  }

  // The trim's inner edge is drawn at the same four world planes used by
  // hopWorld; no adornment in the border is available as an extra foothold.
  rect(ctx, 0, 0, W, 4, "#6f7855");
  rect(ctx, 0, 0, 5, H, "#777e58");
  rect(ctx, 315, 0, 5, H, "#777e58");
  rect(ctx, 5, 4, W - 10, ceiling - 4, "#93916a");
  rect(ctx, 5, ceiling, left - 5, floor - ceiling, "#929369");
  rect(ctx, right, ceiling, 5, floor - ceiling, "#929369");
  line(ctx, left, ceiling - 1, right - 1, ceiling - 1, "#686f50");
  line(ctx, left - 1, ceiling, left - 1, floor - 1, "#697653");
  line(ctx, right, ceiling, right, floor - 1, "#697653");
  rect(ctx, 5, floor, W - 10, 4, "#7d8358");
  rect(ctx, 5, floor + 4, W - 10, 7, "#737751");
  rect(ctx, 0, 176, W, 4, "#5d684b");
  rect(ctx, left, floor, right - left, 1, "#6a784d");

  for (let x = 15; x < 309; x += 8) {
    rect(ctx, x, 5 + x % 2, 2 + x % 3, 1, "#a09b70");
    rect(ctx, x, floor + 2 + x % 7, 3 + x % 4, 1, "#8d865b");
    if (x % 3 === 1) rect(ctx, x + 2, floor + 6, 2, 1, "#676d49");
  }
  for (const x of [2, W - 7]) for (const y of [2, H - 7]) {
    rect(ctx, x, y, 5, 5, "#95926d");
    rect(ctx, x + 1, y + 1, 3, 3, "#b1a67d");
    rect(ctx, x + 2, y + 2, 1, 1, "#746f54");
  }
}

// Keep all five painted rows and the exact endpoints of the collision box.
export function drawMeadowLedge(ctx, { x, y, w, h }, t) {
  rect(ctx, x, y, w, h, "#686f4a");
  rect(ctx, x + 1, y + 1, w - 2, h - 2, "#8f9365");
  for (let i = 2; i < w - 2; i++) {
    if ((i * 7 + x) % 11 > 3) rect(ctx, x + i, y, 1, 1, "#a6aa73");
    if (i % 15 < 5) rect(ctx, x + i, y + 2, 1, 1, "#7b8058");
    if (i % 8 === 1) rect(ctx, x + i, y + h - 2, 2, 1, "#797453");
    if ((i + x) % 14 === 0)
      rect(ctx, x + i, y + 1, 1, 1, Math.sin(t * 0.8 + i) > 0.36 ? "#b0aa75" : "#9ca66d");
  }
}

export function drawMeadowForeground(ctx, t) {
  for (const [a, b] of grassPatches) {
    for (let x = a + 1; x < b; x += 5) {
      // Only in the visible soil: does not cover the creature or alter grass.
      rect(ctx, x, floor + 2 + x % 2, 2, 1, "#96a168");
      if (x % 3 === 1)
        rect(ctx, x + 2, floor + 4, 1, 1, Math.sin(t + x) > 0.7 ? "#b2a46e" : "#8a8356");
    }
  }
}

// A short, material-colored contact shadow lies on the actual ledge or
// terrarium edge (not on the body center). Its ends stop at the edge.
function plantedShadow(ctx, hop) {
  const vertical = hop.support === "left" || hop.support === "right";
  const shelf = ledges[hop.ledge];
  const tangent = vertical ? hop.y : hop.x;
  const a = shelf ? (vertical ? shelf[1] : shelf[0]) : (vertical ? ceiling : left);
  const b = shelf ? a + (vertical ? ledgeHeight : shelf[2]) : (vertical ? floor : right);
  const direction = hop.support === "floor" || hop.support === "right" ? 1 : -1;
  const plane = (vertical ? hop.x : hop.y) + direction * hopperFootGap;
  const compression = Math.min(1, hop.charge || 0);
  const spread = 8 + Math.round(compression * 3);
  const material = shelf ? "#595f42" : "#505f43";
  const under = shelf ? "#747a51" : "#75825b";
  for (const [half, depth, color] of [[spread, 0, under], [spread - 3, 0, material], [spread - 5, 1, material]]) {
    const start = Math.max(a, Math.round(tangent - half));
    const end = Math.min(b, Math.round(tangent + half + 1));
    if (end <= start) continue;
    const row = plane + (direction > 0 ? depth : -1 - depth);
    if (vertical) rect(ctx, row, start, 1, end - start, color);
    else rect(ctx, start, row, end - start, 1, color);
  }
}

// Two momentary flecks in the actual release direction, not a held reticle
// or predicted arc. Half-power pulls visibly keep them closer to the body.
function launchFlecks(ctx, hop) {
  if (!hop.aim || hop.charge < .16) return;
  const { x, y } = hop.aim;
  const distance = 10 + hop.charge * (hop.lowJump ? 4 : 9);
  const startX = Math.round(hop.x + x * distance);
  const startY = Math.round(hop.y + y * distance);
  if (startX < left + 1 || startX >= right - 1 || startY < ceiling + 1 || startY >= floor - 1) return;
  rect(ctx, startX, startY, 1, 1, "#e8d9a2");
  const endX = Math.round(startX + x * 3 - y * .65);
  const endY = Math.round(startY + y * 3 + x * .65);
  if (endX > left && endX < right - 1 && endY > ceiling && endY < floor - 1)
    rect(ctx, endX, endY, 1, 1, "#d5c795");
}

export function drawMeadowHopper(ctx, hop, stride, t) {
  if (hop.support) {
    plantedShadow(ctx, hop);
    launchFlecks(ctx, hop);
  }
  drawGrasshopper(ctx, hop, stride);
  const { index, scale, pixel } = grasshopperPose(hop, stride);
  const tipRow = [3, 4, 0][index];
  const wiggle = Math.round(Math.sin(t * 3.9 + hop.x * .1)
    + Math.sin(t * 2.1 + hop.y * .13) * .44);
  ctx.save();
  ctx.translate(hop.x, hop.y);
  ctx.rotate(hop.angle);
  ctx.scale(scale, scale);
  ctx.fillStyle = hop.charge > .03 ? "#7c884f" : "#67794b";
  ctx.fillRect(...pixel(28, tipRow + wiggle), 1, 1);
  ctx.restore();
}
