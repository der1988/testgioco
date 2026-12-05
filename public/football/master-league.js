import { normalizeMasterPlan, equalMasterPlan } from "./master-plan.js?v=tattiche1";
import {localFormations} from "./local-grounds.js";
import { playerOverall, teamOverall } from "./match-overall.js";
import {createDevelopment,readDevelopment,developMatchday,developmentYear,trainDevelopment,
  masterHash,masterPerformance,masterAvailable,masterPlayerProfile,masterMatchPlayer,masterSeasonStats} from "./master-development.js?v=career2";
export {masterAttributes,masterAttributeKeys,masterAvailable,masterPlayerProfile,masterMatchPlayer,masterSeasonStats,masterTeamCondition}
  from "./master-development.js?v=career2";

export const MASTER_CLUB_COUNT=15;
export const MASTER_MATCHDAYS=30;
export const MASTER_MILAN=0;
export const MASTER_ROSTER_LIMIT=32;
export const MASTER_STORAGE_KEY="moonybaboon.master-league.v1";
const VERSION=2, DEFAULT_SEED=0x8ac63241, MAX_ARCHIVE=12, MAX_SCORE=99, FORMATION_COUNT=8;
const BYE=MASTER_CLUB_COUNT;
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const validIndex=(value,count)=>Number.isInteger(value)&&value>=0&&value<count;
const nonnegative=(value)=>Number.isSafeInteger(value)&&value>=0;
const goals=(value)=>nonnegative(value)&&value<=MAX_SCORE;
const gk=p=>p?.role==="POR";
const formationCount=format=>format===5?localFormations.length:FORMATION_COUNT;
const defaultFormation=(c,format=11)=>validIndex(c.formation,formationCount(format))?c.formation:0;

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
  const cup=cupFixture(c);
  if(cup)return cup;
  const next=calendar[round].find(([a,b])=>a===MASTER_MILAN||b===MASTER_MILAN);
  const [home,away]=next??[null,null];
  return {token:`ml:${c.seed}:${season}:${round}`,round,day:round+1,season,home,away,
    bye:!next,opponentIndex:!next?null:home===MASTER_MILAN?away:home,
    milanHome:!next?null:home===MASTER_MILAN,competition:"league",name:"Serie A"};
}

