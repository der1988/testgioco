const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const finite=(v,f=0)=>Number.isFinite(v)?v:f;
const rounded=v=>Math.round(v*100)/100;
const mean=values=>values.reduce((sum,n)=>sum+n,0)/Math.max(1,values.length);
const keep=v=>clamp(Math.round(v),1,99);
export const masterAttributes={
  speed:"Velocità",acceleration:"Accelerazione",stamina:"Resistenza",strength:"Forza",
  control:"Controllo palla",dribbling:"Dribbling",passing:"Passaggi",shotAccuracy:"Precisione tiro",
  shotPower:"Potenza tiro",finishing:"Finalizzazione",curve:"Curvatura",setPieces:"Calci piazzati",
  tackling:"Contrasti",positioning:"Posizionamento",goalkeeping:"Portiere",
};
export const masterAttributeKeys=Object.keys(masterAttributes);
const paths=[
  ["Talento precoce",21,1.02],["Crescita rapida",23,1.22],["Crescita regolare",25,1.03],
  ["Maturazione tardiva",28,1.11],["Talento discontinuo",25,1.17],
  ["Giocatore esperto",29,.70],["Giocatore in declino",26,.53],
];
export const masterHash=(...values)=>{
  let h=2166136261;
  for(const s of values.map(String).join(":")){h^=s.codePointAt(0);h=Math.imul(h,16777619);}
  h^=h>>>16;h=Math.imul(h,0x45d9f3b);return(h^(h>>>16))>>>0;
};
const variation=(id,n,width=3)=>(masterHash(id,n)%(width*2+1))-width;
function baseAttributes(p){
  const [pace=48,force=48,shot=48,def=48,tech=48,iq=48]=p.ratings??[];
  const mix=(a,b,t)=>a*t+b*(1-t), keeper=p.role==="POR";
  const values=[pace,mix(pace,tech,.8),mix(force,pace,.55),force,tech,mix(tech,pace,.83),
    mix(tech,iq,.64),mix(shot,tech,.72),shot,mix(shot,iq,.78),mix(tech,shot,.70),
    mix(tech,shot,.63),def,iq,keeper?mix(def,iq,.73):Math.min(26,def*.29)];
  return Object.fromEntries(masterAttributeKeys.map((key,i)=>[key,keep(values[i]+variation(p.id,i,3))]));
}
function attributesToNative(p,a){
  return [mean([a.speed,a.acceleration]),mean([a.strength,a.stamina]),mean([a.shotPower,a.shotAccuracy,a.finishing]),
    p.role==="POR"?mean([a.goalkeeping,a.positioning]):a.tackling,
    mean([a.control,a.dribbling,a.passing,a.setPieces,a.curve]),a.positioning];
}
function skillRatings(p,a,base){
  const raw=attributesToNative(p,a), initial=attributesToNative(p,base);
  return raw.map((n,i)=>keep(p.ratings[i]+n-initial[i]));
}
function makeProfile(p){
  const seed=masterHash(p.id,p.name), first=baseAttributes(p);
  const knownAge=Number.isInteger(p.age)&&p.age>=15&&p.age<=46;
  const age=knownAge?p.age:p.fictional?18+seed%9:21+seed%13;
  let trajectory=p.name==="Matteo Rinaldi"?3:seed%5;
  if(age>=31)trajectory=age>=33?6:5;
  const overall=Math.round(mean(p.ratings));
  const potential=clamp(overall+(p.fictional?20+seed%19:6+seed%13)-(age>=30?10:0),overall,96);
  return {age,ageSimulated:!knownAge&&!p.fictional,born:p.born??null,nationality:p.nationality??(p.fictional?"Italia":null),
    trajectory,potential,form:0,fatigue:0,injury:0,suspension:0,morale:62,
    attributes:first,xp:{},history:[{season:1,round:0,overall}],stats:{},career:{},yellowTotal:0};
}
const attrSet=new Set(masterAttributeKeys);
export function createDevelopment(players){
  return Object.fromEntries(players.map(p=>[p.id,makeProfile(p)]));
}
function detail(c,p){return c?.profiles?.[p.id]??makeProfile(p);}
export function masterPlayerProfile(c,p){
  const d=detail(c,p),base=baseAttributes(p);
  const ratings=skillRatings(p,d.attributes,base);
  return {...d,overall:Math.round(mean(ratings)),curve:paths[d.trajectory]?.[0]??paths[2][0],
    potentialHint:d.age>31?"Margini ridotti":d.potential-Math.round(mean(ratings))>=18?"Da scoprire":d.potential>=87?"Elevato":"Buono"};
}
export function masterAvailable(c,p){
  const d=detail(c,p);
  return d.injury===0&&d.suspension===0;
}
export function masterMatchPlayer(c,p,clubIndex=0,cohesionOverride){
  const d=masterPlayerProfile(c,p);
  const cohesion=cohesionOverride??c.cohesion?.[clubIndex]??55;
  const condition=d.form*1.35+(d.morale-60)*.035-Math.max(0,d.fatigue-14)*.075+(cohesion-55)*.018;
  const six=skillRatings(p,d.attributes,baseAttributes(p));
  const sensitivities=[1.0,1.24,.82,.95,.79,.78];
  const attributes=Object.fromEntries(masterAttributeKeys.map(key=>[key,keep(d.attributes[key]+condition)]));
  return {...p,ratings:six.map((n,i)=>keep(n+condition*sensitivities[i])),attributes,
    dominantFoot:p.dominantFoot??(masterHash(p.id,"foot")%4===0?"left":"right"),
    staminaStart:clamp(Math.round(100-d.fatigue*.56),48,100),startingEnergy:clamp(1-d.fatigue*.0056,.48,1),available:masterAvailable(c,p),unavailable:!masterAvailable(c,p)};
}
export function masterTeamCondition(c,index=0){
  const club=c.clubs[index];
  if(!club)return {cohesion:0,fatigue:0,form:0,unavailable:0};
  const all=club.roster.map(p=>detail(c,p));
  const eleven=club.starters.map(i=>detail(c,club.roster[i]));
  return {cohesion:Math.round(c.cohesion?.[index]??55),fatigue:Math.round(mean(eleven.map(d=>d.fatigue))),
    form:rounded(mean(eleven.map(d=>d.form))),unavailable:all.filter(d=>d.injury||d.suspension).length};
}
function ageFactor(d,c,id){
  const [,peak,rate]=paths[d.trajectory]??paths[2];
  const curve=d.age<=peak?1.18-(peak-d.age)*.047:Math.max(.09,.98-(d.age-peak)*.16);
  return curve*rate*(d.trajectory===4?.62+(masterHash(c.season,c.round,id)%82)*.01:1);
}
function advanceAttr(d,c,p,budget,training=false){
  const attributes={...d.attributes},xp={...d.xp},gains={},earned={};
  const current=masterPlayerProfile(c,p).overall;
  const progress=clamp((d.potential-current)/19,.14,1);
  const factor=ageFactor(d,c,p.id)*progress;
  for(const [key,credit] of Object.entries(budget)){
    if(!attrSet.has(key)||credit<=0)continue;
    const maximum=key==="goalkeeping"&&p.role!=="POR"?27:Math.min(99,d.potential+(key==="positioning"?5:3));
    if(attributes[key]>=maximum)continue;
    const n=rounded(credit*factor);
    if(n<=0)continue;
    earned[key]=n;
    xp[key]=rounded((xp[key]??0)+n);
    const step=Math.min(Math.floor(xp[key]/2.2),maximum-attributes[key]);
    if(step>0){attributes[key]+=step;gains[key]=step;xp[key]=rounded(xp[key]-step*2.2);}
  }
  const overall=Math.round(mean(skillRatings(p,attributes,baseAttributes(p))));
  const stamp={season:c.season,round:c.round,overall};
  const history=overall!==d.history.at(-1)?.overall
    ?[...d.history,stamp].slice(-60):d.history;
  return {updated:{...d,attributes,xp,history},earned,gains,overall,beforeOverall:current};
}
const statFields=["minutes","goals","assists","passes","dribbles","recoveries","tackles","saves","yellow","red"];
export function masterPerformance(stats){
  if(stats===undefined||stats===null)return null;
  const source=Array.isArray(stats)?stats:Object.entries(stats).map(([id,line])=>({...line,id:Number(id)}));
  const result=new Map();
  for(const row of source){
    if(!row||!Number.isSafeInteger(row.id))continue;
    const out={id:row.id,started:!!row.started};
    for(const k of statFields)out[k]=clamp(Math.round(finite(row[k])),0,k==="minutes"?150: k==="passes"?200:100);
    if(out.minutes>0)result.set(row.id,out);
  }
  return result;
}
function statLine(old,line,rating){
  return {appearances:(old.appearances??0)+1,starts:(old.starts??0)+Number(line.started),
    ratingTotal:rounded((old.ratingTotal??0)+rating),
    ...Object.fromEntries(statFields.map(k=>[k,(old[k]??0)+line[k]]))};
}
function performanceBudget(line){
  const credits=Object.fromEntries(masterAttributeKeys.filter(k=>k!=="goalkeeping").map(k=>[k,(line.minutes/90)*.17+(line.started ? .023 : 0)]));
  const add=(value,keys)=>{for(const [k,mul] of keys) credits[k]=(credits[k]??0)+Math.min(1.05,value*mul);};
  add(line.goals,[["finishing",.37],["shotAccuracy",.30],["positioning",.24],["shotPower",.12]]);
  add(line.assists,[["passing",.43],["control",.17],["positioning",.15]]);
  add(line.passes,[["passing",.019],["control",.006]]);
  add(line.dribbles,[["dribbling",.16],["acceleration",.10],["control",.16]]);
  add(line.recoveries,[["positioning",.065],["tackling",.08]]);
  add(line.tackles,[["tackling",.16],["strength",.065]]);
  if(line.saves)add(line.saves,[["goalkeeping",.135],["positioning",.035]]);
  return credits;
}
const keeper=p=>p.role==="POR";
function virtualTeam(club,c,seed,score,conceded){
  const players=club.starters.map(i=>club.roster[i]).filter(Boolean);
  if(!players.length)return new Map();
  const result=new Map(players.map((p,i)=>{
    const rand=masterHash(seed,p.id);
    return [p.id,{id:p.id,minutes: i>6&&rand%5===0?66:(keeper(p)?90:80+rand%11),started:true,goals:0,assists:0,
      passes:keeper(p)?7+rand%8:16+rand%22,dribbles:keeper(p)?0:rand%5,recoveries:keeper(p)?0:rand%7,tackles:keeper(p)?0:rand%5,
      saves:keeper(p)?Math.max(0,2+rand%6-conceded):0,yellow:keeper(p)||rand%19!==0?0:1,red:0}];
  }));
  const attackers=players.filter(p=>/^(ATT|AD|AS|ASX|ADX|ALA|PC|CF|SP|FW|TRQ)$/.test(p.role));
  const finishers=attackers.length?attackers:players.slice(-5);
  for(let n=0;n<score;n++){
    const scorer=finishers[masterHash(seed,"goal",n)%finishers.length];
    result.get(scorer.id).goals++;
    const helpers=players.filter(p=>p.id!==scorer.id&&!keeper(p));
    if(helpers.length&&masterHash(seed,"assist",n)%6>0)result.get(helpers[masterHash(seed,"pass",n)%helpers.length].id).assists++;
  }
  return result;
}
function applyLine(d,c,p,line,own,other,seed){
  const credit=performanceBudget(line);
  if(keeper(p))credit.goalkeeping=(credit.goalkeeping??0)+line.minutes/90*.24;
  const rating=rounded(clamp(5.65+line.minutes/90*.37+line.goals*.85+line.assists*.53+line.dribbles*.04+
    line.passes*.012+line.recoveries*.075+line.tackles*.08+line.saves*.19+(own-other)*.17-line.yellow*.25-line.red*1.25,3,10));
  const out=advanceAttr(d,c,p,credit), tired=Math.max(0,d.fatigue-12)+line.minutes/90*(keeper(p)?15:16+(99-d.attributes.stamina)*.105);
  const injuryRisk=(Math.max(0,tired-52)*.00068+line.minutes*.00013)*(keeper(p) ? .6 : 1);
  const injured=masterHash(seed,p.id,"injury")/4294967296<injuryRisk;
  const yellowTotal=d.yellowTotal+line.yellow;
  const newSuspension=line.red?2:yellowTotal>=5?1:0;
  Object.assign(out.updated,{
    fatigue:clamp(rounded(tired),0,100),morale:clamp(d.morale+(own>other?3:own<other?-2:1)+(rating>=7?2:0),20,98),
    form:clamp(Math.round(d.form*.42+(rating-6)*.78+(own>other ? .22 : own<other ? -.25 : 0)),-2,2)||0,
    injury:Math.max(0,d.injury-1,injured?1+masterHash(seed,p.id,"weeks")%3:0),
    suspension:Math.max(0,d.suspension-1,newSuspension),yellowTotal:yellowTotal>=5?yellowTotal%5:yellowTotal,
    stats:statLine(d.stats,line,rating),career:statLine(d.career,line,rating),
  });
  return {profile:out.updated,report:{id:p.id,name:p.name,minutes:line.minutes,rating,xp:out.earned,
    gains:out.gains,overall:out.overall,beforeOverall:out.beforeOverall}};
}
function rest(d,served=false){
  return {...d,fatigue:Math.max(0,rounded(d.fatigue-(served?24:29))),injury:Math.max(0,d.injury-1),
    suspension:Math.max(0,d.suspension-Number(served)),morale:d.morale>43?d.morale-1:d.morale};
}
export function developMatchday(c,entries,provided,competition,rosterForMatch){
  const profiles={...c.profiles}, report=[], cohesion=[...(c.cohesion??c.clubs.map(()=>55))];
  const map=new Map();
  for(const g of entries){
    map.set(g.home,[g.homeGoals,g.awayGoals,g.away,g.played]);
    map.set(g.away,[g.awayGoals,g.homeGoals,g.home,g.played]);
  }
  for(const [idx,club] of c.clubs.entries()){
    if(competition==="cup"&&!map.has(idx))continue;
    const match=map.get(idx), seed=masterHash(c.seed,c.season,c.round,idx,competition);
    const simulated=match?virtualTeam(rosterForMatch?.(c,idx)??club,c,seed,match[0],match[1]):new Map();
    for(const p of club.roster){
      const d=detail(c,p);
      const line=match?(match[3]&&provided?provided.get(p.id):simulated.get(p.id)):null;
      if(line){
        const {profile,report:row}=applyLine(d,c,p,line,match[0],match[1],seed);
        profiles[p.id]={...profile,stats:{...profile.stats,club:idx}};
        if(idx===0)report.push(row);
      }else profiles[p.id]=rest(d,!!match);
    }
    if(match)cohesion[idx]=clamp(rounded(cohesion[idx]+(match[0]>match[1] ? .85 : match[0]===match[1] ? .55 : .22)),28,96);
  }
  return {...c,profiles,cohesion,developmentReport:report};
}
export function trainDevelopment(c,p,key){
  const d=detail(c,p);
  if(!attrSet.has(key)||!masterAvailable(c,p)||(key==="goalkeeping"&&!keeper(p)))return null;
  const {updated,earned}=advanceAttr(d,c,p,{[key]:.73},true);
  if(!earned[key])return null;
  return {...updated,fatigue:clamp(rounded(d.fatigue+3.5),0,100)};
}
export function developmentYear(c,players){
  const profiles={...c.profiles};
  for(const p of players){
    const d=detail(c,p), age=d.age+1;
    const attributes={...d.attributes};
    if(age>=33){
      for(const key of ["speed","acceleration","stamina","strength"]) attributes[key]=keep(attributes[key]-(age>=36?2:1));
    }
    if(age>=37)for(const key of ["control","tackling","goalkeeping"])attributes[key]=keep(attributes[key]-1);
    const overall=Math.round(mean(skillRatings(p,attributes,baseAttributes(p))));
    profiles[p.id]={...d,age,attributes,trajectory:age>=34?6:age>=31?5:d.trajectory,
      fatigue:0,injury:Math.max(0,d.injury-2),suspension:0,form:0,yellowTotal:0,stats:{},
      morale:clamp(Math.round((d.morale+62)*.5),25,95),
      history:[...d.history,{season:c.season+1,round:0,overall}].slice(-60)};
  }
  return profiles;
}
export function masterSeasonStats(c){
  const all=[...c.clubs,{roster:c.freeAgents??[]}].flatMap((club,index)=>club.roster.flatMap(p=>{
    const d=detail(c,p), t=d.stats; 
    return t.appearances?[{id:p.id,name:p.name,...t,club:t.club??index,role:p.role,rating:rounded(t.ratingTotal/t.appearances)}]:[];
  }));
  const rank=(key,filter=()=>true)=>all.filter(x=>filter(x)&&(x[key]??0)>0).sort((a,b)=>b[key]-a[key]||a.minutes-b.minutes||a.id-b.id).slice(0,15);
  return {scorers:rank("goals"),assists:rank("assists"),keepers:rank("saves",p=>p.role==="POR"),
    rated:rank("rating",p=>p.appearances>=Math.min(5,Math.max(1,c.round/2)))};
}
export function readDevelopment(raw,players){
  const base=createDevelopment(players);
  if(!raw||typeof raw!=="object")return base;
  for(const [id,d] of Object.entries(raw)){
    if(!Object.hasOwn(base,id)||!d||!Number.isInteger(d.age)||d.age<15||d.age>49||!Array.isArray(d.history)
       ||masterAttributeKeys.some(key=>!Number.isInteger(d.attributes?.[key])||d.attributes[key]<1||d.attributes[key]>99))continue;
    base[id]={...base[id],...d,age:clamp(d.age,15,49),potential:clamp(finite(d.potential,70),1,99),
      fatigue:clamp(finite(d.fatigue),0,100),form:clamp(finite(d.form),-2,2),morale:clamp(finite(d.morale,62),0,100),
      injury:clamp(finite(d.injury),0,4),suspension:clamp(finite(d.suspension),0,4),
      xp:Object.fromEntries(masterAttributeKeys.filter(k=>Number.isFinite(d.xp?.[k])).map(k=>[k,clamp(d.xp[k],0,99)])),
      history:d.history.filter(h=>h&&Number.isInteger(h.season)&&Number.isInteger(h.round)&&Number.isInteger(h.overall)).slice(-60),
      stats:d.stats&&typeof d.stats==="object"?d.stats:{},career:d.career&&typeof d.career==="object"?d.career:{}};
  }
  return base;
}
