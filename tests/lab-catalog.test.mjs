import { test } from "node:test";
import assert from "node:assert/strict";
import { groupLabCatalog, moveLabSection } from "../src/lab-catalog.ts";
import { habitatLabels } from "../src/lab-guide.ts";

const titles=[
  {title:"Zanzara",habitat:"stagno"},{title:"Cavalletta",habitat:"prato"},{title:"Ànguila",habitat:"stagno"},
  {title:"Ragno",habitat:"grotta"},{title:"Bombo",habitat:"prato"},{title:"Idra",habitat:"stagno"},
  {title:"Cane",habitat:"prato"},{title:"Ape",habitat:"prato"},{title:"Vespa",habitat:"prato"},
];
test("Terra combines the four land habitats in one A–Z list, keeping original pin indices",()=>{
  const entries=[...titles,
    {title:"Ragno saltatore",habitat:"montagna"},{title:"Millepiedi",habitat:"suolo"},
    {title:"Medusa",habitat:"acqua"},{title:"Pipistrello",habitat:"notte"},{title:"Microcosmo",habitat:"micro"},
  ];
  const sections=groupLabCatalog(entries,habitatLabels);
  assert.deepEqual(sections.map(s=>s.key),["terra","stagno","acqua","notte","micro","calcio","motori","atletica"]);
  assert.equal(sections[0].label,"Terra");
  assert.deepEqual(sections.map(s=>s.indices),[[7,4,6,1,10,3,9,8],[2,5,0],[11],[12],[13],[14],[15],[16]]);
});
test("directional navigation respects heading rows and incomplete four-column sections",()=>{
  const grouped=groupLabCatalog(titles,habitatLabels).map(s=>s.indices);
  assert.equal(moveLabSection(1,"down",grouped,4),8);
  assert.equal(moveLabSection(8,"down",grouped,4),5);
  assert.equal(moveLabSection(0,"up",grouped,4),8);
  assert.equal(moveLabSection(0,"right",grouped,4),9);
  assert.equal(moveLabSection(3,"down",grouped,4),2);
  assert.equal(moveLabSection(9,"down",grouped,4),10);
  assert.equal(moveLabSection(9,"up",grouped,4),2);
  assert.equal(moveLabSection(10,"down",grouped,4),11);
  assert.equal(moveLabSection(11,"down",grouped,4),11);
  assert.equal(moveLabSection(10,"up",grouped,4),9);
  assert.equal(moveLabSection(7,"left",grouped,4),7);
});

test("Teatro has its own rail bank without moving the habitat keys",()=>{
  const entries=[{title:"Marionetta",habitat:"teatro"},{title:"Ragno",habitat:"grotta"}];
  const sections=groupLabCatalog(entries,habitatLabels);
  assert.deepEqual(sections.map(s=>[s.key,s.label,s.indices]),[
    ["terra","Terra",[1]],["teatro","Teatro",[0]],["calcio","Calcio",[2]],["motori","Motori",[3]],["atletica","Atletica",[4]],
  ]);
});
