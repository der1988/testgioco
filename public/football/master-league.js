import { playerOverall, teamOverall } from "./match-overall.js";

export const MASTER_CLUB_COUNT=15;
export const MASTER_MATCHDAYS=30;
export const MASTER_MILAN=0;
export const MASTER_ROSTER_LIMIT=32;
export const MASTER_STORAGE_KEY="moonybaboon.master-league.v1";
const VERSION=1, DEFAULT_SEED=0x8ac63241, MAX_ARCHIVE=12, MAX_SCORE=99, FORMATION_COUNT=8;
const BYE=MASTER_CLUB_COUNT;
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const validIndex=(value,count)=>Number.isInteger(value)&&value>=0&&value<count;
const nonnegative=(value)=>Number.isSafeInteger(value)&&value>=0;
const goals=(value)=>nonnegative(value)&&value<=MAX_SCORE;
const gk=p=>p?.role==="POR";
const defaultFormation=c=>validIndex(c.formation,FORMATION_COUNT)?c.formation:0;

function makeCalendar(){
  const ring=Array.from({length:MASTER_CLUB_COUNT+1},(_,i)=>i);
  const rounds=[];
  for(let round=0;round<MASTER_CLUB_COUNT;round++){
    const pairs=[];
    for(let i=0;i<ring.length/2;i++){
      const left=ring[i],right=ring[ring.length-1-i];
      if(left===BYE||right===BYE)continue;
      pairs.push((i===0?round:i)%2?[right,left]:[left,right]);
    }
    rounds.push(pairs);
    ring.splice(1,0,ring.pop());
  }
  // Start with a playable Milan fixture; keep its first bye mid-season.
  const first=[...rounds.slice(8),...rounds.slice(0,8)];
  return [...first,...first.map(day=>day.map(([home,away])=>[away,home]))];
}
const calendar=makeCalendar();

export function masterFixtures(round){
  return validIndex(round,MASTER_MATCHDAYS)?calendar[round].map(([home,away])=>({home,away,round,day:round+1})):[];
}

export function masterNext(campaign){
  const c=campaign;
  if(!c||!validIndex(c.round,MASTER_MATCHDAYS))return null;
  const {round,season}=c;
  const next=calendar[round].find(([a,b])=>a===MASTER_MILAN||b===MASTER_MILAN);
  const [home,away]=next??[null,null];
  return {token:`ml:${c.seed}:${season}:${round}`,round,day:round+1,season,home,away,
    bye:!next,opponentIndex:!next?null:home===MASTER_MILAN?away:home,
    milanHome:!next?null:home===MASTER_MILAN};
}

function viable(roster){
  return Array.isArray(roster)&&roster.some(gk)&&roster.filter(p=>!gk(p)).length>=10;
}
function validEleven(roster,starters){
  return Array.isArray(starters)&&starters.length===11&&new Set(starters).size===11&&
    starters.every((i,slot)=>validIndex(i,roster.length)&&(slot===0)===gk(roster[i]));
}
function clubCopy(c){
  const roster=c.roster.map(p=>({...p,ratings:[...p.ratings],look:[...p.look],body:[...p.body]}));
  const starters=validEleven(roster,c.starters)?[...c.starters]:makeEleven(roster,[]);
  return {...c,roster,starters,formation:defaultFormation(c)};
}
export function createMasterLeague(clubs,seed=DEFAULT_SEED){
  if(!Array.isArray(clubs)||clubs.length!==MASTER_CLUB_COUNT||clubs.some(c=>!c||!viable(c.roster)))
    throw new TypeError("Master League requires 15 clubs with a valid eleven.");
  if(clubs[MASTER_MILAN].roster.length>MASTER_ROSTER_LIMIT)
    throw new TypeError("Milan's Master League squad is limited to 32 players.");
  const players=clubs.flatMap(c=>c.roster);
  if(players.some(p=>!nonnegative(p.id))||new Set(players.map(p=>p.id)).size!==players.length)
    throw new TypeError("Master League player IDs must be unique non-negative integers.");
  return {version:VERSION,seed:Number.isSafeInteger(seed)?seed>>>0:DEFAULT_SEED,season:1,round:0,coins:0,
    clubs:clubs.map(clubCopy),results:[],archive:[]};
}

