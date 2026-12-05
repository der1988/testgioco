/** Original fictional beach doubles. Colors are high-contrast tournament uniform accents. */
const nation=(id,name,flag,abbr,players,colors,rating)=>({id,name,flag,abbr,players,colors,rating});
export const beachNations=[
  nation("ita","Italia","🇮🇹","ITA",["Leo Valli","Nico Gentile"],["#399ee8","#203874"],89),
  nation("bra","Brasile","🇧🇷","BRA",["Davi Marques","Rui Santana"],["#f2ca46","#2a754f"],97),
  nation("usa","Stati Uniti","🇺🇸","USA",["Eli Harper","Mika Shaw"],["#e95965","#303654"],92),
  nation("nor","Norvegia","🇳🇴","NOR",["Iver Solheim","Leif Strand"],["#b32c47","#282d4c"],96),
  nation("swe","Svezia","🇸🇪","SWE",["Theo Lund","Lukas Ek"],["#e5bf3b","#324c9a"],95),
  nation("ned","Paesi Bassi","🇳🇱","NED",["Bram de Wit","Cas Smit"],["#fa8a42","#693047"],90),
  nation("ger","Germania","🇩🇪","GER",["Mika Kern","Hannes Falk"],["#f1e6d0","#38343f"],88),
  nation("fra","Francia","🇫🇷","FRA",["Jules Bernard","Maxime Leroy"],["#545fcf","#353371"],86),
  nation("esp","Spagna","🇪🇸","ESP",["Adri Vega","Nico León"],["#e2553f","#85394a"],82),
  nation("can","Canada","🇨🇦","CAN",["Émile Girard","Alex Reed"],["#f27a86","#764057"],84),
  nation("sui","Svizzera","🇨🇭","SUI",["Loris Meier","Marc Frei"],["#e55b71","#77283e"],83),
  nation("pol","Polonia","🇵🇱","POL",["Mikołaj Nowak","Kamil Lis"],["#fff0ea","#ae4864"],85),
  nation("aus","Australia","🇦🇺","AUS",["Jai Bennett","Finn Webb"],["#ffbd55","#265c60"],80),
  nation("jpn","Giappone","🇯🇵","JPN",["Sōta Hara","Ren Kato"],["#ec97aa","#594185"],78),
  nation("cze","Cechia","🇨🇿","CZE",["Matěj Veselý","Lukáš Marek"],["#84cbff","#583b78"],91),
  nation("lat","Lettonia","🇱🇻","LAT",["Jānis Ozols","Emīls Bērziņš"],["#a95694","#412951"],81),
];

export const beachRounds=["Ottavi di finale","Quarti di finale","Semifinale","Finale"];
export const beachMatchTarget=round=>round===3?15:11;

// The top seeds are in separate quarters. Shuffle only within groups of four
// so pools of similar strength rotate without putting all favorites in one half.
const pairings=[[1,16],[8,9],[5,12],[4,13],[3,14],[6,11],[7,10],[2,15]];
const node=(home=null,away=null)=>({home,away,score:null,winner:null});
function shuffled(group,random){
  for(let i=group.length-1;i>0;i--){
    const j=Math.min(i,Math.max(0,Math.floor(random()*(i+1))));
    [group[i],group[j]]=[group[j],group[i]];
  }
  return group;
}
function makeDraw(random){
  const ranked=[...beachNations].sort((a,b)=>b.rating-a.rating);
  const seeded=[0,4,8,12].flatMap(i=>shuffled(ranked.slice(i,i+4),random));
  return [
    pairings.map(([a,b])=>node(seeded[a-1],seeded[b-1])),
    Array.from({length:4},()=>node()),
    Array.from({length:2},()=>node()),
    [node()],
  ];
}
function completeSet(a,b,target){
  if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||Math.min(a,b)<0)return false;
  const hi=Math.max(a,b), lo=Math.min(a,b);
  // A set with a gap greater than two ends the instant the target is reached.
  return hi===target ? hi-lo>=2 : hi>target&&hi-lo===2;
}
function simulate(home,away,target,random){
  // The model scores a complete set, not just a selected winner. Stronger
  // teams have an edge on each rally; even low seeds can make an upset.
  const chance=Math.max(.31,Math.min(.69,.5+(home.rating-away.rating)*.013));
  let a=0,b=0;
  while(!completeSet(a,b,target)){
    if(a+b>128){
      // A rare long deuce cannot block the UI (even with a deterministic RNG).
      if(random()<chance)a=Math.max(a,b+2);
      else b=Math.max(b,a+2);
      break;
    }
    if(random()<chance)a++;
    else b++;
  }
  return [a,b];
}
export function createBeachTournament(nationId,random=Math.random){
  const team=beachNations.find(c=>c.id===nationId);
  if(!team)throw new RangeError("Nazionale Beach Volley sconosciuta");
  let rounds,round,matchIndex,status,champion,lastResult;
  function reset(){
    rounds=makeDraw(random);
    round=0;
    matchIndex=rounds[0].findIndex(m=>m.home===team||m.away===team);
    status="ready";
    champion=null;
    lastResult=null;
  }
  function record(match,a,b,index){
    const winner=a>b?match.home:match.away;
    match.score=[a,b];
    match.winner=winner;
    if(round<3)rounds[round+1][Math.floor(index/2)][index%2===0?"home":"away"]=winner;
  }
  function current(){
    const match=rounds[round][matchIndex];
    if(match.home===team)return match;
    return {home:team,away:match.home,score:match.score?[match.score[1],match.score[0]]:null,winner:match.winner};
  }
  function finish(homeScore,awayScore){
    if(status!=="ready"||!completeSet(homeScore,awayScore,beachMatchTarget(round)))return false;
    const matches=rounds[round], own=matches[matchIndex];
    for(const [i,match] of matches.entries()){
      if(i===matchIndex){
        if(match.home===team)record(match,homeScore,awayScore,i);
        else record(match,awayScore,homeScore,i);
      }else record(match,...simulate(match.home,match.away,beachMatchTarget(round),random),i);
    }
    lastResult={...current()};
    if(own.winner!==team){status="eliminated";if(round===3)champion=own.winner;}
    else if(round===3){status="champion";champion=team;}
    else {round++;matchIndex=Math.floor(matchIndex/2);}
    return true;
  }
  reset();
  return {
    team,
    get rounds(){return rounds;},
    get round(){return round;},
    get fixture(){return current();},
    get status(){return status;},
    get champion(){return champion;},
    get lastResult(){return lastResult;},
    finish,
    restart(){reset();return this;},
  };
}
