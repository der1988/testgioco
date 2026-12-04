import { keyboard as K, navigation } from "../keyboard-layout.js";
import { climb } from "./climb.js?v=bandiera1";
import { ice } from "./ice.js?v=atterraggio1";
import { volley } from "./volley.js?v=salto-lento1";
import { createVolleyMusic } from "./volley-music.js?v=sabbia1";
import { createSportSound } from "./sport-sound.js?v=atletica3";
import { createSectionMenuMusic } from "../section-menu-music.js";

const areas = [
  ["winter", "Ghiaccio", [ice]],
  ["beach", "Spiaggia", volley],
  ["rock", "Roccia", [climb]],
];
const $ = id => document.getElementById(id);
const menu = $("ath-menu"), play = $("ath-play"), canvas = $("ath-screen");
const status = $("ath-status"), climbHud=$("climb-hud"), climbAltitude=$("climb-altitude");
const climbBars=["left","right"].map(side=>[$("climb-"+side),$("climb-"+side+"-value")]);
const ctx = canvas.getContext("2d", {alpha:false});
ctx.imageSmoothingEnabled = false;
const music = createSectionMenuMusic();
const volleyballMusic = createVolleyMusic();
const sound = createSportSound();
const cards = [];
let chosen = 0, descriptor, game;
let previous = {};
let navDue = 0, lastDir = "", lastStamp, accumulator = 0;
const held = new Set(), taps = new Set();
const axes = {left:[0,0],right:[0,0]};
const buttons = {l2:0,r2:0,a:0,b:0};
const pointers = new Map();
const keyCodes = new Set([...Object.values(K),"Enter","Escape"]);
const clamp = (x,lo,hi) => Math.min(hi,Math.max(lo,x));
function select(index, focus=false) {
  chosen = clamp(index, 0, cards.length-1);
  cards.forEach((card,i) => {
    card.tabIndex = i === chosen ? 0 : -1;
    if (i===chosen) card.setAttribute("aria-current","true");
    else card.removeAttribute("aria-current");
  });
  if (focus) cards[chosen]?.focus();
}
function clearTouch() {
  for (const {node} of pointers.values()) {
    node.removeAttribute("data-held");
    node.style.removeProperty("--sx");
    node.style.removeProperty("--sy");
  }
  pointers.clear();
  axes.left = [0,0]; axes.right = [0,0];
  for (const key of Object.keys(buttons)) buttons[key] = 0;
  taps.clear();
}
function start(entry) {
  clearTouch();
  descriptor = entry;
  sound.select(entry.id);
  reset();
  menu.hidden = true;
  play.hidden = false;
  document.body.dataset.playing = entry.id;
  canvas.setAttribute("aria-label",entry.title);
  $("ath-title").textContent=entry.title;
  $("ath-key-guide").textContent=entry===ice
    ?"LS: WASD · RS: ↓/↑, piega e distendi · L2: Q, ruota a sinistra · R2: E, ruota a destra · Atterra in asse · □: G, riparti"
    :"LS: WASD · RS: frecce · L2: Q · R2: E · ✕: H · ○: J · □: G";
  if(entry===climb) $("ath-key-guide").textContent="WASD: mano SX · Frecce: mano DX · Q/E: presa. Afferra la magnesite con il braccio stanco; agita la mano libera se si avvicina un uccello.";
  climbHud.hidden=entry!==climb;
  if(entry===volley[0]) $("ath-key-guide").textContent="WASD muovi · Frecce: ↓ bagher, ↑ alzata/battuta; combina ←/→ per la direzione · Q cambia giocatore · E salta · Rilascia le frecce in aria per schiacciare · G riparti";
  document.querySelector('[data-press="l2"]').setAttribute("aria-label",entry===volley[0]?"Cambia giocatore":"Grilletto sinistro");
  $("ath-controls").textContent=entry.controls;
  $("ath-key-guide").hidden=true;
  $("ath-keys").setAttribute("aria-expanded","false");
  music.sync(false);
  volleyballMusic.setActive(entry===volley[0]);
  canvas.focus({preventScroll:true});
  draw();
}
function reset() {
  if (!descriptor) return;
  game = descriptor.create();
  accumulator = 0;
  taps.clear();
}
function back() {
  if (!descriptor) return;
  volleyballMusic.setActive(false);
  descriptor=undefined;
  game=undefined;
  sound.select();
  clearTouch();
  play.hidden=true;
  climbHud.hidden=true;
  menu.hidden=false;
  delete document.body.dataset.playing;
  music.sync(true);
  select(chosen,true);
}
function draw() {
  ctx.save();
  try { game.draw(ctx); } finally { ctx.restore(); }
  if(descriptor===climb){
    game.state.hands.forEach((hand,i)=>{
      const [bar,value]=climbBars[i], n=Math.round(hand.stamina);
      if(bar.value!==n)bar.value=n;
      if(value.textContent!==n+"%")value.textContent=n+"%";
    });
    const text=(game.state.metres===1000?"1.000":String(game.state.metres))+" m · "+game.state.checkpoint+"/10";
    if(climbAltitude.textContent!==text)climbAltitude.textContent=text;
  }
  const note=game.status?.()||"";
  document.body.toggleAttribute("data-match-over",descriptor===volley[0]&&game.state?.phase==="match");
  if(note!==status.textContent) status.textContent=note;
  status.hidden=!note;
}
for (const [area,label,entries] of areas) {
  const section = document.createElement("section");
  section.className = "events";
  section.dataset.area = area;
  const title = document.createElement("h2");
  title.textContent = label;
  const grid = document.createElement("div");
  grid.className = "event-grid";
  for (const entry of entries) {
    const i = cards.length;
    const card = document.createElement("button");
    card.type = "button";
    card.className = "event-card";
    card.dataset.event = entry.id;
    const preview = document.createElement("canvas");
    preview.width=384; preview.height=216;
    preview.setAttribute("aria-hidden","true");
    const cg=preview.getContext("2d",{alpha:false});
    cg.imageSmoothingEnabled=false;
    entry.create().draw(cg);
    const name=document.createElement("strong"), copy=document.createElement("span");
    name.textContent=entry.title; copy.textContent=entry.description;
    card.append(preview,name,copy);
    card.addEventListener("focus",()=>select(i));
    card.addEventListener("click",()=>{select(i);start(entry)});
    grid.append(card);
    cards.push(card);
  }
  section.append(title,grid);
  $("ath-disciplines").append(section);
}

