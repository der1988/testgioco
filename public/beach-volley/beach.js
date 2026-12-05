import {mountPlayPause} from "../play-pause.js?v=1";
import { keyboard as K, navigation } from "../keyboard-layout.js";
import { createVolley, volley } from "../atletica/volley.js?v=tramonto1";
import { createVolleyMusic } from "../atletica/volley-music.js?v=sabbia1";
import { createBeachMenuMusic } from "./menu-music.js?v=wave1";
import { beachNations, beachRounds, beachMatchTarget, createBeachTournament } from "./tournament.js?v=tramonto1";
import { skillHex, meanSkills } from "../skill-hex.js?v=esa1";
import { beachProfile, beachSkills } from "./scouting.js?v=esa1";
import { mountBeachScenery } from "./scenery.js?v=tramonto1";

const $=id=>document.getElementById(id);
const menu=$("beach-menu"), board=$("beach-board"), play=$("beach-play"), court=$("beach-court"), result=$("beach-result");
const pointer=$("beach-pointer"), context=court.getContext("2d",{alpha:false});
const panels=["map","friendly","teams","bracket","practice"];
const routes=[...document.querySelectorAll("[data-route]")];
const nations=beachNations;
const friendlyIds=nations.slice(0,2).map(n=>n.id), friendlySides=[...document.querySelectorAll("[data-side]")];
let friendlySide=0;
const squads=new Map();
const practiceLabels={rally:"Scambio libero",receive:"Ricezione",spike:"Schiacciata",serve:"Battuta"};
const findNation=id=>nations.find(n=>n.id===id)??nations[0];
const matchMusic=createVolleyMusic(), menuMusic=createBeachMenuMusic();
menuMusic.setActive(true);
const stopScenery=mountBeachScenery($("beach-scene"));
addEventListener("pagehide",e=>{if(!e.persisted)stopScenery();});

let screen="map", game=null, gameSpec=null, tournament=null, selected=nations[0].id, chosen=0;
let placed=null, pointerPos=null, last=0, accumulator=0, lastDir="", repeatAt=0, previous={};
let completion=null;
const keys=new Set(), touchAxes={left:[0,0],right:[0,0]}, touchButtons={l2:0,r2:0}, touchSlots=new Map();
let l2Latched=false,r2Latched=false;
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
const flagName=n=>n?n.flag+" "+n.name:"Da definire";
const put=(node,text)=>{if(node.textContent!==text)node.textContent=text;};
context.imageSmoothingEnabled=false;

function clearTouch(){
  for(const node of touchSlots.values()){
    delete node.dataset.held;
    node.style.removeProperty("--sx");node.style.removeProperty("--sy");
  }
  touchSlots.clear();touchAxes.left=[0,0];touchAxes.right=[0,0];
  touchButtons.l2=touchButtons.r2=0;l2Latched=r2Latched=false;
}
function clear(){
  keys.clear();clearTouch();accumulator=0;
}
function resetPointer(){
  if(placed)placed.classList.remove("pad-over");
  placed=null;pointerPos=null;pointer.setAttribute("hidden","");
}
function routeFocus(i,focus){
  chosen=(i+routes.length)%routes.length;
  routes.forEach((b,j)=>b.classList.toggle("is-current",j===chosen));
  if(focus)routes[chosen].focus({preventScroll:true});
}
function panel(name){
  screen=name;document.body.dataset.screen=name;
  clear();resetPointer();
  board.dataset.panel=name;
  for(const id of panels)$("beach-"+id).hidden=id!==name;
  if(name==="teams"||name==="friendly")paintSquads(name);
  if(name==="bracket")paintBracket();
  matchMusic.setActive(false);menuMusic.setActive(true);
  menu.hidden=false;play.hidden=true;result.hidden=true;
  game=null;gameSpec=null;completion=null;
  window.scrollTo(0,0);
  if(name==="map")routeFocus(chosen,true);
  else if(name==="teams"||name==="friendly")focusNation(name);
  else if(name==="bracket")$("bracket-next").focus({preventScroll:true});
  else $("beach-"+name).querySelector("[data-drill]")?.focus({preventScroll:true});
}
function back(hardware=false){
  if(screen==="play"||screen==="result"){
    panel(gameSpec?.type==="tournament"?"bracket":gameSpec?.type==="practice"?"practice":"friendly");
  } else if(screen!=="map")panel("map");
  else if(hardware)location.assign("./");
}
document.querySelectorAll("[data-back]").forEach(b=>b.addEventListener("click",()=>back()));
for(const [i,b] of routes.entries()){
  b.addEventListener("pointerenter",()=>routeFocus(i,false));
  b.addEventListener("focus",()=>routeFocus(i,false));
  b.addEventListener("click",()=>{
    if(b.dataset.route==="tournament")panel(tournament?"bracket":"teams");
    else panel(b.dataset.route);
  });
}

