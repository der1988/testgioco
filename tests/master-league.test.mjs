import test from "node:test";
import assert from "node:assert/strict";
import { MASTER_MATCHDAYS, MASTER_ROSTER_LIMIT, MASTER_STORAGE_KEY, createMasterLeague, loadMasterLeague, saveMasterLeague,
  masterFixtures, masterStandings, masterNext, masterPrice, recordMasterResult, advanceMasterBye,
  buyMasterPlayer, canBuyMasterPlayer, setMasterLineup, startMasterSeason } from "../public/football/master-league.js";

const starterRoles=["POR","TS","DC","DC","TD","CC","CC","ES","ED","ATT","ATT","POR","DC","CC","ATT"];
function clubs(){
  return Array.from({length:15},(_,i)=>({code:`C${i}`,label:i===0?"Milan":`Team ${i}`,formation:i%8,
    strength:i===4?94:i===0?68:71+i%4,starters:Array.from({length:11},(_,n)=>n),
    roster:starterRoles.map((role,n)=>({id:2000+i*100+n,name:`Player ${i}:${n}`,role,look:[0,0,0],body:[0,0],number:n+1,
      ratings:Array(6).fill(i===4?95:i===0?68:68+i%5+n%3),skillMask:0}))}));
}
function wallet(){
  const m=new Map();return {getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
}
function closeNext(c,own=2,other=0){
  const f=masterNext(c);
  if(!f)return c;
  if(f.bye)return advanceMasterBye(c,f.token);
  return recordMasterResult(c,f.token,f.milanHome?own:other,f.milanHome?other:own);
}
function advance(c,until=MASTER_MATCHDAYS,own=2,other=0){
  while(c.round<until)c=closeNext(c,own,other);
  return c;
}

test("all 15 clubs play twice against each other over 30 days with two byes each",()=>{
  const counts=Array.from({length:15},()=>({home:0,away:0,byes:0})), pairs=new Set();
  for(let n=0;n<MASTER_MATCHDAYS;n++){
    const occupied=new Set();
    const day=masterFixtures(n);
    assert.equal(day.length,7);
    for(const f of day){
      assert(!occupied.has(f.home)&&!occupied.has(f.away));
      assert(!pairs.has(`${f.home},${f.away}`));
      occupied.add(f.home);occupied.add(f.away);pairs.add(`${f.home},${f.away}`);
      counts[f.home].home++;counts[f.away].away++;
      assert.equal(f.day,n+1);
    }
    for(const i of counts.keys())if(!occupied.has(i))counts[i].byes++;
  }
  assert.equal(pairs.size,210);
  counts.forEach(c=>assert.deepEqual(c,{home:14,away:14,byes:2}));
  assert.deepEqual(masterFixtures(-1),[]);
  assert.equal(masterNext(createMasterLeague(clubs())).bye,false);
});

test("coin rewards follow Milan wherever it plays, and the same match never settles twice",()=>{
  const original=createMasterLeague(clubs());
  const home=masterNext(original);
  assert(home.milanHome);
  assert.equal(recordMasterResult(original,home.token,-1,0),original);
  assert.equal(recordMasterResult(original,home.token,2,NaN),original);
  assert.equal(advanceMasterBye(original,home.token),original);
  const win=recordMasterResult(original,home.token,2,1);
  assert.equal(win.coins,3); assert.equal(original.coins,0); assert.equal(win.results.length,7);
  assert.equal(recordMasterResult(win,home.token,2,1),win);
  let c=closeNext(win,3,3);
  assert.equal(c.coins,4);
  c=closeNext(c,0,2);
  assert.equal(c.coins,4);
  while(c.round<15)c=closeNext(c,0,1);
  const away=masterNext(c);
  assert.equal(away.away,0); assert.equal(away.milanHome,false);
  assert.equal(recordMasterResult(c,away.token,0,3).coins,c.coins+3);
  assert.equal(recordMasterResult(c,away.token,3,0).coins,c.coins);
});

test("a Milan bye processes seven CPU matches, changes no Milan record and pays nothing",()=>{
  let c=createMasterLeague(clubs());
  while(!masterNext(c).bye)c=closeNext(c);
  const f=masterNext(c), before=masterStandings(c).find(row=>row.index===0);
  assert.equal(f.opponentIndex,null); assert.equal(f.home,null);
  assert.equal(recordMasterResult(c,f.token,3,0),c);
  assert.equal(advanceMasterBye(c,"invalid"),c);
  const n=advanceMasterBye(c,f.token);
  assert.equal(n.results.length,c.results.length+7);
  assert(n.results.slice(-7).every(r=>!r.played&&r.home!==0&&r.away!==0));
  assert.equal(n.coins,c.coins);
  assert.deepEqual(masterStandings(n).find(row=>row.index===0),before);
});

test("CPU fixtures reproduce by seed and stronger XI consistently tends to win",()=>{
  const a=advance(createMasterLeague(clubs(),41),30,0,1);
  const b=advance(createMasterLeague(clubs(),41),30,0,1);
  const other=advance(createMasterLeague(clubs(),42),30,0,1);
  assert.deepEqual(a.results,b.results);assert.notDeepEqual(a.results,other.results);
  const ladder=masterStandings(a), best=ladder.find(row=>row.index===4);
  assert.equal(best.played,28);
  assert.equal(ladder[0],best);
  assert(best.points>=60);
  assert.equal(a.results.filter(r=>r.played).length,28);
  assert(ladder.every(row=>row.played===28&&row.wins+row.draws+row.losses===28));
  assert.equal(ladder.reduce((n,r)=>n+r.goalDifference,0),0);
});

test("the standings use points, then goal difference and goals scored",()=>{
  const c=createMasterLeague(clubs());
  const played=(home,away,homeGoals,awayGoals)=>({home,away,homeGoals,awayGoals,played:true,round:0});
  const rows=masterStandings({...c,results:[played(1,7,3,0),played(2,8,2,0),played(3,9,4,2)]});
  assert.deepEqual(rows.slice(0,3).map(r=>r.index),[1,3,2]);
  assert(rows.slice(0,3).every(r=>r.points===3&&r.played===1&&r.wins===1));
});

test("a fixed-price purchase moves the player, repairs seller's XI and preserves enough players",()=>{
  const base=createMasterLeague(clubs());
  const seller=1, target=base.clubs[seller].roster[0], cost=masterPrice(target);
  assert(masterPrice(base.clubs[4].roster[0])>cost);
  assert.equal(buyMasterPlayer(base,seller,target.id),base);
  let c=advance(base,10);
  assert(c.coins>=cost);
  assert(canBuyMasterPlayer(c,seller,target.id));
  const next=buyMasterPlayer(c,seller,target.id);
  assert.equal(next.coins,c.coins-cost);
  assert(next.clubs[0].roster.some(p=>p.id===target.id));
  assert.notEqual(next.clubs[0].roster.find(p=>p.id===target.id).number,target.number);
  assert.equal(new Set(next.clubs[0].roster.map(p=>p.number)).size,next.clubs[0].roster.length);
  assert(!next.clubs[seller].roster.some(p=>p.id===target.id));
  assert.equal(c.clubs[0].roster.length+1,next.clubs[0].roster.length);
  assert.equal(next.clubs[seller].roster[next.clubs[seller].starters[0]].role,"POR");
  assert.equal(new Set(next.clubs[seller].starters).size,11);
  assert.equal(buyMasterPlayer(next,seller,target.id),next);
  assert.equal(buyMasterPlayer(next,0,target.id),next);
  c={...next,coins:1000};
  const onlyKeeper=c.clubs[seller].roster.find(p=>p.role==="POR");
  assert.equal(buyMasterPlayer(c,seller,onlyKeeper.id),c);
  for(const p of c.clubs[seller].roster.filter(p=>p.role!=="POR"))c=buyMasterPlayer(c,seller,p.id);
  assert.equal(c.clubs[seller].roster.length,11);
  assert.equal(new Set(c.clubs[seller].starters).size,11);
});

test("the roster cannot outgrow the native 32 slots; acquired shirt numbers survive reload",()=>{
  const catalog=clubs();
  let c={...createMasterLeague(catalog),coins:2000};
  for(let i=1;i<9;i++)for(const p of c.clubs[i].roster)c=buyMasterPlayer(c,i,p.id);
  const roster=c.clubs[0].roster;
  assert.equal(roster.length,MASTER_ROSTER_LIMIT);
  assert.equal(new Set(roster.map(p=>p.number)).size,roster.length);
  assert.equal(buyMasterPlayer(c,12,c.clubs[12].roster[2].id),c);
  assert(!canBuyMasterPlayer(c,12,c.clubs[12].roster[2].id));
  const storage=wallet();
  assert(saveMasterLeague(storage,c));
  assert.deepEqual(loadMasterLeague(storage,catalog),c);
});

test("lineup and wallet survive reload and continuation into another season",()=>{
  const catalog=clubs();
  let c=advance(createMasterLeague(catalog,1729),10);
  const newcomer=c.clubs[1].roster[10];
  c=buyMasterPlayer(c,1,newcomer.id);
  const old=c, indices=[...c.clubs[0].starters];
  indices[10]=c.clubs[0].roster.findIndex(p=>p.id===newcomer.id);
  c=setMasterLineup(c,indices,7);
  assert.notEqual(c,old);
  assert.equal(c.clubs[0].formation,7);
  assert.equal(setMasterLineup(c,[...indices].reverse(),7),c);
  assert.equal(startMasterSeason(c),c);
  c=advance(c);
  assert.equal(masterNext(c),null);
  const next=startMasterSeason(c);
  assert.equal(next.season,2);
  assert.equal(next.round,0);
  assert.deepEqual(next.results,[]);
  assert.equal(next.coins,c.coins);
  assert.equal(next.archive.length,1);
  assert.equal(next.archive[0].season,1);
  assert.equal(next.clubs,c.clubs);
  assert.equal(recordMasterResult(next,masterNext(c)?.token,3,0),next);
  const storage=wallet();
  assert(saveMasterLeague(storage,next));
  assert.deepEqual(loadMasterLeague(storage,catalog),next);
  const after=closeNext(next);
  assert(saveMasterLeague(storage,after));
  assert.deepEqual(loadMasterLeague(storage,catalog),after);
});

test("unknown versions, invalid JSON and malformed records recover without invalid squads",()=>{
  const catalog=clubs(), storage=wallet();
  const base=createMasterLeague(catalog);
  for(const raw of ["{",JSON.stringify({version:188}),"[]"]){
    storage.setItem(MASTER_STORAGE_KEY,raw);
    assert.deepEqual(loadMasterLeague(storage,catalog),base);
  }
  const done=closeNext(base);
  for(const invalidate of [
    obj=>obj.teams[0].roster.push(obj.teams[1].roster[0]),
    obj=>obj.results[0].homeGoals=-2,
    obj=>obj.teams[4].roster.pop(),
    obj=>obj.teams[2].starters.reverse(),
    obj=>obj.round=6,
  ]){
    assert(saveMasterLeague(storage,done));
    const obj=JSON.parse(storage.getItem(MASTER_STORAGE_KEY));
    invalidate(obj);storage.setItem(MASTER_STORAGE_KEY,JSON.stringify(obj));
    assert.deepEqual(loadMasterLeague(storage,catalog),base);
  }
  const denied={getItem(){throw Error("denied");},setItem(){throw Error("full");}};
  assert.equal(saveMasterLeague(denied,done),false);
  assert.deepEqual(loadMasterLeague(denied,catalog),base);
});