function mix(n){
  n=Math.imul(n^(n>>>16),0x7feb352d);
  n=Math.imul(n^(n>>>15),0x846ca68b);
  return (n^(n>>>16))>>>0;
}
function stream(seed){
  let x=seed;
  return ()=>{x=(x+0x9e3779b9)>>>0;return mix(x)/4294967296;};
}
function poisson(lambda,random){
  const threshold=Math.exp(-lambda);
  let p=1,n=0;
  do{p*=random();n++;}while(p>threshold&&n<=12);
  return n-1;
}
function strength(club){
  const eleven=club.starters.map(i=>club.roster[i]);
  const actual=teamOverall(eleven);
  return Number.isFinite(club.strength)?actual*.78+clamp(club.strength,1,100)*.22:actual;
}
function cpuResult(c,round,home,away){
  const seed=mix(c.seed^Math.imul(c.season,0x2351efa9)^Math.imul(round+1,0x32ac1d7b)^
    Math.imul(home+1,0x7d673321)^Math.imul(away+1,0x19a6f2c5));
  const random=stream(seed);
  const edge=(strength(c.clubs[home])-strength(c.clubs[away]))*.045+.115;
  const homeGoals=poisson(clamp(1.43*Math.exp(edge),.20,3.8),random);
  const awayGoals=poisson(clamp(1.31*Math.exp(-edge),.19,3.6),random);
  return {round,home,away,homeGoals,awayGoals,played:false};
}
function concludeMatchday(c,next,score){
  const entries=calendar[next.round].map(([home,away])=>{
    if(home===MASTER_MILAN||away===MASTER_MILAN){
      const [homeGoals,awayGoals]=score;
      return {round:next.round,home,away,homeGoals,awayGoals,played:true};
    }
    return cpuResult(c,next.round,home,away);
  });
  const result=next.bye?0:(next.milanHome?score[0]-score[1]:score[1]-score[0]);
  return {...c,round:c.round+1,coins:c.coins+(next.bye?0:result>0?3:result===0?1:0),results:[...c.results,...entries]};
}
export function recordMasterResult(c,token,homeGoals,awayGoals){
  const next=masterNext(c);
  if(!next||next.bye||token!==next.token||!goals(homeGoals)||!goals(awayGoals))return c;
  return concludeMatchday(c,next,[homeGoals,awayGoals]);
}
export function advanceMasterBye(c,token){
  const next=masterNext(c);
  return next?.bye&&token===next.token?concludeMatchday(c,next,null):c;
}

export function masterStandings(c){
  const rows=c.clubs.map((club,index)=>({index,club,played:0,wins:0,draws:0,losses:0,goalsFor:0,goalsAgainst:0,goalDifference:0,points:0}));
  for(const {home,away,homeGoals,awayGoals} of c.results){
    const teams=[rows[home],rows[away]], scores=[homeGoals,awayGoals];
    for(let t=0;t<2;t++){
      const row=teams[t], made=scores[t], conceded=scores[1-t];
      row.played++;row.goalsFor+=made;row.goalsAgainst+=conceded;row.goalDifference+=made-conceded;
      if(made>conceded){row.wins++;row.points+=3;}
      else if(made===conceded){row.draws++;row.points++;}
      else row.losses++;
    }
  }
  return rows.sort((a,b)=>b.points-a.points||b.goalDifference-a.goalDifference||b.goalsFor-a.goalsFor||b.wins-a.wins||a.index-b.index);
}

export function masterPrice(player){
  const overall=playerOverall(player);
  return Math.round(3+21*Math.pow(clamp((overall-52)/43,0,1),1.38));
}