const squadId=screenName=>screenName==="teams"?selected:friendlyIds[friendlySide];
function focusNation(screenName){
  squads.get(screenName).buttons.get(squadId(screenName))?.focus({preventScroll:true});
}
function previewSquad(screenName,id){
  const picker=squads.get(screenName), n=findNation(id);
  if(picker.shown===n.id)return;
  picker.shown=n.id;
  for(const [code,button] of picker.buttons)button.classList.toggle("is-preview",code===n.id);
  picker.preview.style.setProperty("--team",n.colors[0]);
  picker.preview.style.setProperty("--team-alt",n.colors[1]);
  put(picker.nation,n.flag+" "+n.name);
  put(picker.abbr,n.abbr);
  const abilities=n.players.map((_,index)=>beachProfile(n,index));
  const graph=(stats,label,color)=>skillHex(stats,{labels:beachSkills,title:label,color,compact:true});
  picker.summary.innerHTML=graph(meanSkills(abilities), "Media della coppia: "+n.name, "#84efe0");
  picker.cards.replaceChildren(...n.players.map((name,index)=>{
    const card=document.createElement("figure"), chart=document.createElement("div"), caption=document.createElement("figcaption");
    chart.className="squad-chart";
    chart.innerHTML=graph(abilities[index], "Profilo di "+name, index===0?"#ffc387":"#ff9fc5");
    caption.textContent=name;
    card.append(caption,chart);
    return card;
  }));
}
function paintSquads(name){
  const active=squadId(name), picker=squads.get(name);
  for(const [id,b] of picker.buttons){
    const reserved=name==="friendly"&&id===friendlyIds[1-friendlySide];
    b.setAttribute("aria-pressed",String(id===active));
    b.setAttribute("aria-disabled",String(reserved));
  }
  if(name==="teams")put($("nation-line"),flagName(findNation(active))+" · Iscrizione");
  else{
    for(const [side,b] of friendlySides.entries())b.setAttribute("aria-pressed",String(side===friendlySide));
    put($("friendly-home-name"),flagName(findNation(friendlyIds[0])));
    put($("friendly-away-name"),flagName(findNation(friendlyIds[1])));
    put($("friendly-note"),friendlySide===0?"Scegli chi controlli.":"Scegli chi affronti.");
  }
  previewSquad(name,active);
}
function pickSquad(name,id){
  if(name==="teams")selected=id;
  else{
    if(id===friendlyIds[1-friendlySide])return;
    friendlyIds[friendlySide]=id;
  }
  paintSquads(name);
}
function mountPicker(screenName,id){
  const root=$(id);
  root.className="squad-picker";
  root.innerHTML=`<aside class="squad-preview" aria-label="Anteprima della coppia">
      <header><span>LA COPPIA</span><b data-squad-abbr></b></header>
      <h3 data-squad-name></h3>
      <div class="squad-skills">
        <div class="squad-average">
          <div class="squad-average-copy"><strong>Media squadra</strong><small>Valori di scouting</small></div>
          <div class="squad-team-chart"></div>
        </div>
        <div class="squad-cards"></div>
      </div>
      <p class="squad-legend">BAT Battuta · RIC Ricezione · ALZ Alzata · ATT Attacco · MUR Muro · DIF Difesa</p>
    </aside>
    <div class="squad-catalog">
      <p class="squad-instructions">Passa su una nazionale per vedere la coppia. Selezionala con ✕ o con un clic.</p>
      <div class="beach-nations" role="group" aria-label="Nazionali"></div>
    </div>`;
  const grid=root.querySelector(".beach-nations"), preview=root.querySelector(".squad-preview");
  const picker={grid,preview,nation:preview.querySelector("[data-squad-name]"),abbr:preview.querySelector("[data-squad-abbr]"),
    summary:preview.querySelector(".squad-team-chart"),cards:preview.querySelector(".squad-cards"),shown:null,buttons:new Map()};
  squads.set(screenName,picker);
  for(const n of nations){
    const b=document.createElement("button"), flag=document.createElement("span"), label=document.createElement("b");
    b.type="button";b.dataset.nation=n.id;b.style.setProperty("--team",n.colors[0]);b.style.setProperty("--team-alt",n.colors[1]);
    flag.textContent=n.flag;flag.setAttribute("aria-hidden","true");label.textContent=n.name;
    b.append(flag,label);
    picker.buttons.set(n.id,b);
    b.addEventListener("pointerenter",()=>previewSquad(screenName,n.id));
    b.addEventListener("focus",()=>previewSquad(screenName,n.id));
    b.addEventListener("click",()=>pickSquad(screenName,n.id));
    grid.append(b);
  }
  grid.addEventListener("pointerleave",()=>{
    if(screenName===screen&&!placed?.matches("[data-nation]"))previewSquad(screenName,document.activeElement?.dataset.nation??squadId(screenName));
  });
  paintSquads(screenName);
}
mountPicker("friendly","friendly-picker");
mountPicker("teams","tournament-picker");
friendlySides.forEach((b,side)=>b.addEventListener("click",()=>{
  friendlySide=side;paintSquads("friendly");focusNation("friendly");
}));
$("friendly-start").addEventListener("click",()=>{
  startGame({type:"friendly",home:findNation(friendlyIds[0]),away:findNation(friendlyIds[1]),targetScore:11});
});
$("tournament-create").addEventListener("click",()=>{
  tournament=createBeachTournament(selected);panel("bracket");
});
$("tournament-new").addEventListener("click",()=>panel("teams"));
$("bracket-next").addEventListener("click",()=>{
  if(!tournament)return;
  if(tournament.status!=="ready"){tournament.restart();paintBracket();return;}
  const {home,away}=tournament.fixture;
  startGame({type:"tournament",home,away,targetScore:beachMatchTarget(tournament.round),round:tournament.round});
});
function paintBracket(){
  const draw=$("bracket-grid");
  draw.replaceChildren();
  if(!tournament)return;
  const active=tournament.status==="ready", {round,fixture,team}=tournament;
  put($("bracket-status"),active
    ?`${beachRounds[round]} · ${fixture.home.name} vs ${fixture.away.name} · Set a ${beachMatchTarget(round)}`
    :tournament.status==="champion"?team.flag+" "+team.name+" vince la Sunset Cup!":team.flag+" "+team.name+" eliminata ai "+beachRounds[round].toLowerCase()+".");
  put($("bracket-next"),active?"▶ GIOCA · "+beachRounds[round]:"↻ NUOVO SORTEGGIO");
  for(const [index,matches] of tournament.rounds.entries()){
    const column=document.createElement("section"), name=document.createElement("h3");
    column.className="bracket-round";name.textContent=beachRounds[index];column.append(name);
    for(const match of matches){
      const el=document.createElement("div");
      el.className="bracket-match";
      if(active&&index===round&&[match.home,match.away].includes(team))el.classList.add("is-live");
      for(const [i,n] of [match.home,match.away].entries()){
        const a=document.createElement(n&&match.winner===n?"strong":"span"), b=document.createElement("b");
        a.textContent=n?n.flag+" "+n.abbr:"···";a.title=flagName(n);
        b.textContent=match.score?String(match.score[i]):"–";el.append(a,b);
      }
      el.setAttribute("aria-label",flagName(match.home)+" contro "+flagName(match.away)+(match.score?", "+match.score.join(" a "):""));
      column.append(el);
    }
    draw.append(column);
  }
  draw.scrollLeft=0;
  if(round>=2) {
    requestAnimationFrame(()=>{
      if(screen==="bracket")draw.scrollLeft=draw.scrollWidth-draw.clientWidth;
    });
  }
}
for(const b of document.querySelectorAll("[data-drill]"))
  b.addEventListener("click",()=>startGame({type:"practice",training:b.dataset.drill}));

