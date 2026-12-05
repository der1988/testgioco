import test from 'node:test';
import assert from 'node:assert/strict';
import {beachNations,beachRounds,beachMatchTarget,createBeachTournament} from '../public/beach-volley/tournament.js';

const rng=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
const legitimate=(score,target)=>{
  const hi=Math.max(...score), lo=Math.min(...score);
  return hi===target ? hi-lo>=2 : hi>target&&hi-lo===2;
};

test("sixteen national doubles fill an actual knockout draw",()=>{
  assert.equal(beachNations.length,16);
  assert.equal(new Set(beachNations.flatMap(t=>t.players)).size,32);
  assert.equal(new Set(beachNations.map(t=>t.id)).size,16);
  assert(beachNations.every(t=>t.flag&&t.colors.length===2&&t.colors.every(x=>/^#[\da-f]{6}$/.test(x))));
  assert.deepEqual(beachRounds,["Ottavi di finale","Quarti di finale","Semifinale","Finale"]);
  assert.throws(()=>createBeachTournament("invalid"),RangeError);
  const a=createBeachTournament("ita",rng(42)), b=createBeachTournament("ita",rng(42));
  assert.deepEqual(a.rounds,b.rounds);
  assert.deepEqual(a.rounds.map(matches=>matches.length),[8,4,2,1]);
  assert.equal(new Set(a.rounds[0].flatMap(t=>[t.home.id,t.away.id])).size,16);
  assert(a.rounds[1].every(m=>m.home===null&&m.away===null));
  assert.equal(a.fixture.home.id,"ita");
});

test("neither invalid scores nor a defeat advance the player",()=>{
  const game=createBeachTournament("jpn",rng(1234));
  for(const [a,b] of [[11,10],[10,10],[12,7],[-2,11],[11.3,1],[NaN,0]]){
    assert.equal(game.finish(a,b),false);
  }
  assert.equal(game.round,0);
  assert.equal(game.fixture.score,null);
  assert(game.finish(10,12));
  assert.equal(game.round,0);
  assert.equal(game.status,"eliminated");
  assert.deepEqual(game.lastResult.score,[10,12]);
  assert.equal(game.lastResult.winner,game.fixture.away);
  assert.equal(game.champion,null);
  assert.equal(game.finish(11,3),false);
  const oldDraw=game.rounds;
  game.restart();
  assert.equal(game.status,"ready");
  assert.notEqual(game.rounds,oldDraw);
  assert.notDeepEqual(game.rounds[0].map(m=>m.home.id),oldDraw[0].map(m=>m.home.id));
  assert.deepEqual(game.rounds.map(r=>r.filter(m=>m.score).length),[0,0,0,0]);
});

test("all national paths reach the final only by winning four real fixtures",()=>{
  for(const pick of beachNations){
    const playoff=createBeachTournament(pick.id,rng(128902));
    let opposing=new Set();
    for(let i=0;i<4;i++){
      assert.equal(playoff.round,i);
      assert.equal(playoff.fixture.home,pick);
      const old=playoff.fixture.away;
      assert(!opposing.has(old));opposing.add(old);
      const target=beachMatchTarget(i);
      assert.equal(target,i===3?15:11);
      assert.equal(playoff.finish(target-1,target-3),false);
      assert.equal(playoff.finish(target+3,target+1),true);
      assert.equal(playoff.lastResult.away,old);
      assert.equal(playoff.lastResult.winner,pick);
      assert.deepEqual(playoff.lastResult.score,[target+3,target+1]);
      for(const [j,m] of playoff.rounds[i].entries()){
        assert(legitimate(m.score,target));
        assert.equal(m.winner,m.score[0]>m.score[1]?m.home:m.away);
        if(i<3)assert.equal(playoff.rounds[i+1][j>>1][j%2?"away":"home"],m.winner);
      }
    }
    assert.equal(playoff.status,"champion");
    assert.equal(playoff.champion,pick);
    assert.equal(playoff.finish(15,4),false);
  }
});

test("the other finalist becomes champion on a loss in the final",()=>{
  const game=createBeachTournament("bra",rng(73));
  [0,1,2].forEach(i=>{assert.equal(game.round,i);assert(game.finish(11,8));});
  const opponent=game.fixture.away;
  assert(game.finish(13,15));
  assert.equal(game.status,"eliminated");
  assert.equal(game.champion,opponent);
  assert.equal(game.lastResult.winner,opponent);
});
