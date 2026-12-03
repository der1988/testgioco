import { layout } from "./lot.js";
import { createParking } from "./physics.js";
import { drawParking } from "./render.js";
import { createParkingAudio } from "./audio.js";

const $ = selector => document.querySelector(selector);
const menu = $("#circuit-menu"), play = $("#circuit-play");
const canvas = $("#car-canvas"), ctx = canvas.getContext("2d");
const previewCanvas = $("#lot-preview"), preview = previewCanvas.getContext("2d");
const audio = createParkingAudio();
const parking = createParking(layout), cover = createParking(layout);
const camera = {x:layout.spawn.x,y:layout.spawn.y}, coverCamera = {x:293,y:234};
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const held = new Set(), padBefore = new Set();
const touch = {steer:0,throttle:0,brake:0,handbrake:0};
const controlCodes = new Set(["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","KeyA","KeyD","KeyW","KeyS","Space"]);
let driving = false, previous = 0, lastPreview = -Infinity;

const clamp = (x,lo,hi) => Math.min(hi,Math.max(lo,x));
function setCamera(dt, snap = false) {
  const {x,y,vx,vy} = parking.state.car;
  const halfW = canvas.width / 2, halfH = canvas.height / 2;
  const tx = clamp(x + clamp(vx*.26,-29,29),halfW,layout.width-halfW);
  const ty = clamp(y + clamp(vy*.26,-23,23),halfH,layout.height-halfH);
  const blend = snap ? 1 : 1 - Math.exp(-dt*5.7);
  camera.x += (tx-camera.x)*blend;
  camera.y += (ty-camera.y)*blend;
}
function clearControls() {
  held.clear();
  touch.steer = touch.throttle = touch.brake = touch.handbrake = 0;
  $("#touch-steer").style.setProperty("--steer-x","0px");
  document.querySelectorAll(".touch-drives [data-pressed]").forEach(b=>b.removeAttribute("data-pressed"));
}
function newCar() {
  parking.reset();
  clearControls();
  setCamera(0,true);
  drawParking(ctx,parking.state,layout,camera);
}
function start() {
  if(driving) return;
  driving = true;
  menu.hidden = true;
  play.hidden = false;
  document.body.dataset.driving = "";
  newCar();
  canvas.focus({preventScroll:true});
}
function finish() {
  if(!driving) return;
  driving = false;
  menu.hidden = false;
  play.hidden = true;
  delete document.body.dataset.driving;
  clearControls();
  audio.silence();
  $("#drive-start").focus({preventScroll:true});
}
function backToMap() { location.assign(new URL("./",document.baseURI)); }

function getPad() {
  try { return [...(navigator.getGamepads?.()??[])].find(p=>p?.connected); }
  catch { return undefined; }
}
const padLevel = (pad,n) => clamp(pad?.buttons?.[n]?.value ?? Number(Boolean(pad?.buttons?.[n]?.pressed)),0,1);
function input(pad) {
  const key = (...codes)=>Number(codes.some(code=>held.has(code)));
  let stick = pad?.axes?.[0] ?? 0;
  stick = Math.sign(stick)*Math.max(0,Math.abs(stick)-.12)/.88;
  const keys = key("ArrowRight","KeyD")-key("ArrowLeft","KeyA");
  const arrows = padLevel(pad,15)-padLevel(pad,14);
  const steer = [stick,keys,arrows,touch.steer].reduce((a,b)=>Math.abs(a)>=Math.abs(b)?a:b,0);
  return {
    steer:clamp(steer,-1,1),
    throttle:Math.max(padLevel(pad,7),key("ArrowUp","KeyW"),touch.throttle),
    brake:Math.max(padLevel(pad,6),key("ArrowDown","KeyS"),touch.brake),
    handbrake:Math.max(padLevel(pad,5),key("Space"),touch.handbrake),
  };
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = clamp((now-previous)/1000,0,.044);
  previous = now;
  const p = getPad();
  const keys = [0,1,2,9].filter(n=>padLevel(p,n)>.6);
  const pressed = n=>keys.includes(n)&&!padBefore.has(n);
  if(!document.hidden){
    if(driving){
      if(pressed(1)||pressed(9))finish();
      else if(pressed(2))newCar();
      if(driving){
        parking.step(dt,input(p));
        setCamera(dt);
        drawParking(ctx,parking.state,layout,camera);
        if(document.hasFocus())audio.update(parking.state,dt);
      }
    } else {
      if(pressed(1))backToMap();
      else if(pressed(0))start();
      if(!driving && now-lastPreview>100){
        lastPreview = now;
        cover.state.time = reducedMotion.matches?0:now/1000;
        drawParking(preview,cover.state,layout,coverCamera);
      }
    }
  }
  padBefore.clear();
  for(const n of keys)padBefore.add(n);
}