function kit(n,swapped=false){
  if(!n)return undefined;
  const [color,shorts]=n.colors;
  return {name:n.abbr,color:swapped?shorts:color,light:swapped?"#fbeac3":"#ffe6c3"};
}
function kitClash(a,b){
  if(!a||!b)return false;
  const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  const A=rgb(a.colors[0]),B=rgb(b.colors[0]);
  return Math.hypot(...A.map((v,i)=>v-B[i]))<100;
}
function startGame(spec){
  gameSpec=spec;
  completion=null;clear();resetPointer();
  const {home,away,targetScore,training}=spec;
  game=createVolley({home:kit(home),away:kit(away,kitClash(home,away)),targetScore,training,
    onMatchEnd:({winner,score})=>finishGame(spec,winner,score)});
  screen="play";document.body.dataset.screen=screen;
  menuMusic.setActive(false);matchMusic.setActive(true);
  menu.hidden=true;play.hidden=false;result.hidden=true;$("beach-retry").hidden=false;
  put($("beach-play-title"),spec.type==="tournament"?beachRounds[spec.round]:training?practiceLabels[training]:"Amichevole");
  put($("beach-play-controls"),volley[0].controls);
  $("beach-key-guide").hidden=true;$("beach-keys").setAttribute("aria-expanded","false");
  court.focus({preventScroll:true});drawGame();
}
function drawGame(){
  if(!game)return;
  context.save();try{game.draw(context);}finally{context.restore();}
  put($("beach-score"),game.status());
}
function finishGame(spec,winner,score){
  if(screen!=="play"||gameSpec!==spec)return;
  screen="result";document.body.dataset.screen=screen;clear();
  matchMusic.setActive(false);menuMusic.setActive(true);
  const won=winner===0;
  let headline=won?"Vittoria!":"Set agli avversari", note=flagName(spec.home)+" contro "+flagName(spec.away);
  const competitive=spec.type==="tournament";
  if(competitive){
    const valid=tournament?.finish(...score);
    if(valid&&tournament.status==="champion"){headline="Campioni della Sunset Cup!";note=flagName(spec.home)+" ha vinto il torneo.";}
    else if(valid&&tournament.status==="eliminated"){headline="Torneo concluso";note=flagName(spec.away)+" passa il turno.";}
    else if(valid){headline="Passi il turno!";note="Prossima partita: "+beachRounds[tournament.round]+" contro "+flagName(tournament.fixture.away)+".";}
  }
  completion={competitive,spec};
  put($("result-mode"),competitive?"SUNSET CUP · "+beachRounds[spec.round]:"AMICHEVOLE · FINE SET");
  put($("result-title"),headline);put($("result-score"),score.join(" : "));put($("result-note"),note);
  put($("result-next"),competitive?"TABELLONE ▶":"▶ RIVINCITA");
  put($("result-back"),"← MAPPA");
  $("beach-retry").hidden=true;
  result.hidden=false;$("result-next").focus({preventScroll:true});
}
$("result-next").addEventListener("click",()=>{
  if(!completion)return;
  if(completion.competitive)panel("bracket");
  else startGame(completion.spec);
});
$("result-back").addEventListener("click",()=>panel("map"));
$("beach-back").addEventListener("click",()=>back());
$("beach-retry").addEventListener("click",()=>{if(screen==="play"&&gameSpec)startGame(gameSpec);});
$("beach-keys").addEventListener("click",()=>{
  const g=$("beach-key-guide");g.hidden=!g.hidden;$("beach-keys").setAttribute("aria-expanded",String(!g.hidden));
});

