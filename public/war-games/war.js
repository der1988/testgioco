import {createMission,update,exit} from "./mission.js";
import {makeGround,draw} from "./art.js?v=2";
import {portrait} from "./soldiers.js?v=2";
import {createSectionMenuMusic} from "../section-menu-music.js";
const $=s=>document.getElementById(s);
const menu=$("menu"),play=$("play"),end=$("end"),launch=$("mission");
const ctx=$("screen").getContext("2d",{alpha:false}),ground=makeGround(),music=createSectionMenuMusic();
const record="moonybaboon.war-games.01.clear";
const keys=new Set(), touch={left:[0,0],right:[0,0]}, tapFire=new Set();
let game=null,group=false,clock=null,acc=0,previous=[],sound=null;
try{if(localStorage.getItem(record))$("mission-status").textContent="COMPLETATA · RIGIOCA";}catch{}
draw($("preview").getContext("2d"),ground,createMission(),true);
for(const canvas of document.querySelectorAll("[data-portrait]"))portrait(canvas,Number(canvas.dataset.portrait));
const squadRail=$("squad-rail"),health=$("health"),orders=[...squadRail.querySelectorAll("[data-order]")];
music.sync(true);
function unlock(){
  try{const A=window.AudioContext||window.webkitAudioContext;if(A){sound??=new A();if(sound.state==="suspended")sound.resume().catch(()=>{});}}catch{}
}
const cues={shot:[180,70,.055], hit:[118,62,.13], join:[375,630,.09], split:[530,270,.1], radio:[345,870,.28], won:[445,880,.4], lost:[285,77,.36]};
function cue(name){
  if(sound?.state!=="running"||!cues[name])return;
  const [start,end,len]=cues[name],t=sound.currentTime,o=sound.createOscillator(),g=sound.createGain();
  o.type=name==="shot"?"square":"triangle";o.frequency.setValueAtTime(start,t);
  o.frequency.exponentialRampToValueAtTime(end,t+len);g.gain.setValueAtTime(name==="shot"?.016:.036,t);
  g.gain.exponentialRampToValueAtTime(.0001,t+len);o.connect(g).connect(sound.destination);o.start();o.stop(t+len);
}
window.addEventListener("pointerdown",unlock,{capture:true,passive:true});
window.addEventListener("keydown",unlock,true);
const resetInput=()=>{keys.clear();tapFire.clear();for(const k of Object.keys(touch))touch[k]=[0,0];group=false;acc=0;};
function start(){
  resetInput();game=createMission();menu.hidden=true;end.hidden=true;play.hidden=false;music.sync(false);status();
  $("back").focus({preventScroll:true});draw(ctx,ground,game);
}
function shelf(){
  resetInput();game=null;end.hidden=true;play.hidden=true;menu.hidden=false;music.sync(true);launch.focus();
}
launch.addEventListener("click",start);
$("back").addEventListener("click",shelf);$("retry").addEventListener("click",start);$("missions").addEventListener("click",shelf);
const onKey=new Set(["KeyW","KeyA","KeyS","KeyD","KeyE","KeyH","ArrowUp","ArrowLeft","ArrowDown","ArrowRight"]);
window.addEventListener("keydown",e=>{
  if(e.code==="Escape"&&!e.repeat){e.preventDefault();if(game)shelf();else location.href="./";return;}
  if(!game&&!e.repeat&&(e.code==="KeyH"||e.code==="Enter"&&document.activeElement===document.body)){
    e.preventDefault();start();return;
  }
  if(game&&!game.result&&onKey.has(e.code)){e.preventDefault();keys.add(e.code);if(e.code==="KeyH"&&!e.repeat)group=true;}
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
  if(health.value!==game.player.health)health.value=game.player.health;
  if(squadRail.hasAttribute("data-split")===game.squad){
    squadRail.toggleAttribute("data-split",!game.squad);
    for(const order of orders)order.textContent=game.squad?"SEGUE":"IN POSIZIONE";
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
  const dt=clock===null?0:Math.min(.075,(now-clock)/1000);clock=now;
  let p;try{p=Array.from(navigator.getGamepads?.()||[]).find(Boolean);}catch{}
  const buttons=p?.buttons.map(b=>b.pressed||b.value>.45)||[], edge=i=>buttons[i]&&!previous[i];
  if(!game){
    if(edge(0)){unlock();start();}
    else if(edge(1))location.href="./";
  }else if(edge(9)){shelf();}
  else if(game.result){
    if(edge(0))start();
    else if(edge(1))shelf();
  }else{
    group||=edge(0)===true;
    const i={
      x:dominant(keyAxis("KeyA","KeyD"),padAxis(p,0),touch.left[0]),
      y:dominant(keyAxis("KeyW","KeyS"),padAxis(p,1),touch.left[1]),
      ax:dominant(keyAxis("ArrowLeft","ArrowRight"),padAxis(p,2),touch.right[0]),
      ay:dominant(keyAxis("ArrowUp","ArrowDown"),padAxis(p,3),touch.right[1]),
      fire:keys.has("KeyE")||tapFire.size>0||(p?.buttons[7]?.value||0)>.16||Boolean(buttons[7]),
      group,
    };
    acc+=dt;
    while(acc>=1/120&&!game.result){
      update(game,i,1/120);for(const event of game.events)cue(event);
      i.group=false;group=false;acc-=1/120;
    }
    status();draw(ctx,ground,game);
    if(game.result)result();
  }
  previous=buttons;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
