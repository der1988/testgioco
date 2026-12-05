import {mountPlayPause} from "../play-pause.js?v=1";
import { covers } from "./games/catalog.js?v=sala1";
import { keyboard as K } from "../keyboard-layout.js";
import { createSectionMenuMusic } from "../section-menu-music.js";

const $=id=>document.getElementById(id);
const menu=$("cover-menu"),list=$("cover-list"),play=$("cover-play"),screen=$("cover-screen");
const ctx=screen.getContext("2d",{alpha:false});
ctx.imageSmoothingEnabled=false;
const menuMusic=createSectionMenuMusic();
const held=new Set(),edges=new Set(),pointers=new Map();
const axes={left:[0,0],right:[0,0]}, thumb={l2:0,r2:0,l1:0,r1:0,a:0,b:0};
const saturate=n=>Math.min(1,Math.max(0,n||0));
const keySet=new Set([...Object.values(K),"Enter","Escape"]);
const maxStep=1/120, saveKey="moonybaboon.cover.records.v1";
let records={}, selected=0, descriptor=null, game=null, accumulator=0, last;
let audioContext=null, soundAt=-1, padEdges=[], navPrevious="", nextRepeat=0, mode="shelf";
try{
  const loaded=JSON.parse(localStorage.getItem(saveKey)||"null");
  if(loaded&&typeof loaded==="object"&&!Array.isArray(loaded))records=loaded;
}catch{}
function unlock(event){
  if(event&&!event.isTrusted)return;
  const C=window.AudioContext||window.webkitAudioContext;
  if(!C)return;
  try{
    audioContext??=new C();
    if(audioContext.state==="suspended")audioContext.resume().catch(()=>{});
  }catch{}
}
const tones={
  boost:[144,268,.085,"triangle"], point:[445,680,.12,"square"], hit:[125,62,.13,"triangle"],
  win:[350,740,.32,"triangle"], lose:[302,102,.27,"triangle"], grab:[270,417,.08,"square"],
  click:[340,285,.050,"square"],
};
function sfx(name){
  const tone=tones[name];
  if(!tone||audioContext?.state!=="running")return;
  const t=audioContext.currentTime;
  if(t-soundAt<.042&&name!=="win"&&name!=="lose")return;
  soundAt=t;
  try{
    const osc=audioContext.createOscillator(),gain=audioContext.createGain();
    osc.type=tone[3];
    osc.frequency.setValueAtTime(tone[0],t);
    osc.frequency.exponentialRampToValueAtTime(tone[1],t+tone[2]);
    gain.gain.setValueAtTime(.035,t);
    gain.gain.exponentialRampToValueAtTime(.0001,t+tone[2]);
    osc.connect(gain);gain.connect(audioContext.destination);
    osc.start(t);osc.stop(t+tone[2]+.01);
  }catch{}
}
window.addEventListener("pointerdown",unlock,{capture:true,passive:true});
window.addEventListener("keydown",unlock,{capture:true});
menuMusic.sync(true);
const cards=covers.map((entry,i)=>{
  const button=document.createElement("button"), canvas=document.createElement("canvas");
  button.type="button";button.className="cover-card";button.dataset.game=entry.id;
  canvas.width=384;canvas.height=216;canvas.setAttribute("aria-hidden","true");
  const art=canvas.getContext("2d",{alpha:false});art.imageSmoothingEnabled=false;
  entry.create().draw(art);
  const title=document.createElement("strong"), original=document.createElement("small");
  const description=document.createElement("span"), best=document.createElement("span");
  title.textContent=entry.title;original.textContent=entry.original+" · "+entry.year;
  description.textContent=entry.description;best.className="cover-best";
  button.append(canvas,title,original,description,best);list.append(button);
  button.addEventListener("click",()=>start(i));
  button.addEventListener("focus",()=>setSelected(i));
  return {button,best};
});
function bestLabel(index){
  const e=records[covers[index].id];
  const text=e?.cleared?"COMPLETATO":e?.score>0?"RECORD "+e.score.toLocaleString("it-IT"):"NESSUN RECORD";
  cards[index].best.textContent=text;
}
covers.forEach((_,i)=>bestLabel(i));
function setSelected(index,focus=false,click=false){
  if(index<0||index>=cards.length)return;
  if(click&&selected!==index)sfx("click");
  selected=index;
  cards.forEach(({button},j)=>{
    button.tabIndex=j===index?0:-1;
    if(j===index)button.setAttribute("aria-current","true");else button.removeAttribute("aria-current");
  });
  if(focus)cards[index].button.focus({preventScroll:false});
}
const linked=new URL(location.href).searchParams.get("game");
setSelected(Math.max(0,covers.findIndex(entry=>entry.id===linked)));
function navigate(key){
  const sign=key==="left"||key==="up"?-1:1;
  if(key==="left"||key==="right")return setSelected(Math.min(cards.length-1,Math.max(0,selected+sign)),true,true);
  const r=cards[selected].button.getBoundingClientRect();let best=Infinity,index=selected;
  for(const [i,{button}] of cards.entries()){
    const b=button.getBoundingClientRect(), delta=(b.top-r.top)*sign;
    if(delta<20)continue;
    const distance=delta*5+Math.abs(b.left-r.left);
    if(distance<best){best=distance;index=i;}
  }
  setSelected(index,true,true);
}
function configureTouch(){
  const controls=descriptor.controls??"";
  const tags=["left"];
  for(const [tag,re] of Object.entries({right:/\bRS\b/i,r2:/\bR2\b/i,l2:/\bL2\b/i,r1:/\bR1\b/i,l1:/\bL1\b/i,a:/[✕×]|\bX\b/i,b:/[○◯]|\bJ\b/i})){
    if(re.test(controls))tags.push(tag);
  }
  for(const node of document.querySelectorAll("[data-stick],[data-input]"))node.hidden=!tags.includes(node.dataset.stick??node.dataset.input);
}
function start(i=selected){
  setSelected(i);
  descriptor=covers[selected];
  menuMusic.sync(false);
  menu.hidden=true;play.hidden=false;
  $("cover-title").textContent=descriptor.title;
  $("cover-controls").textContent=descriptor.controls;
  screen.setAttribute("aria-label",descriptor.title);
  configureTouch();
  $("cover-key-guide").hidden=true;
  $("cover-keys").setAttribute("aria-expanded","false");
  const url=new URL(location.href);url.searchParams.set("game",descriptor.id);history.replaceState(null,"",url);
  newRun();
}
function newRun(){
  if(!descriptor)return;
  mode="play";game=descriptor.create();
  $("cover-result").hidden=true;
  clear();
  screen.focus({preventScroll:true});
  draw();
}
function shelf(){
  clear();mode="shelf";game=null;descriptor=null;
  $("cover-result").hidden=true;
  play.hidden=true;menu.hidden=false;
  menuMusic.sync(true);
  setSelected(selected,true);
}
function end(result){
  if(mode!=="play")return;
  mode="result";
  const old=records[descriptor.id]??{}, score=Math.max(0,Math.floor(result.score??0)), win=result.phase==="won";
  records[descriptor.id]={score:Math.max(Number(old.score)||0,score),cleared:!!old.cleared||win};
  try{localStorage.setItem(saveKey,JSON.stringify(records));}catch{}
  bestLabel(selected);
  $("cover-result-kicker").textContent=descriptor.title+" / "+descriptor.original;
  $("cover-result-title").textContent=win?"Missione compiuta":"Fine partita";
  $("cover-summary").textContent=result.summary??result.objective??"";
  $("cover-result-score").textContent="Punti: "+score.toLocaleString("it-IT")+" · Record: "+records[descriptor.id].score.toLocaleString("it-IT");
  $("cover-result").hidden=false;
  $("cover-again").focus({preventScroll:true});
  sfx(win?"win":"lose");
  clear();
}
function clear(){
  held.clear();edges.clear();accumulator=0;
  axes.left=[0,0];axes.right=[0,0];
  for(const key of Object.keys(thumb))thumb[key]=0;
  for(const node of pointers.values()){
    node.removeAttribute("data-held");node.style.removeProperty("--sx");node.style.removeProperty("--sy");
  }
  pointers.clear();
}
$("cover-retry").addEventListener("click",newRun);
$("cover-again").addEventListener("click",newRun);
$("cover-back").addEventListener("click",shelf);
$("cover-shelf").addEventListener("click",shelf);
$("cover-keys").addEventListener("click",()=>{
  const text=$("cover-key-guide"), open=text.hidden;
  text.hidden=!open;$("cover-keys").setAttribute("aria-expanded",String(open));
});