function controls(){
  const root=screen==="result"?result:board;
  return [...root.querySelectorAll("button")].filter(b=>!b.disabled&&b.getClientRects().length);
}
function navigate(dir){
  resetPointer();
  if(screen==="map"){routeFocus(chosen+(["down","right"].includes(dir)?1:-1),true);return;}
  const items=controls(), from=document.activeElement, i=items.indexOf(from), positive=["down","right"].includes(dir);
  if(i<0){items[0]?.focus({preventScroll:true});return;}
  const picker=squads.get(screen);
  if(picker&&from.dataset.nation&&(dir==="up"||dir==="down")){
    const options=[...picker.buttons.values()], cols=getComputedStyle(picker.grid).gridTemplateColumns.split(" ").length;
    const adjacent=options[options.indexOf(from)+(positive?cols:-cols)];
    if(adjacent){adjacent.focus({preventScroll:false});previewSquad(screen,adjacent.dataset.nation);return;}
  }
  items[(i+(positive?1:-1)+items.length)%items.length]?.focus({preventScroll:false});
}
function activate(){
  const active=placed??document.activeElement;
  if(active?.matches("button,a")&&active.getClientRects().length){active.click();return;}
  if(screen==="map")routes[chosen].click();
}
function movePointer(x,y,dt){
  if(Math.hypot(x,y)<.19)return;
  if(!pointerPos){
    const r=document.activeElement?.getBoundingClientRect();
    pointerPos=r?.width?[r.left+r.width*.5,r.top+r.height*.5]:[innerWidth*.32,innerHeight*.45];
  }
  pointerPos[0]=clamp(pointerPos[0]+x*dt*510,4,innerWidth-15);
  pointerPos[1]=clamp(pointerPos[1]+y*dt*510,4,innerHeight-19);
  pointer.style.transform=`translate3d(${pointerPos[0]}px,${pointerPos[1]}px,0)`;pointer.removeAttribute("hidden");
  const over=document.elementFromPoint(...pointerPos)?.closest("button,a");
  if(over===placed)return;
  placed?.classList.remove("pad-over");placed=over;
  placed?.classList.add("pad-over");
  if(squads.has(screen)){
    previewSquad(screen,placed?.dataset.nation??document.activeElement?.dataset.nation??squadId(screen));
  }
}
window.addEventListener("keydown",event=>{
  if(event.altKey||event.metaKey||event.ctrlKey)return;
  const code=event.code;
  if(screen==="play"){
    if(code==="Escape"){event.preventDefault();if(!event.repeat)back();return;}
    if(code===K.square){event.preventDefault();if(!event.repeat&&gameSpec)startGame(gameSpec);return;}
    if(!Object.values(K).includes(code))return;
    if(!event.repeat&&code===K.l2)l2Latched=true;
    if(!event.repeat&&code===K.r2)r2Latched=true;
    event.preventDefault();keys.add(code);return;
  }
  if(code==="Escape"||code===K.circle){event.preventDefault();if(!event.repeat)back(true);return;}
  if(code===K.cross||code==="Enter"&&!event.target.closest?.("button,a")){
    event.preventDefault();if(!event.repeat)activate();return;
  }
  const arrow={ArrowLeft:"left",ArrowRight:"right",ArrowUp:"up",ArrowDown:"down"}[code];
  const dir=navigation[code]||arrow;
  if(dir){event.preventDefault();navigate(dir);}
});
window.addEventListener("keyup",event=>keys.delete(event.code));
window.addEventListener("blur",()=>{clear();resetPointer();last=0;});
document.addEventListener("visibilitychange",()=>{if(document.hidden){clear();resetPointer();last=0;}});