$("#drive-start").addEventListener("click",start);
$("#drive-back").addEventListener("click",finish);
$("#repair").addEventListener("click",newCar);
const unlockSound = e=>{if(e.isTrusted)audio.unlock();};
window.addEventListener("pointerdown",unlockSound,{passive:true,capture:true});
window.addEventListener("pointerup",unlockSound,{passive:true,capture:true});
window.addEventListener("keydown",event=>{
  if(event.isTrusted)audio.unlock();
  const {code}=event;
  const onButton=event.target instanceof HTMLElement&&Boolean(event.target.closest("button,a"));
  if(!driving){
    if(code==="Escape"){event.preventDefault();backToMap();}
    else if(!onButton && (code==="Enter"||code==="Space")&&!event.repeat){event.preventDefault();start();}
    return;
  }
  if(code==="Escape"){event.preventDefault();if(!event.repeat)finish();return;}
  if(code==="KeyR"){event.preventDefault();if(!event.repeat)newCar();return;}
  if(controlCodes.has(code)){
    if(code==="Space"&&onButton)return;
    event.preventDefault();
    held.add(code);
  }
});
window.addEventListener("keyup",event=>held.delete(event.code));
window.addEventListener("blur",()=>{clearControls();audio.silence();});
document.addEventListener("visibilitychange",()=>{
  if(document.hidden){clearControls();audio.silence();}
});
window.addEventListener("pagehide",e=>{if(e.persisted)audio.silence();else audio.dispose();});

function touchControl(id,key,point) {
  const el=$(id);
  let pointer=null;
  function set(e){
    touch[key]=point(el.getBoundingClientRect(),e);
    el.setAttribute("data-pressed","");
    if(key==="steer")el.style.setProperty("--steer-x",Math.round(touch.steer*29)+"px");
  }
  el.addEventListener("pointerdown",e=>{
    if(!driving||pointer!==null)return;
    e.preventDefault();
    pointer=e.pointerId;
    el.setPointerCapture(pointer);
    set(e);
  });
  el.addEventListener("pointermove",e=>{if(e.pointerId===pointer && driving)set(e);});
  for(const type of ["pointerup","pointercancel","lostpointercapture"]){
    el.addEventListener(type,e=>{
      if(e.pointerId!==pointer)return;
      pointer=null;touch[key]=0;
      el.removeAttribute("data-pressed");
      if(key==="steer")el.style.setProperty("--steer-x","0px");
    });
  }
}
touchControl("#touch-steer","steer",(r,e)=>clamp((e.clientX-r.left-r.width/2)/Math.max(1,r.width*.37),-1,1));
const pedal=(r,e)=>clamp(1.13-(e.clientY-r.top)/Math.max(1,r.height)*.67,.43,1);
touchControl("#touch-throttle","throttle",pedal);
touchControl("#touch-brake","brake",pedal);
touchControl("#touch-handbrake","handbrake",()=>1);

cover.state.car.x=288;
cover.state.car.y=237;
cover.state.car.angle=-1.24;
drawParking(preview,cover.state,layout,coverCamera);
requestAnimationFrame(frame);
