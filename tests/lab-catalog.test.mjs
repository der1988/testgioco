import { test } from "node:test";
import assert from "node:assert/strict";
import { groupLabCatalog, moveLabSection, groupLabRows, moveLabRail } from "../src/lab-catalog.ts";
import { fieldGames, puppetGuide, jugglerGuide } from "../src/lab-guide.ts";

const titles=[
  {title:"Zanzara"},{title:"Cavalletta"},{title:"Ànguila"},
  {title:"Ragno"},{title:"Bombo"},{title:"Idra"},
  {title:"Cane"},{title:"Ape"},{title:"Vespa"},
  {title:puppetGuide.title,other:true},
  {title:jugglerGuide.title,other:true},
];
test("Animals share one alphabetized group; Calcio, Atletica, Beach Volley, Motori War Games and Altro use distinct entries",()=>{
  const sections=groupLabCatalog(titles);
  assert.deepEqual(sections.map(s=>[s.key,s.label,s.indices]),[
    ["animali","Animali e organismi",[2,7,4,6,1,5,3,8,0]],
    ["calcio","Calcio",[11]],["atletica","Atletica",[13]],
    ["beach-volley","Beach Volley",[15]],["motori","Motori",[12]],["war-games","War Games",[16]],["altro","Altro",[9,10]],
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
  assert.equal(moveLabSection(13,"right",grouped,4),15);
  assert.equal(moveLabSection(15,"right",grouped,4),12);
  assert.equal(moveLabSection(12,"right",grouped,4),16);
  assert.equal(moveLabSection(16,"right",grouped,4),9);
  assert.equal(moveLabSection(9,"down",grouped,4),9);
  assert.equal(moveLabSection(9,"left",grouped,4),16);
  assert.equal(moveLabSection(9,"right",grouped,4),10);
});

test("the three unwrapped rails preserve all cartridges and the fixed landmark order",()=>{
  const rows=groupLabRows(groupLabCatalog(titles));
  assert.deepEqual(rows.map(({key,indices})=>[key,indices]),[
    ["natura",[2,7,4,6,1,5,3,8,0]],["speciali",[11,13,15,12,16]],["altro",[9,10]],
  ]);
  assert.equal(new Set(rows.flatMap(row=>row.indices)).size,titles.length+5);
  assert.deepEqual(moveLabRail(0,"right",rows),{index:0,column:8},"horizontal stays in its rail");
  assert.deepEqual(moveLabRail(11,"right",rows),{index:13,column:1});
  assert.deepEqual(moveLabRail(13,"right",rows),{index:15,column:2});
  assert.deepEqual(moveLabRail(15,"right",rows),{index:12,column:3});
});
test("vertical movement remembers the longer rail column and skips empty tracks",()=>{
  const rows=groupLabRows(groupLabCatalog(titles));
  let p=moveLabRail(8,"down",rows);
  assert.deepEqual(p,{index:16,column:7});
  p=moveLabRail(p.index,"down",rows,p.column);
  assert.deepEqual(p,{index:10,column:7});
  p=moveLabRail(p.index,"up",rows,p.column);
  p=moveLabRail(p.index,"up",rows,p.column);
  assert.equal(p.index,8);
  assert.equal(moveLabRail(2,"down",[{...rows[0],indices:[2]}, {...rows[1],indices:[]},rows[2]]).index,9);
});