function roleGroup(role){
  return role==="POR"?0:/^(DC|TD|TS|DF|LD|RD|CB|D[SD])$/.test(role)?1:
    /^(ATT|AD|AS|ASX|ADX|ALA|PC|CF|SP|FW)$/.test(role)?3:2;
}
function makeEleven(roster,requested){
  const picked=new Set();
  const indices=roster.map((p,i)=>i);
  function choose(slot){
    const old=requested[slot];
    const previous=roster.findIndex(p=>p.id===old?.id);
    if(previous>=0&&!picked.has(previous)&&(slot===0)===gk(roster[previous]))return previous;
    const reserve=new Set(requested.slice(slot+1).map(p=>p?.id));
    const pool=indices.filter(i=>!picked.has(i)&&(slot===0)===gk(roster[i]));
    const fit=i=>{
      const p=roster[i];
      return (reserve.has(p.id)?-100:0) + (p.role===old?.role?70:roleGroup(p.role)===roleGroup(old?.role)?31:0) + playerOverall(p)*.25;
    };
    pool.sort((i,j)=>fit(j)-fit(i)||i-j);
    return pool[0];
  }
  return Array.from({length:11},(_,slot)=>{const index=choose(slot);picked.add(index);return index;});
}
function transferCandidate(c,sellerIndex,playerId){
  if(!c||!validIndex(sellerIndex,c.clubs.length)||sellerIndex===MASTER_MILAN||!nonnegative(playerId))return null;
  const seller=c.clubs[sellerIndex], player=seller.roster.find(p=>p.id===playerId);
  const roster=c.clubs[MASTER_MILAN].roster;
  if(!player||c.coins<masterPrice(player)||roster.length>=MASTER_ROSTER_LIMIT||roster.some(p=>p.id===playerId))return null;
  const remaining=seller.roster.filter(p=>p.id!==playerId);
  return viable(remaining)?{remaining,player,seller}:null;
}
export function canBuyMasterPlayer(c,sellerIndex,playerId){return transferCandidate(c,sellerIndex,playerId)!==null;}
function milanShirt(player,used){
  if(validIndex(player.number-1,99)&&!used.has(player.number)){
    used.add(player.number);return player;
  }
  for(let n=12;n<=99;n++)if(!used.has(n)){used.add(n);return {...player,number:n};}
  return player; // impossible under the registered squad limit
}
export function buyMasterPlayer(c,sellerIndex,playerId){
  const transfer=transferCandidate(c,sellerIndex,playerId);
  if(!transfer)return c;
  const clubs=[...c.clubs], {remaining,player,seller}=transfer, milan=clubs[MASTER_MILAN];
  clubs[sellerIndex]={...seller,roster:remaining,starters:makeEleven(remaining,seller.starters.map(i=>seller.roster[i]))};
  const shirt=milanShirt(player,new Set(milan.roster.map(p=>p.number)));
  clubs[MASTER_MILAN]={...milan,roster:[...milan.roster,shirt]};
  return {...c,clubs,coins:c.coins-masterPrice(player)};
}
export function setMasterLineup(c,starters,formation=c?.clubs[MASTER_MILAN]?.formation){
  if(!c)return c;
  const milan=c.clubs[MASTER_MILAN];
  if(!validEleven(milan.roster,starters)||!validIndex(formation,FORMATION_COUNT))return c;
  if(formation===milan.formation&&starters.every((index,slot)=>index===milan.starters[slot]))return c;
  const clubs=[...c.clubs];
  clubs[MASTER_MILAN]={...milan,starters:[...starters],formation};
  return {...c,clubs};
}
export function startMasterSeason(c){
  if(!c||c.round!==MASTER_MATCHDAYS||c.season>=Number.MAX_SAFE_INTEGER)return c;
  const ladder=masterStandings(c), milan=ladder.findIndex(row=>row.index===MASTER_MILAN);
  const record={season:c.season,champion:ladder[0].index,points:ladder[0].points,milanPosition:milan+1,milanPoints:ladder[milan].points};
  return {...c,season:c.season+1,round:0,results:[],archive:[...c.archive,record].slice(-MAX_ARCHIVE)};
}