function touchInput(node,e){
  const {stick,press}=node.dataset, r=node.getBoundingClientRect();
  if(stick){
    let x=(e.clientX-r.left-r.width/2)/(r.width*.4), y=(e.clientY-r.top-r.height/2)/(r.height*.4);
    const length=Math.max(1,Math.hypot(x,y));x/=length;y/=length;
    touchAxes[stick]=[x,y];node.style.setProperty("--sx",x*r.width*.29+"px");node.style.setProperty("--sy",y*r.height*.29+"px");
  }else if(press==="l2")touchButtons.l2=1;
  else if(press==="r2")touchButtons.r2=clamp(.25+.75*(1-(e.clientY-r.top)/r.height),.25,1);
}
for(const node of document.querySelectorAll("[data-stick],[data-press]")){
  node.addEventListener("contextmenu",e=>e.preventDefault());
  node.addEventListener("pointerdown",e=>{
    if(screen!=="play"||[...touchSlots.values()].includes(node))return;
    e.preventDefault();node.setPointerCapture(e.pointerId);touchSlots.set(e.pointerId,node);node.dataset.held="";
    if(node.dataset.press==="l2")l2Latched=true;
    if(node.dataset.press==="r2")r2Latched=true;
    touchInput(node,e);
  });
  node.addEventListener("pointermove",e=>{if(touchSlots.get(e.pointerId)===node)touchInput(node,e);});
  for(const type of ["pointerup","pointercancel","lostpointercapture"])node.addEventListener(type,e=>{
    if(touchSlots.get(e.pointerId)!==node)return;
    touchSlots.delete(e.pointerId);delete node.dataset.held;
    const {stick,press}=node.dataset;
    if(stick){touchAxes[stick]=[0,0];node.style.removeProperty("--sx");node.style.removeProperty("--sy");}
    if(press)touchButtons[press]=0;
  });
}
function frame(stamp){
  requestAnimationFrame(frame);
  const dt=last?clamp((stamp-last)*.001,0,.055):0;last=stamp;
  if(document.hidden)return;
  let pad;
  try{pad=[...(navigator.getGamepads?.()??[])].find(p=>p?.connected);}catch{}
  if(pause.pad(pad))return;
  const axis=i=>{const n=pad?.axes?.[i]??0;return Math.abs(n)<.15?0:Math.sign(n)*(Math.abs(n)-.15)/.85;};
  const value=i=>pad?.buttons?.[i]?.value??0;
  const down=i=>Boolean(pad?.buttons?.[i]?.pressed||value(i)>.52);
  const now={a:down(0),b:down(1),square:down(2),start:down(9)},edge=k=>now[k]&&!previous[k];
  if(screen==="play"&&game){
    if(edge("start"))back();
    else if(edge("square")&&gameSpec)startGame(gameSpec);
    else if(dt){
      const fromKeys=(p,n)=>+(keys.has(p))-+(keys.has(n));
      const combine=(v,i,k)=>clamp(v+axis(i)+k,-1,1);
      const input={
        x:combine(touchAxes.left[0],0,fromKeys(K.right,K.left)),y:combine(touchAxes.left[1],1,fromKeys(K.down,K.up)),
        rx:combine(touchAxes.right[0],2,fromKeys(K.aimRight,K.aimLeft)),ry:combine(touchAxes.right[1],3,fromKeys(K.aimDown,K.aimUp)),
        l2:Math.max(touchButtons.l2,value(6),+keys.has(K.l2),+l2Latched),
        r2:Math.max(touchButtons.r2,value(7),+keys.has(K.r2),.72*+r2Latched),
        a:now.a||keys.has(K.cross),b:now.b||keys.has(K.circle),ap:edge("a"),bp:edge("b"),
      };
      accumulator+=dt;
      while(accumulator>=1/120 && screen==="play"){
        accumulator-=1/120;
        game.step(1/120,input);
        l2Latched=r2Latched=false;input.ap=input.bp=false;
      }
      drawGame();
    }
  }else{
    movePointer(axis(2),axis(3),dt);
    const x=axis(0)||+down(15)-+down(14), y=axis(1)||+down(13)-+down(12);
    const dir=Math.max(Math.abs(x),Math.abs(y))<.32?"":Math.abs(x)>Math.abs(y)?(x<0?"left":"right"):(y<0?"up":"down");
    if(dir&&(dir!==lastDir||stamp>=repeatAt)){navigate(dir);repeatAt=stamp+(dir!==lastDir?320:130);}
    lastDir=dir;
    if(edge("b")||edge("start")&&screen==="result")back(true);
    else if(edge("a"))activate();
  }
  previous=now;
}
const pause=mountPlayPause({active:()=>screen==="play",title:()=>$("beach-play-title").textContent,
  controls:()=>$("beach-play-controls").textContent,keyboard:()=>$("beach-key-guide").textContent,
  onPause:()=>{clear();matchMusic.setActive(false);},onResume:()=>{matchMusic.setActive(true);court.focus({preventScroll:true});},
  onRestart:()=>startGame(gameSpec),onBack:()=>back()});
requestAnimationFrame(frame);
