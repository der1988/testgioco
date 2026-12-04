import { layout } from "./lot.js";
import { createParking } from "./physics.js";
import { drawParking } from "./render.js";
import { createParkingAudio } from "./audio.js";
import { createOccupancy } from "./occupancy.js";
import { createShoppers } from "./shoppers.js";
import { rallyLayout, createRally } from "./rally.js";
import { createVehicle, vehicleModes } from "./vehicles.js";
import { drawVehicle } from "./vehicle-art.js";
import { createVehicleAudio } from "./vehicle-audio.js";
import { createSectionMenuMusic } from "../section-menu-music.js";

const $ = selector => document.querySelector(selector);
const menu = $("#circuit-menu"), play = $("#circuit-play");
const canvas = $("#car-canvas"), ctx = canvas.getContext("2d");
const previewCanvas = $("#lot-preview"), preview = previewCanvas.getContext("2d");
const rallyPreview = $("#rally-preview").getContext("2d");
const vehicles=vehicleModes.map(createVehicle);
const vehicleSound=createVehicleAudio();
const entries = [$("#drive-start"),$("#rally-start"),...vehicleModes.map(mode=>$("#"+mode.key+"-start"))];
let vehicle;
const audio = createParkingAudio();
const menuMusic = createSectionMenuMusic();
menuMusic.sync(true);
const rally = createRally(), rallyCover = createRally();
const parking = createParking(layout), cover = createParking(layout);
const occupancy = createOccupancy(parking,layout);
const shoppers = createShoppers(layout), coverShoppers = createShoppers(layout);
const camera = {x:layout.spawn.x,y:layout.spawn.y}, coverCamera = {x:293,y:234};
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const held = new Set(), padBefore = new Set();
const touch = {steer:0,walkY:0,throttle:0,brake:0,handbrake:0};
const controlCodes = new Set(["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","KeyA","KeyD","KeyW","KeyS","Space"]);
let driving = false, racing = false, selection = 0, navBefore = 0;
let previous = 0, lastPreview = -Infinity;
function selectEntry(index,focus=false) {
  selection=(index+entries.length)%entries.length;
  entries.forEach((entry,i)=>entry.toggleAttribute("data-selected",i===selection));
  if(focus)entries[selection].focus();
}
let footStatus = "", message = "", messageUntil = 0;
const carLabels={compact:"Utilitaria",sedan:"Berlina",sport:"Sportiva",suv:"SUV",van:"Furgone"};

function viewState(game,walk,crowd) {
  return {...game.state,...walk?.state,people:crowd.state.people,props:crowd.state.props};
}
function refreshMode() {
  $("#vehicle-controls").hidden=!vehicle;
  if(vehicle){
    $("#car-controls").hidden=$("#rally-controls").hidden=$("#foot-controls").hidden=true;
    document.body.removeAttribute("data-on-foot");
    const {state:s,mode}=vehicle;
    const speed=Math.hypot(s.vx,s.vy);
    const line=mode.key==="elicottero"?`${s.surface || "in piazzola"} · Quota ${Math.round(s.z*.42)} m`:
      mode.key==="moto"?`${Math.round(speed*.83)} km/h · ${s.surface || "asfalto"}`:
      `${Math.round(speed*.31)} kn · ${s.surface || "in acqua"}`;
    const target=$("#parking-status");
    if(target.textContent!==line)target.textContent=line;
    return;
  }
  const walking=!racing && Boolean(occupancy.state.player);
  if(walking!==footStatus || $("#car-controls").hidden!==(racing||walking)) {
    footStatus=walking;
    document.body.toggleAttribute("data-on-foot",walking);
    $("#car-controls").hidden=racing||walking;
    $("#foot-controls").hidden=!walking;
    $("#touch-steer").setAttribute("aria-label",walking?"Trascina per camminare":"Sterza verso sinistra o destra");
    $("#touch-toggle").setAttribute("aria-label",walking?"Sali sull’auto vicina":"Scendi dall’auto");
  }
  $("#rally-controls").hidden=!racing;
  const target=$("#parking-status");
  if(racing){
    const progress=rally.state;
    const line=progress.countdown>0?`Partenza tra ${Math.ceil(progress.countdown)}`:
      progress.finished?`Arrivo · ${progress.rank}° / 4`:
      `Giro ${progress.lap}/3 · ${progress.rank}° / 4`;
    if(target.textContent!==line)target.textContent=line;
    return;
  }
  const car=parking.state.car;
  const near=walking?parking.state.vehicles?.find(v=>v.id===occupancy.state.nearVehicle):null;
  const label=v=>v?.label??carLabels[v?.type]??"Auto";
  const line=performance.now()<messageUntil?message:
    walking?(near?"△ Sali: "+label(near):"A piedi") : label(car);
  if(target.textContent!==line)target.textContent=line;
}
function toggleVehicle() {
  if(!driving||racing||vehicle)return;
  const transition=occupancy.interact();
  if(transition==="exit"||transition==="enter") {
    messageUntil=0;
    clearControls();
    if(transition==="exit")audio.silence();
    canvas.focus({preventScroll:true});
  } else {
    message=transition==="moving"?"Fermati per scendere":
      transition==="blocked"?"Non c’è spazio per scendere":"Avvicinati a una portiera";
    messageUntil=performance.now()+1650;
  }
  refreshMode();
}

