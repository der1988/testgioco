import { test } from "node:test";
import assert from "node:assert/strict";
import { groupLabCatalog, moveLabSection } from "../src/lab-catalog.ts";
import { fieldGames, puppetGuide, jugglerGuide } from "../src/lab-guide.ts";

const titles=[
  {title:"Zanzara"},{title:"Cavalletta"},{title:"Ànguila"},
  {title:"Ragno"},{title:"Bombo"},{title:"Idra"},
  {title:"Cane"},{title:"Ape"},{title:"Vespa"},
  {title:puppetGuide.title,other:true},
  {title:jugglerGuide.title,other:true},
];
test("Animals share one alphabetized group; Calcio, Atletica, Motori and Altro use distinct entries",()=>{
  const sections=groupLabCatalog(titles);
  assert.deepEqual(sections.map(s=>[s.key,s.label,s.indices]),[
    ["animali","Animali e organismi",[2,7,4,6,1,5,3,8,0]],
    ["calcio","Calcio",[11]],["atletica","Atletica",[13]],["motori","Motori",[12]],["altro","Altro",[9,10]],
  ]);
  assert.equal(puppetGuide.title,"Burattino");
  assert.equal(jugglerGuide.title,"Giocoliere");
  assert(!Object.hasOwn(fieldGames,"ORBITA DI LUCE"),"Archived Falena stays out of the roster");
});
test("directional navigation reaches the landmark groups and Altro after the animal rows",()=>{
  const grouped=groupLabCatalog(titles).map(s=>s.indices);
  assert.equal(moveLabSection(2,"down",grouped,4),1);
  assert.equal(moveLabSection(1,"down",grouped,4),0);
  assert.equal(moveLabSection(0,"right",grouped,4),11);
  assert.equal(moveLabSection(11,"right",grouped,4),13);
  assert.equal(moveLabSection(13,"right",grouped,4),12);
  assert.equal(moveLabSection(12,"right",grouped,4),9);
  assert.equal(moveLabSection(9,"down",grouped,4),9);
  assert.equal(moveLabSection(9,"left",grouped,4),12);
  assert.equal(moveLabSection(9,"right",grouped,4),10);
});
