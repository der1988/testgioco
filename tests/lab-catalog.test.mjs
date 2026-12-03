import { test } from "node:test";
import assert from "node:assert/strict";
import { groupLabCatalog, moveLabSection } from "../src/lab-catalog.ts";
import { habitatLabels } from "../src/lab-guide.ts";

const titles=[
  {title:"Zanzara",habitat:"stagno"},{title:"Cavalletta",habitat:"prato"},{title:"Ànguila",habitat:"stagno"},
  {title:"Ragno",habitat:"grotta"},{title:"Bombo",habitat:"prato"},{title:"Idra",habitat:"stagno"},
  {title:"Cane",habitat:"prato"},{title:"Ape",habitat:"prato"},{title:"Vespa",habitat:"prato"},
];
test("groups are A–Z inside each habitat without reassigning map IDs, plus stadium and circuit",()=>{
  const sections=groupLabCatalog(titles,habitatLabels);
  assert.deepEqual(sections.map(s=>s.key),["prato","stagno","grotta","calcio","motori"]);
  assert.deepEqual(sections.map(s=>s.indices),[[7,4,6,1,8],[2,5,0],[3],[9],[10]]);
});
test("directional navigation respects heading rows and incomplete four-column sections",()=>{
  const grouped=groupLabCatalog(titles,habitatLabels).map(s=>s.indices);
  assert.equal(moveLabSection(1,"down",grouped,4),8);
  assert.equal(moveLabSection(8,"down",grouped,4),2);
  assert.equal(moveLabSection(0,"up",grouped,4),8);
  assert.equal(moveLabSection(0,"right",grouped,4),3);
  assert.equal(moveLabSection(3,"down",grouped,4),9);
  assert.equal(moveLabSection(9,"down",grouped,4),10);
  assert.equal(moveLabSection(9,"up",grouped,4),3);
  assert.equal(moveLabSection(10,"down",grouped,4),10);
  assert.equal(moveLabSection(10,"up",grouped,4),9);
  assert.equal(moveLabSection(7,"left",grouped,4),7);
});
