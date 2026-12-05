import {test} from "node:test";
import assert from "node:assert/strict";
import {skillHex,meanSkills} from "../public/skill-hex.js";
test("team hexes use the current lineup mean in all six axes",()=>{
  assert.deepEqual(meanSkills([[90,60,54,30,70,20],[50,64,70,90,100,80]]),[70,62,62,60,85,50]);
  assert.deepEqual(meanSkills([]),[0,0,0,0,0,0]);
});
test("hexes expose visible and accessible dimensions and safely escape text",()=>{
  const svg=skillHex([53,75,62,45,80,70],{title:"Coppia & squadra",labels:[{name:"Ricezione",short:"RIC"}],compact:true,color:'" onload="bad()'});
  assert.match(svg,/role="img".*Ricezione 53\/100/);
  assert.match(svg,/Coppia &amp; squadra/);
  assert.match(svg,/>RIC<\/text>/);
  assert.doesNotMatch(svg,/onload=/);
  assert.equal((svg.match(/<circle /g)??[]).length,6);
});
