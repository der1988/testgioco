import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Card, skillCards, skillMaskFor } from "../public/football/match-cards.js";
import { clubs, clubPlayer } from "../public/football/match-rosters.js";

const roster=clubs.flatMap(c=>c.roster);
const mask=name=>roster.find(p=>p.name===name)?.skillMask;

test("standouts bring different individual styles within the same team",()=>{
  assert.equal(mask("Lionel Messi"),Card.DRIBBLE);
  assert.equal(mask("Xavi Hernández"),Card.PLAYMAKER);
  assert.equal(mask("Andrés Iniesta"),Card.DRIBBLE|Card.PLAYMAKER);
  assert.equal(mask("Carles Puyol"),Card.INTERCEPT);
  assert.equal(mask("Andrea Pirlo"),Card.PLAYMAKER|Card.LONG_SHOT);
  assert.equal(mask("Cristiano Ronaldo"),Card.LONG_SHOT|Card.RUN);
  assert.equal(mask("Gianluigi Buffon"),Card.REFLEX);
  assert.equal(mask("Oliver Bierhoff"),Card.TARGET);
});

test("curated cards are stable across editions and default ratings do not dilute the cards",()=>{
  const samuel=roster.filter(p=>p.name==="Walter Samuel");
  assert.ok(samuel.length>1);
  assert.ok(samuel.every(p=>p.skillMask===Card.INTERCEPT));
  assert.equal(skillMaskFor("Reserve","CC",[74,77,76,73,80,85]),0);
  assert.equal(skillMaskFor("Standout","DC",[84,77,76,95,80,92]),Card.INTERCEPT);
  assert.equal(skillMaskFor("Pure sprinter","AD",[95,70,78,40,81,91]),Card.RUN);
  assert.ok(roster.some(p=>p.skillMask===0));
  for(const club of clubs)assert.ok(club.starters.some(i=>club.roster[i].skillMask));
});

test("all assigned masks are stable, valid and provide at most two role-appropriate cards",()=>{
  assert.deepEqual(Object.values(Card),[1,2,4,8,16,32,64]);
  const all=skillCards(127);
  assert.equal(all.length,7);
  assert.ok(all.every(c=>c.label&&c.detail&&c.icon));
  for(const p of roster){
    assert.equal(p.skillMask&127,p.skillMask);
    assert.ok(skillCards(p.skillMask).length<=2,p.name);
    assert.ok(p.role==="POR"?!(p.skillMask&63):!(p.skillMask&64),p.name);
    assert.equal(clubPlayer(p.id),p);
  }
});

test("formation cards are shown and passed on both kickoff and substitution",()=>{
  const ui=readFileSync(new URL("../public/football/match-ui.js",import.meta.url),"utf8");
  assert.match(ui, /<\/dl>'\+scoutCards\(p\)/);
  assert.match(ui, /engine\._football_lab_match_player\(side,i,p.id,\.\.\.p.ratings,\.\.\.p.look,\.\.\.p.body,p.skillMask\)/);
  assert.match(ui, /controller\._football_lab_match_queue\(i,p.id,\.\.\.p.ratings,\.\.\.p.look,\.\.\.p.body,p.skillMask\)/);
});
