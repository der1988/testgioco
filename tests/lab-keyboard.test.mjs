import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync as read } from "node:fs";
import { keyboard as k, directions, navigation } from "../public/keyboard-layout.js";

test("the keyboard mirrors both sticks, four triggers and the face-button diamond", () => {
  assert.deepEqual(k, {
    left:"KeyA",right:"KeyD",up:"KeyW",down:"KeyS",
    aimLeft:"ArrowLeft",aimRight:"ArrowRight",aimUp:"ArrowUp",aimDown:"ArrowDown",
    l2:"KeyQ",r2:"KeyE",l1:"KeyZ",r1:"KeyC",
    square:"KeyG",triangle:"KeyY",cross:"KeyH",circle:"KeyJ",
  });
  assert.equal(new Set(Object.values(k)).size,16);
  assert.deepEqual(directions(key=>["ArrowDown","KeyD","KeyW"].includes(key)),{x:1,y:-1});
  assert.deepEqual(directions(key=>["KeyA","KeyD","KeyS"].includes(key)),{x:0,y:1});
  assert.equal(navigation.ArrowLeft,undefined);
});

test("native cartridges mirror the pavilion layout and there is no L binding", () => {
  const sources=["src/main.ts","public/classics.html","public/circuito/drive.js","public/football/section.js","public/atletica/stadium.js","public/insect/lab.js"];
  for(const path of sources) assert.doesNotMatch(read(new URL("../"+path,import.meta.url),"utf8"),/\bKeyL\b/,path);
  const native=read(new URL("../src/main.ts",import.meta.url),"utf8");
  for (const [action,key] of Object.entries(k)){
    const tokens={square:"d",cross:"a",circle:"s"};
    assert.ok(native.includes(key+': "'+(tokens[action]??action)+'"'),action);
  }
});