$("ath-back").addEventListener("click",back);
$("ath-retry").addEventListener("click",()=>{reset();canvas.focus()});
$("ath-keys").addEventListener("click",()=>{
  const keys=$("ath-key-guide");
  keys.hidden=!keys.hidden;
  $("ath-keys").setAttribute("aria-expanded",String(!keys.hidden));
});
function navigate(dir) {
  if (dir==="left" || dir==="right") {
    select(chosen+(dir==="left"?-1:1),true);
    return;
  }
  const r=cards[chosen].getBoundingClientRect();
  const x=r.left+r.width/2, y=r.top+r.height/2, sign=dir==="up"?-1:1;
  let best=-1, cost=Infinity;
  cards.forEach((card,i)=>{
    const b=card.getBoundingClientRect();
    const dy=(b.top+b.height/2-y)*sign;
    if (dy<r.height/3) return;
    const v=dy*3+Math.abs(b.left+b.width/2-x);
    if(v<cost) {cost=v;best=i;}
  });
  if(best>=0) select(best,true);
}
const directions=navigation;
window.addEventListener("keydown",event=>{
  if(!keyCodes.has(event.code) || event.altKey || event.metaKey || event.ctrlKey) return;
  if (!game) {
    if(directions[event.code]) {event.preventDefault(); navigate(directions[event.code]);}
    else if((event.code==="Escape"||event.code===K.circle) && !event.repeat) location.assign("./");
    else if((event.code==="Enter"||event.code===K.cross) && !event.repeat && (event.code===K.cross || !event.target.closest?.("button,a"))) {event.preventDefault();cards[chosen]?.click();}
    return;
  }
  if(event.target.closest?.("button") && ["Enter","Space"].includes(event.code)) return;
  event.preventDefault();
  if(!event.repeat && event.code==="Escape") {back();return;}
  if(!event.repeat && event.code===K.square) {reset();return;}
  held.add(event.code);
  if(!event.repeat && event.code===K.cross) taps.add("a");
  if(!event.repeat && event.code===K.circle) taps.add("b");
});
window.addEventListener("keyup",event=>held.delete(event.code));
window.addEventListener("blur",()=>{held.clear();clearTouch()});
document.addEventListener("visibilitychange",()=>{if(document.hidden){held.clear();clearTouch();sound.update(0);accumulator=0;lastStamp=undefined}});
function updateTouch(node,event) {
  const kind=node.dataset.stick,key=node.dataset.press;
  const r=node.getBoundingClientRect();
  if(kind) {
    let x=(event.clientX-(r.left+r.width/2))/(r.width*.4);
    let y=(event.clientY-(r.top+r.height/2))/(r.height*.4);
    const len=Math.max(1,Math.hypot(x,y));
    x/=len;y/=len;
    axes[kind]=[x,y];
    node.style.setProperty("--sx",x*r.width*.29+"px");
    node.style.setProperty("--sy",y*r.height*.29+"px");
  } else if(key==="l2"&&descriptor===volley[0])buttons[key]=1;
  else buttons[key]=key==="l2" || key==="r2" ? clamp(.25+.75*(1-(event.clientY-r.top)/r.height),.25,1) : 1;
}
for(const node of document.querySelectorAll("[data-stick],[data-press]")) {
  node.addEventListener("contextmenu",event=>event.preventDefault());
  node.addEventListener("pointerdown",event=>{
    if(!game || [...pointers.values()].some(p=>p.node===node)) return;
    event.preventDefault();
    pointers.set(event.pointerId,{node});
    node.setPointerCapture(event.pointerId);
    node.setAttribute("data-held","");
    updateTouch(node,event);
    if(["a","b"].includes(node.dataset.press)||node.dataset.press==="l2"&&descriptor===volley[0]) taps.add(node.dataset.press);
  });
  node.addEventListener("pointermove",event=>{if(pointers.get(event.pointerId)?.node===node)updateTouch(node,event)});
  for(const name of ["pointerup","pointercancel","lostpointercapture"]) node.addEventListener(name,event=>{
    if(pointers.get(event.pointerId)?.node!==node)return;
    pointers.delete(event.pointerId);
    node.removeAttribute("data-held");
    if(node.dataset.stick) {
      axes[node.dataset.stick]=[0,0];
      node.style.removeProperty("--sx");
      node.style.removeProperty("--sy");
    } else buttons[node.dataset.press]=0;
  });
}
function frame(stamp) {
  requestAnimationFrame(frame);
  const dt=lastStamp===undefined ? 0 : clamp((stamp-lastStamp)*.001,0,.055);
  lastStamp=stamp;
  if(document.hidden)return;
  const pad = [...(navigator.getGamepads?.() || [])].find(p=>p?.connected);
  const axis=i=> {
    const v=pad?.axes[i]||0;
    return Math.abs(v)<.15?0:Math.sign(v)*(Math.abs(v)-.15)/.85;
  };
  const button=i=>pad?.buttons[i]?.value ?? 0;
  const down=i=>Boolean(pad?.buttons[i]?.pressed || button(i)>.52);
  const now={a:down(0),b:down(1),square:down(2),start:down(9)};
  const edge=k=>now[k]&&!previous[k];
  if(game) {
    if(edge("start")) back();
    else {
      if(edge("square"))reset();
      if(edge("a"))taps.add("a");
      if(edge("b"))taps.add("b");
      const keyAxis=(p,n)=>Number(held.has(p))-Number(held.has(n));
      const combine=(v,i,k)=>clamp(v+axis(i)+k,-1,1);
      const input={
        x:combine(axes.left[0],0,keyAxis(K.right,K.left)),
        y:combine(axes.left[1],1,keyAxis(K.down,K.up)),
        rx:combine(axes.right[0],2,keyAxis(K.aimRight,K.aimLeft)),
        ry:combine(axes.right[1],3,keyAxis(K.aimDown,K.aimUp)),
        l2:Math.max(buttons.l2,button(6),Number(held.has(K.l2)),Number(taps.has("l2"))),
        r2:Math.max(buttons.r2,button(7),Number(held.has(K.r2))),
        a:now.a||!!buttons.a||held.has(K.cross),
        b:now.b||!!buttons.b||held.has(K.circle),
        ap:taps.has("a"),bp:taps.has("b"),
      };
      accumulator+=dt;
      while(accumulator>=1/120) {
        game.step(1/120,input);
        taps.clear();
        input.ap=input.bp=false;
        accumulator-=1/120;
      }
      sound.update(game.sensation?.() || 0);
      draw();
    }
  } else {
    const x=axis(0)||Number(down(15))-Number(down(14));
    const y=axis(1)||Number(down(13))-Number(down(12));
    const dir=Math.max(Math.abs(x),Math.abs(y))<.32?"":Math.abs(x)>Math.abs(y)?(x<0?"left":"right"):(y<0?"up":"down");
    if(dir && (dir!==lastDir||stamp>=navDue)) {navigate(dir);navDue=stamp+(dir!==lastDir?320:130);}
    lastDir=dir;
    if(edge("a"))cards[chosen]?.click();
    if(edge("b"))location.assign("./");
  }
  previous=now;
}
select(0);
music.sync(true);
requestAnimationFrame(frame);