const clamp = (x,lo,hi) => Math.min(hi,Math.max(lo,x));
function setCamera(dt, snap = false) {
  const track=vehicle?.mode??(racing?rallyLayout:layout);
  const subject=vehicle?.state??(racing?rally.state.car:(occupancy.state.player??parking.state.car));
  const {vx,vy}=subject;
  const x=subject.x-(vehicle?.mode.key==="elicottero"?subject.z*.12:0);
  const y=subject.y-(vehicle?.mode.key==="elicottero"?subject.z*.40:0);
  const halfW = canvas.width / 2, halfH = canvas.height / 2;
  const tx = clamp(x + clamp(vx*.26,-29,29),halfW,track.width-halfW);
  const ty = clamp(y + clamp(vy*.26,-23,23),halfH,track.height-halfH);
  const blend = snap ? 1 : 1 - Math.exp(-dt*5.7);
  camera.x += (tx-camera.x)*blend;
  camera.y += (ty-camera.y)*blend;
}
function clearControls() {
  held.clear();
  touch.steer = touch.walkY = touch.throttle = touch.brake = touch.handbrake = 0;
  $("#touch-steer").style.setProperty("--steer-x","0px");
  $("#touch-steer").style.setProperty("--steer-y","0px");
  document.querySelectorAll(".touch-drives [data-pressed]").forEach(b=>b.removeAttribute("data-pressed"));
}
function newCar() {
  if(vehicle)vehicle.reset();
  else if(racing)rally.reset();
  else {
    parking.reset();
    occupancy.reset();
    shoppers.reset();
  }
  clearControls();
  messageUntil=0;
  refreshMode();
  setCamera(0,true);
  drawScene();
}
function drawScene(){
  if(vehicle)drawVehicle(ctx,vehicle,camera);
  else if(racing)drawParking(ctx,rally.state,rallyLayout,camera);
  else drawParking(ctx,viewState(parking,occupancy,shoppers),layout,camera);
}
function start(mode=selection) {
  if(driving) return;
  menuMusic.sync(false);
  driving = true;
  racing = mode===1;
  vehicle=vehicles[mode-2];
  const type=vehicle?.mode.key;
  if(type)document.body.dataset.vehicle=type;
  else delete document.body.dataset.vehicle;
  $("#vehicle-controls").textContent=vehicle?.mode.controls??"";
  canvas.setAttribute("aria-label",vehicle?vehicle.mode.title+" visto dall’alto":racing?"Gara sterrata vista dall’alto":"Auto e parcheggio visti dall’alto");
  play.setAttribute("aria-label",vehicle?vehicle.mode.title:racing?"Rally sterrato giocabile":"Parcheggio giocabile");
  $("#touch-steer").setAttribute("aria-label",type==="elicottero"?"Imbardata e ciclico":"Sterza verso sinistra o destra");
  for(const [j,id] of ["#touch-brake","#touch-throttle","#touch-handbrake"].entries()){
    const b=$(id),label=vehicle?.mode.pedals[j]??["FRENO","GAS","MANO"][j];
    b.textContent=label;
    b.setAttribute("aria-label",label);
    b.hidden=Boolean(vehicle&&!vehicle.mode.pedals[j]);
  }
  selectEntry(mode);
  document.body.toggleAttribute("data-rally",racing);
  $("#touch-toggle").hidden=racing||Boolean(vehicle);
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
  delete document.body.dataset.onFoot;
  delete document.body.dataset.rally;
  delete document.body.dataset.vehicle;
  clearControls();
  audio.silence();
  vehicleSound.silence();
  vehicle=undefined;
  menuMusic.sync(true);
  selectEntry(selection);
  entries[selection].focus({preventScroll:true});
}
function backToMap() { location.assign(new URL("./",document.baseURI)); }