const directionByKey={KeyA:"left",KeyD:"right",KeyW:"up",KeyS:"down",ArrowLeft:"left",ArrowRight:"right",ArrowUp:"up",ArrowDown:"down"};
window.addEventListener("keydown",e=>{
  if(mode==="result"&&e.key==="Tab"){
    e.preventDefault();
    (document.activeElement===$("cover-again")?$("cover-shelf"):$("cover-again")).focus();
    return;
  }
  if(!keySet.has(e.code)||e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.code==="Enter"&&e.target.closest?.("button,a"))return;
  e.preventDefault();
  if(mode==="shelf"){
    if(directionByKey[e.code])navigate(directionByKey[e.code]);
    else if((e.code==="Enter"||e.code===K.cross)&&!e.repeat)start();
    else if((e.code==="Escape"||e.code===K.circle)&&!e.repeat)location.assign("./");
    return;
  }
  if(e.code==="Escape"||mode==="result"&&e.code===K.circle){if(!e.repeat)shelf();return;}
  if(e.code===K.square){if(!e.repeat)newRun();return;}
  if(mode==="result"){if((e.code===K.cross||e.code==="Enter")&&!e.repeat)newRun();return;}
  held.add(e.code);
  if(!e.repeat&&e.code===K.cross)edges.add("a");
  if(!e.repeat&&e.code===K.circle)edges.add("b");
});
window.addEventListener("keyup",e=>held.delete(e.code));
window.addEventListener("blur",()=>{clear();last=undefined;});
document.addEventListener("visibilitychange",()=>{clear();last=undefined;});
function touchValue(node,event){
  const side=node.dataset.stick,key=node.dataset.input;
  const r=node.getBoundingClientRect();
  if(side){
    const x=(event.clientX-(r.left+r.width/2))/(r.width*.40),y=(event.clientY-(r.top+r.height/2))/(r.height*.40);
    const n=Math.max(1,Math.hypot(x,y));
    axes[side]=[x/n,y/n];
    node.style.setProperty("--sx",x/n*r.width*.29+"px");node.style.setProperty("--sy",y/n*r.width*.29+"px");
  }else thumb[key]=key==="r2"||key==="l2"?.36+.64*saturate(1-(event.clientY-r.top)/r.height):1;
}
for(const node of document.querySelectorAll("[data-stick],[data-input]")){
  node.addEventListener("contextmenu",event=>event.preventDefault());
  node.addEventListener("pointerdown",event=>{
    if(mode!=="play"||[...pointers.values()].includes(node))return;
    event.preventDefault();
    pointers.set(event.pointerId,node);node.setPointerCapture(event.pointerId);
    node.setAttribute("data-held","");touchValue(node,event);
    if(node.dataset.input==="a"||node.dataset.input==="b")edges.add(node.dataset.input);
  });
  node.addEventListener("pointermove",event=>{if(pointers.get(event.pointerId)===node)touchValue(node,event);});
  for(const type of ["pointerup","pointercancel","lostpointercapture"])node.addEventListener(type,event=>{
    if(pointers.get(event.pointerId)!==node)return;
    pointers.delete(event.pointerId);node.removeAttribute("data-held");
    node.style.removeProperty("--sx");node.style.removeProperty("--sy");
    if(node.dataset.stick)axes[node.dataset.stick]=[0,0];else thumb[node.dataset.input]=0;
  });
}
function controller(){
  try{return [...(navigator.getGamepads?.()??[])].find(p=>p?.connected);}
  catch{return undefined;}
}
const lvl=(p,n)=>saturate(p?.buttons?.[n]?.value??Number(Boolean(p?.buttons?.[n]?.pressed)));
const axis=(p,n)=>{const a=p?.axes?.[n]??0;return Math.sign(a)*saturate((Math.abs(a)-.12)/.88);};
const digital=(pos,neg)=>Number(held.has(pos))-Number(held.has(neg));
const max=(...values)=>values.reduce((a,b)=>Math.abs(a)>=Math.abs(b)?a:b,0);
function input(p){
  return {
    x:max(axes.left[0],digital(K.right,K.left),lvl(p,15)-lvl(p,14),axis(p,0)),
    y:max(axes.left[1],digital(K.down,K.up),lvl(p,13)-lvl(p,12),axis(p,1)),
    rx:max(axes.right[0],digital(K.aimRight,K.aimLeft),axis(p,2)),
    ry:max(axes.right[1],digital(K.aimDown,K.aimUp),axis(p,3)),
    l1:Math.max(thumb.l1,Number(held.has(K.l1)),lvl(p,4)),
    r1:Math.max(thumb.r1,Number(held.has(K.r1)),lvl(p,5)),
    l2:Math.max(thumb.l2,Number(held.has(K.l2)),lvl(p,6)),
    r2:Math.max(thumb.r2,Number(held.has(K.r2)),lvl(p,7)),
    a:Boolean(thumb.a||held.has(K.cross)||lvl(p,0)>.55), b:Boolean(thumb.b||held.has(K.circle)||lvl(p,1)>.55),
    ap:edges.has("a"),bp:edges.has("b"),sfx,
  };
}
function draw(){
  if(!game)return;
  ctx.save();
  try{game.draw(ctx);}finally{ctx.restore();}
  const st=game.status();
  const text=(st.objective||"")+(st.stage>0?" · "+st.stage:"")+(st.score>0?" · "+Math.floor(st.score).toLocaleString("it-IT")+" pt":"");
  if($("cover-status").textContent!==text)$("cover-status").textContent=text;
}
function frame(now){
  requestAnimationFrame(frame);
  const dt=last===undefined?0:Math.min(.045,(now-last)/1000);
  last=now;
  if(document.hidden)return;
  const p=controller();
  if(pause.pad(p))return;
  const keys=[0,1,2,9].filter(n=>lvl(p,n)>.55);
  const hit=n=>keys.includes(n)&&!padEdges.includes(n);
  if(mode==="shelf"){
    const x=max(axis(p,0),lvl(p,15)-lvl(p,14)),y=max(axis(p,1),lvl(p,13)-lvl(p,12));
    const aim=Math.abs(x)>=Math.abs(y)?Math.abs(x)>.55?(x>0?"right":"left"):"":Math.abs(y)>.55?(y>0?"down":"up"):"";
    if(aim&&(aim!==navPrevious||now>nextRepeat)){
      navigate(aim);nextRepeat=now+(aim===navPrevious?155:310);
    }
    navPrevious=aim;
    if(hit(0)){unlock();start();}
    else if(hit(1)||hit(9))location.assign("./");
  }else if(mode==="result"){
    if(hit(0)||hit(2))newRun();else if(hit(1)||hit(9))shelf();
  }else{
    if(hit(9))shelf();
    else if(hit(2))newRun();
    else{
      if(hit(0))edges.add("a");
      if(hit(1))edges.add("b");
      accumulator+=dt;
      while(accumulator+1e-8>=maxStep&&mode==="play"){
        game.step(maxStep,input(p));
        edges.clear();accumulator-=maxStep;
        const result=game.status();
        if(result.phase==="won"||result.phase==="lost")end(result);
      }
      draw();
    }
  }
  padEdges=keys;
}
const pause=mountPlayPause({active:()=>mode==="play",title:()=>descriptor?.title,
  controls:()=>descriptor?.controls,keyboard:()=>$("cover-key-guide").textContent,
  onPause:clear,onResume:()=>screen.focus({preventScroll:true}),onRestart:newRun,onBack:shelf});
requestAnimationFrame(frame);