function viable(roster,size=11){
  return Array.isArray(roster)&&roster.some(gk)&&roster.filter(p=>!gk(p)).length>=size-1;
}
function validLineup(roster,starters,size=11){
  return Array.isArray(starters)&&starters.length===size&&new Set(starters).size===size&&
    starters.every((i,slot)=>validIndex(i,roster.length)&&(slot===0)===gk(roster[i]));
}
function clubCopy(c,format){
  const roster=c.roster.map(p=>({...p,ratings:[...p.ratings],look:[...p.look],body:[...p.body]}));
  const starters=validLineup(roster,c.starters,format)?[...c.starters]:makeLineup(roster,[],format);
  return {...c,roster,starters,formation:format===5?0:defaultFormation(c)};
}
export function createMasterLeague(clubs,seed=DEFAULT_SEED,format=11){
  if(format!==5&&format!==11)throw new TypeError("Master League format must be 5 or 11.");
  if(!Array.isArray(clubs)||clubs.length!==MASTER_CLUB_COUNT||clubs.some(c=>!c||!viable(c.roster,format)))
    throw new TypeError("Master League requires 15 clubs with a valid lineup.");
  if(clubs[MASTER_MILAN].roster.length>MASTER_ROSTER_LIMIT)
    throw new TypeError("Milan's Master League squad is limited to 32 players.");
  const players=clubs.flatMap(c=>c.roster);
  if(players.some(p=>!nonnegative(p.id))||new Set(players.map(p=>p.id)).size!==players.length)
    throw new TypeError("Master League player IDs must be unique non-negative integers.");
  const campaign={version:VERSION,format,seed:Number.isSafeInteger(seed)?seed>>>0:DEFAULT_SEED,season:1,round:0,coins:0,
    clubs:clubs.map((c,i)=>i===MASTER_MILAN?{...clubCopy(c,format),gamePlan:normalizeMasterPlan(c.gamePlan)}:clubCopy(c,format)),results:[],archive:[],freeAgents:[],watchlist:[],transfers:[],
    cohesion:clubs.map(()=>55),developmentReport:[],trained:null,cup:newCup(),retired:[]};
  campaign.freeAgents=Array.from({length:10},(_,i)=>createYouth(campaign,20,i+1,false));
  campaign.profiles=createDevelopment([...players,...campaign.freeAgents]);
  return campaign;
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
  const edge=(strength(masterRosterForMatch(c,home))-strength(masterRosterForMatch(c,away)))*.045+.115;
  const homeGoals=poisson(clamp(1.43*Math.exp(edge),.20,3.8),random);
  const awayGoals=poisson(clamp(1.31*Math.exp(-edge),.19,3.6),random);
  return {round,home,away,homeGoals,awayGoals,played:false};
}
function concludeMatchday(c,next,score,performance){
  const entries=calendar[next.round].map(([home,away])=>{
    if(home===MASTER_MILAN||away===MASTER_MILAN){
      const [homeGoals,awayGoals]=score;
      return {round:next.round,home,away,homeGoals,awayGoals,played:true};
    }
    return cpuResult(c,next.round,home,away);
  });
  const result=next.bye?0:(next.milanHome?score[0]-score[1]:score[1]-score[0]);
  const grown=developMatchday(c,entries,performance,"league",masterRosterForMatch);
  return progressCup({...grown,round:c.round+1,coins:c.coins+(next.bye?0:result>0?3:result===0?1:0),
    results:[...c.results,...entries]});
}
export function recordMasterResult(c,token,homeGoals,awayGoals,stats){
  const next=masterNext(c);
  if(!next||next.bye||token!==next.token||!goals(homeGoals)||!goals(awayGoals))return c;
  const performance=masterPerformance(stats);
  if(next.competition==="cup")return concludeCup(c,[homeGoals,awayGoals],performance);
  return concludeMatchday(c,next,[homeGoals,awayGoals],performance);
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

export function masterPrice(player,c){
  if(!c){
    const overall=playerOverall(player);
    return Math.round(3+21*Math.pow(clamp((overall-52)/43,0,1),1.38));
  }
  const p=masterPlayerProfile(c,player), premium=Math.max(0,p.potential-p.overall);
  const ceiling=Math.pow(clamp((p.overall-55)/41,0,1),1.74)*42;
  return Math.round(Math.max(1,3+ceiling+premium*(p.age<23 ? .38 : .13)-
    Math.max(0,p.age-31)*.57));
}
export function masterMarket(c){
  if(!c)return [];
  return [...c.clubs.flatMap((club,seller)=>seller===0?[]:club.roster.map(player=>({seller,player,price:masterPrice(player,c)}))),
    ...c.freeAgents.map(player=>({seller:-1,player,price:freePrice(c,player)}))];
}
const freePrice=(c,p)=>Math.max(1,Math.floor(masterPrice(p,c)*.49));
export function masterDevelopmentReport(c){return c?.developmentReport??[];}
export function trainMasterPlayer(c,id,attribute){
  if(!c)return c;
  const token=masterNext(c)?.token??"end:"+c.season;
  const p=c.clubs[MASTER_MILAN].roster.find(p=>p.id===id);
  if(!p||c.trained===token)return c;
  const trained=trainDevelopment(c,p,attribute);
  return trained?{...c,trained:token,profiles:{...c.profiles,[id]:trained}}:c;
}
export function toggleMasterWatch(c,id){
  if(!c||!masterMarket(c).some(row=>row.player.id===id))return c;
  const watchlist=c.watchlist.includes(id)?c.watchlist.filter(n=>n!==id):[...c.watchlist,id].slice(-64);
  return {...c,watchlist};
}

function roleGroup(role){
  return role==="POR"?0:/^(DC|TD|TS|DF|LD|RD|CB|D[SD])$/.test(role)?1:
    /^(ATT|AD|AS|ASX|ADX|ALA|PC|CF|SP|FW)$/.test(role)?3:2;
}
function makeLineup(roster,requested,size=11){
  const picked=new Set();
  const indices=roster.map((p,i)=>i);
  function choose(slot){
    const old=requested[slot], fallbackGroup=size===5?[0,1,2,2,3][slot]:null;
    const previous=roster.findIndex(p=>p.id===old?.id);
    if(previous>=0&&!picked.has(previous)&&(slot===0)===gk(roster[previous]))return previous;
    const reserve=new Set(requested.slice(slot+1).map(p=>p?.id));
    const pool=indices.filter(i=>!picked.has(i)&&(slot===0)===gk(roster[i]));
    const fit=i=>{
      const p=roster[i];
      return (reserve.has(p.id)?-100:0) + (p.role===old?.role?70:roleGroup(p.role)===(old?roleGroup(old.role):fallbackGroup??roleGroup(old?.role))?31:0) + playerOverall(p)*.25;
    };
    pool.sort((i,j)=>fit(j)-fit(i)||i-j);
    return pool[0];
  }
  return Array.from({length:size},(_,slot)=>{const index=choose(slot);picked.add(index);return index;});
}
export function masterRosterForMatch(c,index){
  const size=c.format??11,team=c.clubs[index], pool=team.roster.map(p=>masterMatchPlayer(c,p,index,c.cohesion?.[index]??55));
  const usable=pool.filter(p=>p.available);
  const needKeeper=!usable.some(gk), needOut=Math.max(0,size-1-usable.filter(p=>!gk(p)).length);
  // If such an injury crisis occurs, allow the least unfit players to field a legal XI.
  const emergency=pool.filter(p=>!p.available).sort((a,b)=>{
    const x=masterPlayerProfile(c,a), y=masterPlayerProfile(c,b);
    return x.injury+x.suspension-y.injury-y.suspension;
  });
  const called=new Set([...(needKeeper?emergency.filter(gk).slice(0,1):[]),...emergency.filter(p=>!gk(p)).slice(0,needOut)].map(p=>p.id));
  const eligible=pool.filter(p=>p.available||called.has(p.id));
  const starters=makeLineup(eligible,team.starters.map(i=>pool[i]),size).map(i=>pool.findIndex(p=>p.id===eligible[i].id));
  return {...team,starters,roster:pool.map(p=>called.has(p.id)?{...p,available:true,unavailable:false}:p)};
}
function transferCandidate(c,sellerIndex,playerId){
  if(!c||(sellerIndex!==-1&&!validIndex(sellerIndex,c.clubs.length))||sellerIndex===MASTER_MILAN||!nonnegative(playerId))return null;
  const seller=c.clubs[sellerIndex], player=(seller?.roster??c.freeAgents).find(p=>p.id===playerId);
  const roster=c.clubs[MASTER_MILAN].roster;
  if(!player||roster.length>=MASTER_ROSTER_LIMIT||roster.some(p=>p.id===playerId))return null;
  const price=seller?masterPrice(player,c):freePrice(c,player);
  if(c.coins<price)return null;
  const remaining=seller?.roster.filter(p=>p.id!==playerId);
  return !seller||viable(remaining,c.format)?{remaining,player,seller,price}:null;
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
  const clubs=[...c.clubs], {remaining,player,seller,price}=transfer, milan=clubs[MASTER_MILAN];
  if(seller)clubs[sellerIndex]={...seller,roster:remaining,starters:makeLineup(remaining,seller.starters.map(i=>seller.roster[i]),c.format)};
  const shirt=milanShirt(player,new Set(milan.roster.map(p=>p.number)));
  clubs[MASTER_MILAN]={...milan,roster:[...milan.roster,shirt]};
  return {...c,clubs,coins:c.coins-price,freeAgents:seller?c.freeAgents:c.freeAgents.filter(p=>p.id!==playerId),
    watchlist:c.watchlist.filter(n=>n!==playerId),
    transfers:transferHistory(c,{kind:"in",id:playerId,club:sellerIndex,price,name:player.name})};
}
function transferHistory(c,row){
  return [...c.transfers,{season:c.season,round:c.round,...row}].slice(-96);
}
export function canSellMasterPlayer(c,id){
  if(!c)return false;
  const {roster}=c.clubs[MASTER_MILAN];
  return roster.some(p=>p.id===id)&&viable(roster.filter(p=>p.id!==id),c.format);
}
export function masterSalePrice(c,id){
  const p=c?.clubs?.[MASTER_MILAN]?.roster.find(p=>p.id===id);
  return p?Math.max(1,Math.floor(masterPrice(p,c)*.41)):0;
}
export function sellMasterPlayer(c,id){
  if(!canSellMasterPlayer(c,id))return c;
  const clubs=[...c.clubs], club=clubs[MASTER_MILAN], p=club.roster.find(p=>p.id===id), price=masterSalePrice(c,id);
  const roster=club.roster.filter(p=>p.id!==id);
  clubs[MASTER_MILAN]={...club,roster,starters:makeLineup(roster,club.starters.map(i=>club.roster[i]),c.format)};
  return {...c,clubs,coins:c.coins+price,freeAgents:[...c.freeAgents,p],
    transfers:transferHistory(c,{kind:"out",id,club:-1,price,name:p.name})};
}
export function setMasterLineup(c,starters,formation=c?.clubs[MASTER_MILAN]?.formation,gamePlan=c?.clubs[MASTER_MILAN]?.gamePlan){
  if(!c)return c;
  const milan=c.clubs[MASTER_MILAN];
  if(!validLineup(milan.roster,starters,c.format)||!validIndex(formation,formationCount(c.format)))return c;
  const plan=normalizeMasterPlan(gamePlan);
  if(formation===milan.formation&&starters.every((index,slot)=>index===milan.starters[slot])&&equalMasterPlan(plan,normalizeMasterPlan(milan.gamePlan)))return c;
  const clubs=[...c.clubs];
  clubs[MASTER_MILAN]={...milan,starters:[...starters],formation,gamePlan:plan};
  return {...c,clubs};
}
export function setMasterTactics(c,plan){
  if(!c)return c;
  const club=c.clubs[MASTER_MILAN];
  return setMasterLineup(c,club.starters,club.formation,plan);
}
const cupDays=[6,13,20,27], cupNames=["Ottavi","Quarti","Semifinale","Finale"];
function newCup(){return {stage:0,teams:[0,14,1,13,2,12,3,11,4,10,5,9,6,8,7,null],results:[],champion:null};}
function cupFixture(c){
  const cup=c.cup;
  if(!cup||cup.stage>=4||c.round<cupDays[cup.stage])return null;
  const i=cup.teams.indexOf(0);
  if(i<0||cup.teams[i^1]==null)return null;
  const home=cup.teams[i-i%2],away=cup.teams[i-i%2+1];
  return {token:`ml:${c.seed}:${c.season}:cup:${cup.stage}`,round:c.round,day:c.round+1,season:c.season,
    home,away,bye:false,opponentIndex:home===0?away:home,milanHome:home===0,competition:"cup",name:"Coppa nazionale",stageName:cupNames[cup.stage]};
}
function concludeCup(c,score,performance,cpuOnly=false){
  const {cup}=c, round=c.round;
  const nextTeams=[], fixtures=[];
  for(let i=0;i<cup.teams.length;i+=2){
    const [home,away]=cup.teams.slice(i,i+2);
    if(home==null||away==null){nextTeams.push(home??away);continue;}
    const played=!cpuOnly&&(home===0||away===0);
    const result=played?{round,home,away,homeGoals:score[0],awayGoals:score[1],played:true}:
      cpuResult(c,round+32+cup.stage,home,away);
    const {homeGoals,awayGoals}=result;
    const winner=homeGoals===awayGoals?(masterHash(c.seed,c.season,home,away,"penalties")%2?home:away):
      homeGoals>awayGoals?home:away;
    nextTeams.push(winner);
    fixtures.push({...result,round,winner,stage:cup.stage,penalties:homeGoals===awayGoals,competition:"cup"});
  }
  const outcome=score?Math.sign((cupFixture(c)?.milanHome?1:-1)*(score[0]-score[1])):0;
  let grown=developMatchday(c,fixtures,performance,"cup",masterRosterForMatch);
  if(cpuOnly)grown={...grown,developmentReport:c.developmentReport};
  return {...grown,coins:c.coins+(cpuOnly?0:outcome>0?3:outcome===0?1:0),cup:{stage:cup.stage+1,teams:nextTeams,
    results:[...cup.results,...fixtures],champion:nextTeams.length===1?nextTeams[0]:null}};
}
function progressCup(c){
  let next=c;
  while(next.cup.stage<4&&next.round>=cupDays[next.cup.stage]&&!cupFixture(next))next=concludeCup(next,null,null,true);
  return next;
}
export function masterCup(c){return {...c.cup,stageName:cupNames[c.cup.stage]??"Conclusa"};}
const firstNames=["Matteo","Milo","Luca","Emilio","Davide","Nicolò","Fabio","Edoardo","Filippo","Pietro","Andrea","Franco"];
const lastNames=["Rinaldi","Verni","Valducci","Bernadi","Corlini","Pederi","Bessoni","Zambaldi","Pietrani","Maldieri","Grassi","Giacinto","Lamberti"];
const youthRoles=["POR","DC","TS","TD","CC","MED","TRQ","AS","AD","ATT"];
function createYouth(c,team,ordinal,gkWanted=false){
  const id=3000000+c.season*10000+team*100+ordinal;
  const seed=masterHash(c.seed,id), role=gkWanted?"POR":youthRoles[seed%youthRoles.length], base=44+seed%19;
  const name=firstNames[(seed>>>8)%firstNames.length]+" "+lastNames[(seed>>>17)%lastNames.length];
  const adjustment=role==="POR"?[-5,4,-8,12,-2,7]:role.startsWith("A")?[6,1,8,-9,4,1]:[2,3,0,4,4,3];
  return {id,name,role,age:17+seed%4,nationality:"Italia",fictional:true,number:1+(seed%83),
    ratings:adjustment.map((delta,i)=>clamp(base+delta+(masterHash(seed,i)%7)-3,29,79)),
    look:[seed%5,(seed>>>3)%5,(seed>>>7)%5],body:[(seed>>>10)%3-1,(seed>>>13)%3-1],skillMask:0};
}
export function startMasterSeason(c){
  if(!c||c.round!==MASTER_MATCHDAYS||c.season>=10000)return c;
  const ladder=masterStandings(c), milan=ladder.findIndex(row=>row.index===MASTER_MILAN);
  const stats=masterSeasonStats(c);
  const record={season:c.season,champion:ladder[0].index,points:ladder[0].points,
    milanPosition:milan+1,milanPoints:ladder[milan].points,cupChampion:c.cup.champion,best:stats.rated[0]??null,
    scorers:stats.scorers.slice(0,5),assists:stats.assists.slice(0,5),keepers:stats.keepers.slice(0,5),
    results:c.results,cupResults:c.cup.results};
  const aging=[...c.clubs.flatMap(t=>t.roster),...c.freeAgents], profiles=developmentYear(c,aging);
  const retired=[];
  const oldEnough=p=>profiles[p.id].age>=(gk(p)?39:36)+(masterHash(p.id,"retirement")%4);
  const nextBase={...c,season:c.season+1,round:0,results:[],cup:newCup(),developmentReport:[],trained:null,
    archive:[...c.archive,record].slice(-MAX_ARCHIVE),profiles};
  const clubs=c.clubs.map((club,index)=>{
    const roster=club.roster.filter(p=>{if(!oldEnough(p))return true;retired.push(p.id);return false;});
    const numbers=new Set(roster.map(p=>p.number));
    const plan=Math.min(23,Math.max(index===0?17:19,club.roster.length+(masterHash(c.seed,c.season,index)%3===0?1:0)));
    for(let i=0;i<MASTER_ROSTER_LIMIT&&(!viable(roster,c.format)||roster.length<plan);i++){
      const p=milanShirt(createYouth(nextBase,index,i+1,!roster.some(gk)),numbers);
      profiles[p.id]=createDevelopment([p])[p.id];
      profiles[p.id].history[0].season=nextBase.season;roster.push(p);
    }
    const matchClub={...club,roster,starters:makeLineup(roster,club.starters.map(i=>club.roster[i]),c.format)};
    if(index===MASTER_MILAN)return matchClub;
    const starting=new Set(matchClub.starters);
    const ratings=roster.map(p=>masterPlayerProfile(nextBase,p).overall);
    const starters=matchClub.starters.map((cur,slot)=>{
      const reserve=roster.findIndex((p,i)=>!starting.has(i)&&(slot===0)===gk(p)&&roleGroup(p.role)===roleGroup(roster[cur].role)
        &&ratings[i]>=ratings[cur]+4);
      if(reserve===-1)return cur;
      starting.add(reserve);starting.delete(cur);return reserve;
    });
    return {...matchClub,starters};
  });
  const remainingFree=c.freeAgents.filter(p=>{if(!oldEnough(p))return true;retired.push(p.id);return false;});
  let freeAgents=[...remainingFree,...Array.from({length:8},(_,i)=>createYouth(nextBase,20,i+1))];
  if(freeAgents.length>72){
    const drop=freeAgents.splice(0,freeAgents.length-72);
    drop.forEach(p=>retired.push(p.id));
  }
  for(const p of freeAgents)if(!profiles[p.id]){profiles[p.id]=createDevelopment([p])[p.id];profiles[p.id].history[0].season=nextBase.season;}
  for(const id of retired)delete profiles[id];
  return {...nextBase,clubs,freeAgents,watchlist:c.watchlist.filter(id=>!retired.includes(id)),
    cohesion:c.cohesion.map(n=>Math.round((55+n)*.5)),retired:[...c.retired,...retired].filter(id=>id<3000000)};
}

function snapshot(c){
  const all=[...c.clubs.flatMap(t=>t.roster),...c.freeAgents];
  return {version:VERSION,format:c.format??11,season:c.season,seed:c.seed,round:c.round,coins:c.coins,results:c.results,archive:c.archive,
    teams:c.clubs.map((club,index)=>({code:club.code,formation:defaultFormation(club,c.format),roster:club.roster.map(p=>p.id),
      ...(index===MASTER_MILAN?{gamePlan:normalizeMasterPlan(club.gamePlan)}:{}),
      numbers:club.roster.map(p=>p.number),starters:club.starters.map(i=>club.roster[i].id)})),
    extra:all.filter(p=>p.id>=3000000),freeAgents:c.freeAgents.map(p=>[p.id,p.number]),
    profiles:c.profiles,cohesion:c.cohesion,watchlist:c.watchlist,transfers:c.transfers,developmentReport:c.developmentReport,
    trained:c.trained,cup:c.cup,retired:c.retired};
}
function validExtra(p){
  return p&&nonnegative(p.id)&&p.id>=3000000&&typeof p.name==="string"&&p.name.length<80&&
    /^[\p{L} .’'-]+$/u.test(p.name)&&youthRoles.includes(p.role)&&validIndex(p.number-1,99)&&
    Array.isArray(p.ratings)&&p.ratings.length===6&&p.ratings.every(n=>validIndex(n-1,99))&&
    Array.isArray(p.look)&&p.look.length===3&&p.look.every(n=>validIndex(n,6))&&
    Array.isArray(p.body)&&p.body.length===2&&p.body.every(n=>[-1,0,1].includes(n))&&p.fictional===true;
}
function decode(s,base){
  if(s?.version===1)return decodeLegacy(s,base);
  const format=s?.format===undefined?11:s.format;
  if(format!==5&&format!==11)return null;
  if(!s||s.version!==VERSION||!nonnegative(s.season)||s.season<1||s.season>10000||!nonnegative(s.seed)||s.seed>0xffffffff||
      !validIndex(s.round,MASTER_MATCHDAYS+1)||!nonnegative(s.coins)||
      !Array.isArray(s.teams)||s.teams.length!==MASTER_CLUB_COUNT||
      !Array.isArray(s.results)||s.results.length!==s.round*7||!Array.isArray(s.archive)||
      !Array.isArray(s.extra)||s.extra.length>MASTER_ROSTER_LIMIT*MASTER_CLUB_COUNT+72||
      !Array.isArray(s.freeAgents)||!Array.isArray(s.retired))return null;
  const keys=new Map(base.clubs.flatMap(c=>c.roster.map(p=>[p.id,p])));
  for(const p of s.extra){if(!validExtra(p)||keys.has(p.id))return null;keys.set(p.id,p);}
  const used=new Set(), clubs=[];
  const from=(id,number)=>{
    const p=keys.get(id);
    if(!p||used.has(id)||!validIndex(number-1,99))return null;
    used.add(id);return p.number===number?p:{...p,number};
  };
  for(const [index,entry] of s.teams.entries()){
    if(!entry||entry.code!==base.clubs[index].code||!Array.isArray(entry.roster)||!Array.isArray(entry.numbers)||
        entry.roster.length!==entry.numbers.length||entry.roster.length>MASTER_ROSTER_LIMIT||
        !Array.isArray(entry.starters)||!validIndex(entry.formation,formationCount(format)))return null;
    const roster=entry.roster.map((id,i)=>from(id,entry.numbers[i]));
    if(roster.some(p=>!p)||new Set(entry.numbers).size!==roster.length||!viable(roster,format))return null;
    const starters=entry.starters.map(id=>roster.findIndex(p=>p.id===id));
    if(!validLineup(roster,starters,format))return null;
    clubs.push({...base.clubs[index],roster,starters,formation:entry.formation,
      ...(index===MASTER_MILAN?{gamePlan:normalizeMasterPlan(entry.gamePlan)}:{})});
  }
  const freeAgents=s.freeAgents.map(row=>Array.isArray(row)?from(row[0],row[1]):null);
  if(freeAgents.some(p=>!p))return null;
  for(const id of s.retired){if(!keys.has(id)||used.has(id)||id>=3000000)return null;used.add(id);}
  if(used.size!==keys.size)return null;
  for(let i=0;i<s.results.length;i++){
    const round=Math.floor(i/7), [home,away]=calendar[round][i%7], r=s.results[i];
    if(!r||r.round!==round||r.home!==home||r.away!==away||!goals(r.homeGoals)||!goals(r.awayGoals)||
        r.played!==(home===MASTER_MILAN||away===MASTER_MILAN))return null;
  }
  if(s.archive.length>MAX_ARCHIVE||s.archive.some(a=>!a||!nonnegative(a.season)||a.season<1||a.season>=s.season||
      !validIndex(a.champion,MASTER_CLUB_COUNT)||!nonnegative(a.points)||!nonnegative(a.milanPoints)||
      !validIndex(a.milanPosition-1,MASTER_CLUB_COUNT)))return null;
  const cup=s.cup;
  if(!cup||!validIndex(cup.stage,5)||!Array.isArray(cup.teams)||cup.teams.length!==16/(2**cup.stage)||
      cup.teams.some(id=>id!==null&&!validIndex(id,MASTER_CLUB_COUNT))||!Array.isArray(cup.results)||
      (cup.champion!==null&&!validIndex(cup.champion,MASTER_CLUB_COUNT))||
      cup.results.some(r=>!r||!validIndex(r.home,MASTER_CLUB_COUNT)||!validIndex(r.away,MASTER_CLUB_COUNT)||
        !goals(r.homeGoals)||!goals(r.awayGoals)||!(r.winner===r.home||r.winner===r.away)))return null;
  const players=[...clubs.flatMap(c=>c.roster),...freeAgents];
  const profiles=readDevelopment(s.profiles,players);
  const cohesion=Array.from({length:MASTER_CLUB_COUNT},(_,i)=>clamp(Number.isFinite(s.cohesion?.[i])?s.cohesion[i]:55,28,96));
  return {...base,format,seed:s.seed,season:s.season,round:s.round,coins:s.coins,clubs,results:s.results,archive:s.archive,
    freeAgents,profiles,cohesion,cup,retired:s.retired,
    watchlist:Array.isArray(s.watchlist)?s.watchlist.filter(id=>keys.has(id)&&!s.retired.includes(id)).slice(-64):[],
    transfers:Array.isArray(s.transfers)?s.transfers.slice(-96):[],
    developmentReport:Array.isArray(s.developmentReport)?s.developmentReport.slice(0,32):[],
    trained:typeof s.trained==="string"?s.trained:null};
}
function decodeLegacy(s,base){
  if(!s||s.version!==1||!nonnegative(s.season)||s.season<1||!nonnegative(s.seed)||s.seed>0xffffffff||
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
    if(!viable(roster)||!validLineup(roster,starters))return null;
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
  let migrated={...base,seed:s.seed,season:s.season,round:s.round,coins:s.coins,clubs,results:s.results,archive:s.archive};
  migrated.freeAgents=Array.from({length:10},(_,i)=>createYouth(migrated,20,i+1,false));
  migrated.profiles=createDevelopment([...clubs.flatMap(c=>c.roster),...migrated.freeAgents]);
  for(let season=1;season<migrated.season&&season<=35;season++) {
    migrated.profiles=developmentYear({...migrated,season},clubs.flatMap(c=>c.roster));
  }
  while(migrated.cup.stage<4&&migrated.round>cupDays[migrated.cup.stage]){
    const profiles=migrated.profiles,cohesion=migrated.cohesion;
    migrated={...concludeCup(migrated,null,null,true),profiles,cohesion};
  }
  return progressCup(migrated);
}
export function readMasterLeagueSave(storage,clubs){
  try{
    const raw=storage?.getItem(MASTER_STORAGE_KEY);
    if(!raw)return null;
    const saved=JSON.parse(raw);
    const format=saved?.version!==1&&saved?.format===5?5:11;
    return decode(saved,createMasterLeague(clubs,DEFAULT_SEED,format));
  }catch{return null;}
}
export function loadMasterLeague(storage,clubs){
  return readMasterLeagueSave(storage,clubs)??createMasterLeague(clubs);
}
export function saveMasterLeague(storage,campaign){
  try{
    if(!storage)return false;
    storage.setItem(MASTER_STORAGE_KEY,JSON.stringify(snapshot(campaign)));
    return true;
  }catch{return false;}
}
