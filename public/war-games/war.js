import {mountPlayPause} from "../play-pause.js?v=1";
import {soldiers,defaultSquad,checkSquad} from "./squad.js?v=3";
import {createMission,update,exit} from "./mission.js?v=3";
import {makeGround,draw} from "./art.js?v=chioma1";
import {portrait} from "./soldiers.js?v=3";
import {createSectionMenuMusic} from "../section-menu-music.js";
const $=s=>document.getElementById(s);
const menu=$("menu"),briefing=$("briefing"),play=$("play"),end=$("end"),launch=$("mission");
const ctx=$("screen").getContext("2d",{alpha:false}),ground=makeGround(),music=createSectionMenuMusic();
const record="moonybaboon.war-games.01.clear";
const keys=new Set(), touch={left:[0,0],right:[0,0]}, tapFire=new Set();
const rosterKey="moonybaboon.war-games.squad.v1";
let game=null,group=false,swap=false,clock=null,acc=0,previous=[],sound=null,selected=[...defaultSquad],navHeld=false;
try{
  if(localStorage.getItem(record))$("mission-status").textContent="COMPLETATA · RIGIOCA";
  const loaded=JSON.parse(localStorage.getItem(rosterKey));
  if(checkSquad(loaded))selected=loaded;
}catch{}
draw($("preview").getContext("2d"),ground,createMission(selected),true);
const squadRail=$("squad-rail"), briefingStart=$("briefing-start");
const text=(tag,copy="",cls="")=>{
  const e=document.createElement(tag);e.className=cls;e.textContent=copy;return e;
};
const thumbnail=kit=>{
  const cn=document.createElement("canvas");cn.width=36;cn.height=32;cn.setAttribute("aria-hidden","true");portrait(cn,kit.portrait);return cn;
};
const tiles=soldiers.map(kit=>{
  const tile=text("button","","soldier-choice");tile.type="button";tile.dataset.soldier=kit.id;
  const labels=text("div"),title=text("strong",kit.name+" · "+kit.gear),order=text("small");
  labels.append(title,order);tile.append(thumbnail(kit),labels,text("span",kit.description));
  tile.setAttribute("aria-label",kit.name+", "+kit.gear);
  tile.addEventListener("click",()=>{
    if(selected.includes(kit.id))selected=selected.filter(id=>id!==kit.id);
    else if(selected.length<3)selected.push(kit.id);
    else{paintBriefing("Togli un soldato prima di aggiungerne un altro.");return;}
    paintBriefing();
  });
  $("briefing-roster").append(tile);
  return {kit,tile,order};
});
function paintBriefing(note=""){
  for(const {kit,tile,order} of tiles){
    const i=selected.indexOf(kit.id);
    tile.setAttribute("aria-pressed",String(i>=0));
    order.textContent=i<0?kit.role:`0${i+1} · ${i===0?"TU":"SQUADRA"}`;
  }
  briefingStart.disabled=!checkSquad(selected);
  $("briefing-count").value=selected.length+" / 3"+(note?" · "+note:"");
}
function openBriefing(){
  menu.hidden=true;briefing.hidden=false;
  paintBriefing();tiles[0].tile.focus({preventScroll:true});
}
function focusBriefing(delta){
  const stops=[$("briefing-back"),...tiles.map(x=>x.tile),...(briefingStart.disabled?[]:[briefingStart])];
  const i=stops.indexOf(document.activeElement);
  stops[(i+delta+stops.length)%stops.length].focus({preventScroll:true});
}
let cards=[];
function paintRail(){
  cards=game.squadMembers.map(a=>{
    const row=text("li","","soldier-plate"),copy=text("div","","soldier-copy");
    const role=text("small",a.kit.role),order=text("span");order.dataset.order="";
    const meter=document.createElement("meter");
    meter.min=0;meter.max=5;meter.value=a.health;meter.dataset.health="";
    meter.setAttribute("aria-label","Energia di "+a.kit.name);
    copy.append(role,text("strong",a.kit.name),order,meter);
    row.append(thumbnail(a.kit),copy);
    return {a,row,order,meter,copy,role};
  });
  $("active-squad").replaceChildren(...cards.map(x=>x.row));
}
music.sync(true);
function unlock(){
  try{const A=window.AudioContext||window.webkitAudioContext;if(A){sound??=new A();if(sound.state==="suspended")sound.resume().catch(()=>{});}}catch{}
}
const cues={burst:[180,70,.055],blast:[96,42,.22],precision:[380,102,.10],pulse:[588,216,.10],swap:[310,460,.07], hit:[118,62,.13], join:[375,630,.09], split:[530,270,.1], radio:[345,870,.28], won:[445,880,.4], lost:[285,77,.36]};
function cue(name){
  if(sound?.state!=="running"||!cues[name])return;
  const [start,end,len]=cues[name],t=sound.currentTime,o=sound.createOscillator(),g=sound.createGain();
  o.type=name==="burst"?"square":"triangle";o.frequency.setValueAtTime(start,t);
  o.frequency.exponentialRampToValueAtTime(end,t+len);g.gain.setValueAtTime(name==="burst"?.016:.036,t);
  g.gain.exponentialRampToValueAtTime(.0001,t+len);o.connect(g).connect(sound.destination);o.start();o.stop(t+len);
}
window.addEventListener("pointerdown",unlock,{capture:true,passive:true});
window.addEventListener("keydown",unlock,true);
const resetInput=()=>{keys.clear();tapFire.clear();for(const k of Object.keys(touch))touch[k]=[0,0];group=false;swap=false;acc=0;};
function start(){
  if(!checkSquad(selected))return;
  try{localStorage.setItem(rosterKey,JSON.stringify(selected));}catch{}
  resetInput();game=createMission(selected);menu.hidden=true;briefing.hidden=true;end.hidden=true;play.hidden=false;music.sync(false);paintRail();status();
  $("screen").focus({preventScroll:true});draw(ctx,ground,game);
}
function shelf(){
  resetInput();game=null;end.hidden=true;play.hidden=true;briefing.hidden=true;menu.hidden=false;music.sync(true);launch.focus();
}
launch.addEventListener("click",openBriefing);
briefingStart.addEventListener("click",start);$("briefing-back").addEventListener("click",shelf);
$("retry").addEventListener("click",start);$("missions").addEventListener("click",shelf);
const onKey=new Set(["KeyW","KeyA","KeyS","KeyD","KeyE","KeyH","KeyZ","ArrowUp","ArrowLeft","ArrowDown","ArrowRight"]);
window.addEventListener("keydown",e=>{
  if(e.code==="Escape"&&!e.repeat){e.preventDefault();if(game||!briefing.hidden)shelf();else location.href="./";return;}
  if(!briefing.hidden && /^(Arrow|Key[WASD])/.test(e.code)){
    e.preventDefault();focusBriefing(/Left|Up|Key[WA]/.test(e.code)?-1:1);return;
  }
  if(!game&&!e.repeat&&(e.code==="KeyH"||e.code==="Enter"&&document.activeElement===document.body)){
    e.preventDefault();
    if(briefing.hidden)openBriefing();else document.activeElement?.click();return;
  }
  if(game&&!game.result&&onKey.has(e.code)){
    e.preventDefault();keys.add(e.code);
    if(e.code==="KeyH"&&!e.repeat)group=true;
    if(e.code==="KeyZ"&&!e.repeat)swap=true;
  }
});
window.addEventListener("keyup",e=>keys.delete(e.code));
window.addEventListener("blur",()=>{resetInput();document.querySelectorAll(".stick i").forEach(i=>i.style.transform="");});
window.addEventListener("pagehide",()=>music.sync(false));
window.addEventListener("pageshow",()=>music.sync(!game));
for(const stick of document.querySelectorAll("[data-stick]")){
  const side=stick.dataset.stick;let id=null;
  function set(e){
    const r=stick.getBoundingClientRect(),rx=(e.clientX-r.left-r.width/2)/(r.width*.4),ry=(e.clientY-r.top-r.height/2)/(r.height*.4),d=Math.max(1,Math.hypot(rx,ry));
    touch[side]=[rx/d,ry/d];
    stick.firstElementChild.style.transform=`translate(${rx/d*r.width*.29}px,${ry/d*r.height*.29}px)`;
  }
  stick.addEventListener("pointerdown",e=>{if(id!==null)return;id=e.pointerId;stick.setPointerCapture(id);set(e);});
  stick.addEventListener("pointermove",e=>{if(id===e.pointerId)set(e);});
  for(const name of ["pointerup","pointercancel","lostpointercapture"])stick.addEventListener(name,e=>{if(e.pointerId===id){id=null;touch[side]=[0,0];stick.firstElementChild.style.transform="";}});
}
$("touch-group").addEventListener("click",()=>{group=true;});
$("touch-swap").addEventListener("click",()=>{swap=true;});
const fire=$("touch-fire");
fire.addEventListener("pointerdown",e=>{fire.setPointerCapture(e.pointerId);tapFire.add(e.pointerId);});
for(const event of ["pointerup","pointercancel","lostpointercapture"])fire.addEventListener(event,e=>tapFire.delete(e.pointerId));
const keyAxis=(a,b)=>+keys.has(b)-+keys.has(a);
const padAxis=(p,i)=>{const a=p?.axes[i]||0;return Math.abs(a)<.14?0:Math.sign(a)*(Math.abs(a)-.14)/.86;};
const dominant=(...xs)=>xs.reduce((a,b)=>Math.abs(a)>=Math.abs(b)?a:b,0);
function status(){
  const target=game.radio?"Raggiungi la zona di rientro con la squadra":"Recupera il radiofaro a nord-est";
  const close=game.radio&&Math.hypot(game.player.x-exit.x,game.player.y-exit.y)<21;
  const objective=close&&!game.squad?"Riunisci la squadra con ✕ / H":target;
  const squad=game.squad?"SQUADRA UNITA":"SQUADRA SEPARATA";
  if($("objective").value!==objective)$("objective").value=objective;
  if($("group").value!==squad)$("group").value=squad;
  squadRail.toggleAttribute("data-split",!game.squad);
  for(const {a,row,order,meter,copy,role} of cards){
    const active=a===game.player;
    row.toggleAttribute("data-active",active);
    copy.classList.toggle("meter-hidden",!active);
    const title=active?a.kit.gear:a.kit.role;
    if(role.textContent!==title)role.textContent=title;
    if(meter.value!==a.health)meter.value=a.health;
    const label=active?"TU":game.squad?"SEGUE":"IN POSIZIONE";
    if(order.textContent!==label)order.textContent=label;
  }
}
function result(){
  const won=game.result==="won";
  $("outcome").textContent=won?"Missione compiuta":"Missione fallita";
  $("summary").textContent=won?"Radiofaro recuperato. Tutta la squadra è rientrata.":"La squadra ha perso il contatto. Puoi riprovare dall’inizio.";
  if(won){try{localStorage.setItem(record,"1");}catch{}$("mission-status").textContent="COMPLETATA · RIGIOCA";}
  end.hidden=false;$("retry").focus({preventScroll:true});
}
function frame(now){
  requestAnimationFrame(frame);
  const dt=clock===null?0:Math.min(.075,(now-clock)/1000);clock=now;
  let p;try{p=Array.from(navigator.getGamepads?.()||[]).find(Boolean);}catch{}
  if(pause.pad(p))return;
  const buttons=p?.buttons.map(b=>b.pressed||b.value>.45)||[], edge=i=>buttons[i]&&!previous[i];
  if(!game){
    const nav=dominant(padAxis(p,0),padAxis(p,1),buttons[13]||buttons[15]?1:0,buttons[12]||buttons[14]?-1:0);
    if(!briefing.hidden){
      if(Math.abs(nav)>.58&&!navHeld)focusBriefing(Math.sign(nav));
      if(edge(0))document.activeElement?.click();
      if(edge(9)&&!briefingStart.disabled)start();
      if(edge(1))shelf();
    }else if(edge(0)){unlock();openBriefing();}
    else if(edge(1))location.href="./";
    navHeld=Math.abs(nav)>.58;
  }else if(edge(9)){shelf();}
  else if(game.result){
    if(edge(0))start();
    else if(edge(1))shelf();
  }else{
    group||=edge(0)===true;swap||=edge(4)===true;
    const i={
      x:dominant(keyAxis("KeyA","KeyD"),padAxis(p,0),touch.left[0]),
      y:dominant(keyAxis("KeyW","KeyS"),padAxis(p,1),touch.left[1]),
      ax:dominant(keyAxis("ArrowLeft","ArrowRight"),padAxis(p,2),touch.right[0]),
      ay:dominant(keyAxis("ArrowUp","ArrowDown"),padAxis(p,3),touch.right[1]),
      fire:keys.has("KeyE")||tapFire.size>0||(p?.buttons[7]?.value||0)>.16||Boolean(buttons[7]),
      group,swap,
    };
    acc+=dt;
    while(acc>=1/120&&!game.result){
      update(game,i,1/120);for(const event of game.events)cue(event);
      i.group=false;i.swap=false;group=false;swap=false;acc-=1/120;
    }
    status();draw(ctx,ground,game);
    if(game.result)result();
  }
  previous=buttons;
}
const pause=mountPlayPause({active:()=>Boolean(game&&!game.result),title:"War Games · Il segnale perduto",
  controls:"LS muove il soldato. RS mira. R2 spara. Con ✕ lasci la squadra sul posto o la richiami. Con L1 cambi soldato. Recupera il radiofaro e porta tutta la squadra al rientro.",
  keyboard:"WASD muovi · Frecce mira · E spara · H raggruppa/separa · Z cambia soldato.",
  onPause:resetInput,onRestart:start,onBack:shelf});
requestAnimationFrame(frame);