function snapshot(c){
  return {version:VERSION,season:c.season,seed:c.seed,round:c.round,coins:c.coins,results:c.results,archive:c.archive,
    teams:c.clubs.map(club=>({code:club.code,formation:defaultFormation(club),roster:club.roster.map(p=>p.id),
      starters:club.starters.map(i=>club.roster[i].id)}))};
}
function decode(s,base){
  if(!s||s.version!==VERSION||!nonnegative(s.season)||s.season<1||!nonnegative(s.seed)||s.seed>0xffffffff||
      !validIndex(s.round,MASTER_MATCHDAYS+1)||!nonnegative(s.coins)||
      !Array.isArray(s.teams)||s.teams.length!==MASTER_CLUB_COUNT||
      !Array.isArray(s.results)||s.results.length!==s.round*7||!Array.isArray(s.archive))return null;
  const rosterKeys=new Map(base.clubs.flatMap((c,index)=>c.roster.map(p=>[p.id,{p,index}])));
  const seen=new Set(), clubs=[];
  // Signings are appended in acquisition order, so the same free numbers
  // are recovered without storing or trusting mutable player records.
  const milanNumbers=new Set(base.clubs[MASTER_MILAN].roster.map(p=>p.number));
  for(const [index,entry] of s.teams.entries()){
    if(!entry||entry.code!==base.clubs[index].code||!Array.isArray(entry.roster)||
        !Array.isArray(entry.starters)||!validIndex(entry.formation,FORMATION_COUNT))return null;
    if(index===MASTER_MILAN&&entry.roster.length>MASTER_ROSTER_LIMIT)return null;
    const roster=[];
    for(const id of entry.roster){
      const found=rosterKeys.get(id);
      if(!found||seen.has(id)||index!==MASTER_MILAN&&index!==found.index)return null;
      roster.push(index===MASTER_MILAN&&found.index!==MASTER_MILAN?milanShirt(found.p,milanNumbers):found.p);
      seen.add(id);
    }
    const starters=entry.starters.map(id=>roster.findIndex(p=>p.id===id));
    if(!viable(roster)||!validEleven(roster,starters))return null;
    clubs.push({...base.clubs[index],roster,starters,formation:entry.formation});
  }
  if(seen.size!==rosterKeys.size)return null;
  for(let i=0;i<s.results.length;i++){
    const round=Math.floor(i/7), [home,away]=calendar[round][i%7], r=s.results[i];
    if(!r||r.round!==round||r.home!==home||r.away!==away||!goals(r.homeGoals)||!goals(r.awayGoals)||
        r.played!==(home===MASTER_MILAN||away===MASTER_MILAN))return null;
  }
  if(s.archive.length>MAX_ARCHIVE||s.archive.some(a=>!a||!nonnegative(a.season)||a.season<1||a.season>=s.season||
      !validIndex(a.champion,MASTER_CLUB_COUNT)||!nonnegative(a.points)||!nonnegative(a.milanPoints)||
      !validIndex(a.milanPosition-1,MASTER_CLUB_COUNT)))return null;
  return {...base,seed:s.seed,season:s.season,round:s.round,coins:s.coins,clubs,results:s.results,archive:s.archive};
}
export function loadMasterLeague(storage,clubs){
  const base=createMasterLeague(clubs);
  try{
    const raw=storage?.getItem(MASTER_STORAGE_KEY);
    return raw?decode(JSON.parse(raw),base)??base:base;
  }catch{return base;}
}
export function saveMasterLeague(storage,campaign){
  try{
    if(!storage)return false;
    storage.setItem(MASTER_STORAGE_KEY,JSON.stringify(snapshot(campaign)));
    return true;
  }catch{return false;}
}
