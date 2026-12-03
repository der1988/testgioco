import { test } from "node:test";
import assert from "node:assert/strict";
import { drawLabCircuit, circuitLandmark, circuitMapTarget } from "../src/lab-circuito.ts";
import { footballStadium } from "../src/lab-stadium.ts";
import { labMapPoints } from "../src/lab-map.ts";
import { habitatOf, fieldGames } from "../src/lab-guide.ts";
import { specimenKinds } from "../public/insect/specimens.js";

test("the paddock has integer art and a hit box away from the Natura pins and Stadio",()=>{
  const keys=[...specimenKinds.map(habitatOf),...Object.values(fieldGames).map(game=>game.habitat)];
  assert(circuitMapTarget(circuitLandmark));
  for (const point of labMapPoints(keys)) {
    assert(!circuitMapTarget(point));
    assert(Math.abs(point.x-circuitLandmark.x)>circuitLandmark.width/2+6
      || Math.abs(point.y-circuitLandmark.y)>circuitLandmark.height/2+6);
  }
  assert(Math.abs(footballStadium.y-circuitLandmark.y)>(footballStadium.height+circuitLandmark.height)/2);
  assert(!circuitMapTarget(footballStadium));
  const colors=new Set();
  const canvas={getContext:()=>({clearRect(){},
    fillRect(...p){assert(p.every(Number.isInteger));colors.add(this.fillStyle);}})};
  drawLabCircuit(canvas);
  assert.equal(canvas.width,circuitLandmark.width);
  assert.equal(canvas.height,circuitLandmark.height);
  assert(colors.size>12);
});
