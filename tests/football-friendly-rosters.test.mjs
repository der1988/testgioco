import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { clubs, formations, clubPlayer } from '../public/football/match-rosters.js';

test('the ten editions have full independent squads, kits, crest art and native identifiers', () => {
  assert.equal(clubs.length,10);
  assert.deepEqual(clubs.filter(c=>c.label==='Milan').map(c=>c.edition),['1988/89','1998/99','2026/27']);
  assert.deepEqual(formations.map(f=>f.lines),[
    [4,4,2],[4,3,3],[3,5,2],[4,2,3,1],[3,4,3],[4,3,1,2],[3,4,2,1],[3,4,1,2]]);
  for(const [clubIndex,c] of clubs.entries()){
    assert.equal(c.style,clubIndex);
    assert(c.styleLabel.length>4&&c.styleNote.length>25);
    assert.match(c.edition,/^\d{4}\/\d{2}$/);
    assert(c.kit>=0&&c.kit<=6&&Number.isInteger(c.formation)&&formations[c.formation]);
    assert(existsSync(new URL('../public/football/match/'+c.crest+'.svg',import.meta.url)));
    assert.equal(new Set(c.starters).size,11);
    assert(c.roster.length>=17 && c.roster.length<=32);
    assert.equal(c.roster[c.starters[0]].role,'POR');
    assert(c.roster.filter(p=>p.role==='POR').length>=2);
    for(const [i,p] of c.roster.entries()){
      assert.equal(p.id,clubIndex*100+i);
      assert.equal(clubPlayer(p.id),p);
      assert(p.ratings.length===6&&p.ratings.every(n=>n>=1&&n<=99));
    }
  }
  assert.equal(new Set(clubs.map(c=>c.styleLabel)).size,10);
  assert.match(clubs[4].styleLabel,/tiki-taka/i);
  assert.match(clubs[5].styleLabel,/contropiede/i);
  assert.equal(clubPlayer(-1),undefined);
});
