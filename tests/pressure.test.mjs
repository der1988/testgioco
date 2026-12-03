import { test } from "node:test";
import assert from "node:assert/strict";
import { readPressures, touchPressure } from "../public/insect/pressure.js";

test("the two analog shoulders preserve independent fractional values, even below digital threshold", () => {
  const buttons = [];
  buttons[6] = {value:.19, pressed:false};
  buttons[7] = {value:.71, pressed:true};
  const value = readPressures({buttons},0,0,{},1/60);
  assert.equal(value.left,.19);
  assert.equal(value.right,.71);
});

test("touch strips have independent pressure by position; keys ramp then release", () => {
  let s = readPressures(undefined,touchPressure(22,0,100),touchPressure(80,0,100),{},0);
  assert.equal(s.right,.78);
  assert(Math.abs(s.left-.2)<1e-10);
  s = readPressures(undefined,0,0,{right:true},.1,s);
  assert(s.right>.2 && s.right<.3 && s.left===0);
  s = readPressures(undefined,0,0,{right:true},.2,s);
  assert(s.right>.6 && s.right<.8);
  assert.equal(readPressures(undefined,0,0,{},.01,s).right,0);
});
