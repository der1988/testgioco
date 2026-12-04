import { test } from "node:test";
import assert from "node:assert/strict";
import { cloudPose, paintCloud, paintSunset, sunsetClouds, sunsetFrame } from "../src/games/flock-sunset.ts";

const record = () => {
  const calls = [];
  return { calls, rect: (...args) => calls.push(args) };
};

test("the moving sea breaks the sun's reflection into rows aligned with the disc", () => {
  const camera = { x: 54, y: -70 }, a = record(), b = record();
  const { horizon, sunX } = sunsetFrame(camera);
  paintSunset(a, 0, camera);
  paintSunset(b, 1, camera);
  const surface = shot => shot.calls.filter(([ , y ]) => y > horizon);
  assert.notDeepEqual(surface(a), surface(b), "animated ripples");
  const shine = a.calls.filter(([, y, , , c]) => y > horizon && y <= horizon+3 && parseInt(c.slice(1,3),16) > 220);
  assert(shine.length > 0);
  assert(shine.every(([x, , w]) => Math.abs(x + w / 2 - sunX) <= 16));
  assert.equal(surface(a).filter(([x, , w]) => x === 0 && w === 320).length, 179-horizon);
  assert(sunsetFrame({ x: 280, y: 0 }).sunX < sunsetFrame({ x: 0, y: 0 }).sunX);
});

test("foreground and distant cloud banks have different parallax in all three axes", () => {
  const far = sunsetClouds[0], near = sunsetClouds.at(-1), origin = { x: 0, y: 0 };
  const n = cloudPose(near,0,origin,43), f = cloudPose(far,0,origin,43);
  const nm = cloudPose(near,0,{x:40,y:25},43), fm = cloudPose(far,0,{x:40,y:25},43);
  assert(n.x - nm.x > (f.x - fm.x) * 4);
  assert(n.y - nm.y > (f.y - fm.y) * 4);
  assert(cloudPose(near,0,origin,120).scale - 1 > (cloudPose(far,0,origin,120).scale - 1) * 4);
  const visible = record(), camera = {x:-1800,y:-800};
  for (const layer of sunsetClouds) paintCloud(visible,layer,98,camera,120);
  assert(visible.calls.length > 0);
  assert(visible.calls.every(([,y,,h])=>y+h<=sunsetFrame(camera).horizon-2+1e-8));
});