function getPad() {
  try { return [...(navigator.getGamepads?.()??[])].find(p=>p?.connected); }
  catch { return undefined; }
}
const padLevel = (pad,n) => clamp(pad?.buttons?.[n]?.value ?? Number(Boolean(pad?.buttons?.[n]?.pressed)),0,1);
function input(pad,airspeed=false) {
  const key = (...codes)=>Number(codes.some(code=>held.has(code)));
  let stick = pad?.axes?.[0] ?? 0;
  stick = Math.sign(stick)*Math.max(0,Math.abs(stick)-.12)/.88;
  const keys = key("ArrowRight","KeyD")-key("ArrowLeft","KeyA");
  const arrows = padLevel(pad,15)-padLevel(pad,14);
  const steer = [stick,keys,arrows,touch.steer].reduce((a,b)=>Math.abs(a)>=Math.abs(b)?a:b,0);
  return {
    steer:clamp(steer,-1,1),
    throttle:Math.max(padLevel(pad,7),airspeed?key("ArrowUp"):key("ArrowUp","KeyW"),touch.throttle),
    brake:Math.max(padLevel(pad,6),airspeed?key("ArrowDown"):key("ArrowDown","KeyS"),touch.brake),
    pitch:airspeed?(key("KeyW")-key("KeyS"))||-touch.walkY||-(pad?.axes?.[1]??0)*Number(Math.abs(pad?.axes?.[1]??0)>.12):0,
    handbrake:Math.max(padLevel(pad,5),key("Space"),touch.handbrake),
  };
}
function walkingInput(pad) {
  const key=(...codes)=>Number(codes.some(code=>held.has(code)));
  const digital={
    x:key("ArrowRight","KeyD")-key("ArrowLeft","KeyA")+padLevel(pad,15)-padLevel(pad,14),
    y:key("ArrowDown","KeyS")-key("ArrowUp","KeyW")+padLevel(pad,13)-padLevel(pad,12),
  };
  const x=pad?.axes?.[0]??0,y=pad?.axes?.[1]??0, m=Math.hypot(x,y);
  const scaled=m>.12?clamp((m-.12)/.88,0,1)/m:0;
  const vectors=[digital,{x:x*scaled,y:y*scaled},{x:touch.steer,y:touch.walkY}];
  return vectors.reduce((a,b)=>Math.hypot(a.x,a.y)>=Math.hypot(b.x,b.y)?a:b);
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = clamp((now-previous)/1000,0,.044);
  previous = now;
  const p = getPad();
  const keys = [0,1,2,3,9].filter(n=>padLevel(p,n)>.6);
  const pressed = n=>keys.includes(n)&&!padBefore.has(n);
  if(!document.hidden){
    if(driving){
      if(pressed(1)||pressed(9))finish();
      else if(pressed(2))newCar();
      else if(pressed(3))toggleVehicle();
      if(driving){
        if(vehicle){
          vehicle.step(dt,input(p,vehicle.mode.key==="elicottero"));
          refreshMode();
          setCamera(dt);
          drawScene();
          if(document.hasFocus())vehicleSound.update(vehicle);
        } else if(racing){
          rally.step(dt,input(p));
          refreshMode();
          setCamera(dt);
          drawScene();
          if(document.hasFocus())audio.update(rally.state,dt);
        } else {
          const walking=Boolean(occupancy.state.player);
          parking.step(dt,walking?{}:input(p));
          if(walking){
            const {x,y}=walkingInput(p);
            occupancy.step(dt,x,y);
          }
          shoppers.step(dt,walking?null:parking.state.car,parking.solids);
          refreshMode();
          setCamera(dt);
          drawParking(ctx,viewState(parking,occupancy,shoppers),layout,camera);
          if(!walking&&document.hasFocus()){
            const noise=shoppers.state.events;
            audio.update(noise.length?{...parking.state,events:[...parking.state.events,...noise]}:parking.state,dt);
          }
        }
      }
    } else {
      const axes=[p?.axes?.[0]??0,p?.axes?.[1]??0,padLevel(p,15)-padLevel(p,14),padLevel(p,13)-padLevel(p,12)];
      const axis=axes.reduce((a,b)=>Math.abs(a)>=Math.abs(b)?a:b,0);
      const nav=Math.abs(axis)>.55?Math.sign(axis):0;
      if(nav&&nav!==navBefore)selectEntry(selection+nav,true);
      navBefore=nav;
      if(pressed(1))backToMap();
      else if(pressed(0))start();
      if(!driving && now-lastPreview>100){
        lastPreview = now;
        cover.state.time = reducedMotion.matches?0:now/1000;
        if(!reducedMotion.matches)coverShoppers.step(.1,null,cover.solids);
        drawParking(preview,viewState(cover,null,coverShoppers),layout,coverCamera);
      }
    }
  }
  padBefore.clear();
  for(const n of keys)padBefore.add(n);
}

