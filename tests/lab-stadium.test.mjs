import { test } from "node:test";
import assert from "node:assert/strict";
import { drawLabStadium, footballStadium, footballTriggerEdge, stadiumMapTarget } from "../src/lab-stadium.ts";
import { labMapPoints } from "../src/lab-map.ts";
import { habitatOf, fieldGames } from "../src/lab-guide.ts";
import { specimenKinds } from "../public/insect/specimens.js";

test("the stadium is a rendered map landmark outside the active game hit zones", () => {
  const habitatKeys = [...specimenKinds.map(habitatOf), ...Object.values(fieldGames).map(entry => entry.habitat)];
  const points = labMapPoints(habitatKeys);
  assert(stadiumMapTarget(footballStadium));
  for (const point of points) {
    assert(!stadiumMapTarget(point));
    assert(Math.abs(point.x-footballStadium.x)>footballStadium.width/2+6
      || Math.abs(point.y-footballStadium.y)>footballStadium.height/2+6, `stadium would cover title pin ${point.x}, ${point.y}`);
  }
  const colors = new Set();
  const canvas = {
    getContext() { return {
      clearRect() {},
      fillRect(...p) { assert(p.every(Number.isInteger)); colors.add(this.fillStyle); },
    }; },
  };
  drawLabStadium(canvas);
  assert.equal(canvas.width,54);
  assert.equal(canvas.height,36);
  assert(colors.size>12);
});

test("both trigger edges open football only in the catalog and not when held on return", () => {
  let state;
  function tick(left,right,menu,expected) {
    const current=footballTriggerEdge(state,left,right,menu);
    state=current.state;
    assert.equal(current.open,expected);
  }
  tick(0,1,true,false); // arriving from football with R2 still held
  tick(0,.35,true,false); // hysteresis prevents repeated navigation while pressure floats
  tick(0,.1,true,false);
  tick(0,.8,false,false); // same trigger still usable in a game
  tick(0,.8,true,false); // entering catalog before releasing it must not navigate
  tick(0,0,true,false);
  tick(0,.55,true,true); // R2
  tick(0,.8,true,false);
  tick(.55,.8,true,true); // L2 remains independent, even when R2 is held
});