entries.forEach((entry,index)=>{
  entry.addEventListener("focus",()=>selectEntry(index));
  entry.addEventListener("click",()=>start(index));
});
const initialVehicle=vehicleModes.findIndex(({key})=>key===new URLSearchParams(location.search).get("mode"));
selectEntry(initialVehicle<0?0:initialVehicle+2);
$("#drive-back").addEventListener("click",finish);
$("#repair").addEventListener("click",newCar);
$("#touch-toggle").addEventListener("click",toggleVehicle);
const unlockSound = e=>{if(e.isTrusted){audio.unlock();vehicleSound.unlock();}};
window.addEventListener("pointerdown",unlockSound,{passive:true,capture:true});
window.addEventListener("pointerup",unlockSound,{passive:true,capture:true});
window.addEventListener("keydown",event=>{
  unlockSound(event);
  const {code}=event;
  const onButton=event.target instanceof HTMLElement&&Boolean(event.target.closest("button,a"));
  if(!driving){
    if(code==="Escape"){event.preventDefault();backToMap();}
    else if(["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(code)){
      event.preventDefault();
      if(!event.repeat)selectEntry(selection+(code==="ArrowRight"||code==="ArrowDown"?1:-1),true);
    }
    else if(!onButton && (code==="Enter"||code==="Space")&&!event.repeat){event.preventDefault();start();}
    return;
  }
  if(code==="Escape"){event.preventDefault();if(!event.repeat)finish();return;}
  if(code==="KeyR"){event.preventDefault();if(!event.repeat)newCar();return;}
  if(code==="KeyE"){event.preventDefault();if(!event.repeat)toggleVehicle();return;}
  if(controlCodes.has(code)){
    if(code==="Space"&&onButton)return;
    event.preventDefault();
    held.add(code);
  }
});
window.addEventListener("keyup",event=>held.delete(event.code));
window.addEventListener("blur",()=>{clearControls();audio.silence();vehicleSound.silence();});
document.addEventListener("visibilitychange",()=>{
  if(document.hidden){clearControls();audio.silence();vehicleSound.silence();}
});
window.addEventListener("pagehide",e=>{if(e.persisted){audio.silence();vehicleSound.silence();}else{audio.dispose();vehicleSound.dispose();}});

function touchControl(id,key,point) {
  const el=$(id);
  let pointer=null;
  function set(e){
    const r=el.getBoundingClientRect();
    touch[key]=point(r,e);
    el.setAttribute("data-pressed","");
    if(key==="steer"){
      const directional=vehicle?.mode.key==="elicottero"||(!vehicle&&!racing&&Boolean(occupancy.state.player));
      touch.walkY=directional?clamp((e.clientY-r.top-r.height/2)/Math.max(1,r.height*.37),-1,1):0;
      el.style.setProperty("--steer-x",Math.round(touch.steer*(directional?19:29))+"px");
      el.style.setProperty("--steer-y",Math.round(touch.walkY*19)+"px");
    }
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
      if(key==="steer"){
        touch.walkY=0;
        el.style.setProperty("--steer-x","0px");
        el.style.setProperty("--steer-y","0px");
      }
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
drawParking(preview,viewState(cover,null,coverShoppers),layout,coverCamera);
const startCar = rallyCover.state.car;
drawParking(rallyPreview,rallyCover.state,rallyLayout,{
  x:clamp(startCar.x,192,rallyLayout.width-192),
  y:clamp(startCar.y,108,rallyLayout.height-108),
});
requestAnimationFrame(frame);
for(const game of vehicles){
  const thumbnail=$("#"+game.mode.key+"-preview").getContext("2d");
  const cover=createVehicle(game.mode);
  for(let i=0;i<104;i++)cover.step(1/60,{steer:game.mode.key==="motoscafo"?.52:.22,throttle:.87,pitch:.42});
  drawVehicle(thumbnail,cover,cover.state);
}
