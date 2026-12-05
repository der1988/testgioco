import {createFootActions,inventory,wheelIndex} from "./foot-actions.js?v=radial1";
import {mountPlayPause} from "../play-pause.js?v=1";
import { keyboard as K, movement } from "../keyboard-layout.js";
import { layout } from "./lot.js";
import { createParking } from "./physics.js?v=arena1";
import { drawParking, drawRallyOverview } from "./render.js?v=radial1";
import { createParkingAudio } from "./audio.js?v=radial1";
import { createOccupancy } from "./occupancy.js";
import { createShoppers } from "./shoppers.js?v=radial1";
import { rallyLayout, createRally, rallyDifficulties, rallyLapRange } from "./rally.js?v=tecnica1";
import { createSectionMenuMusic } from "../section-menu-music.js";

const $ = selector => document.querySelector(selector);
const menu = $("#circuit-menu"), play = $("#circuit-play");
const canvas = $("#car-canvas"), ctx = canvas.getContext("2d");
const previewCanvas = $("#lot-preview"), preview = previewCanvas.getContext("2d");
const rallyPreview = $("#rally-preview").getContext("2d");
const entries = [$("#drive-start"),$("#rally-start")];
const audio = createParkingAudio();
const menuMusic = createSectionMenuMusic();
menuMusic.sync(true);
const rally = createRally(), rallyCover = createRally();
const setup = $("#rally-setup"), form = $("#rally-form");
const difficulty = $("#rally-difficulty"), laps = $("#rally-laps");
const difficultyNote = $("#rally-difficulty-note");
const setupRows = [difficulty, laps, $("#rally-launch"), $("#rally-cancel")];
rallyDifficulties.forEach(item=>difficulty.add(new Option(item.label,item.key)));
for(let n=rallyLapRange.min;n<=rallyLapRange.max;n++)laps.add(new Option(String(n),String(n)));
let setupNavX=0,setupNavY=0;
function describeDifficulty(){
  difficultyNote.textContent=rallyDifficulties[difficulty.selectedIndex]?.note??"";
}
difficulty.addEventListener("change",describeDifficulty);
function openRallySetup(){
  if(setup.open)return;
  difficulty.value=rally.state.settings.difficulty;
  laps.value=rally.state.settings.laps;
  describeDifficulty();
  setupNavX=setupNavY=0;
  setup.showModal();
  difficulty.focus({preventScroll:true});
}
function cancelRallySetup(){
  setup.close();
  entries[1].focus({preventScroll:true});
}
function setupMove(x,y){
  let row=setupRows.indexOf(document.activeElement);
  if(y){ row=(row+y+setupRows.length)%setupRows.length; setupRows[row].focus(); }
  else if(x && row>=0 && row<2){
    const select=setupRows[row];
    select.selectedIndex=clamp(select.selectedIndex+x,0,select.length-1);
    if(select===difficulty)describeDifficulty();
  } else if(x) setupRows[row===2?3:2].focus();
}
function setupConfirm(){
  if(document.activeElement===$("#rally-cancel"))cancelRallySetup();
  else form.requestSubmit();
}
form.addEventListener("submit",event=>{
  event.preventDefault();
  rally.reset({difficulty:difficulty.value,laps:Number(laps.value)});
  setup.close();
  start(1,true);
});
setup.addEventListener("cancel",event=>{event.preventDefault();cancelRallySetup();});
$("#rally-cancel").addEventListener("click",cancelRallySetup);
const parking = createParking(layout), cover = createParking(layout);
const occupancy = createOccupancy(parking,layout);
const shoppers = createShoppers(layout), coverShoppers = createShoppers(layout);
const foot=createFootActions(layout,shoppers);
const wheel=$("#gear-wheel"),gearRing=$("#gear-ring"),wheelCancel=$("#gear-cancel");
let wheelPick=0,wheelStick=null,fireArmed=false,triggerBefore=false,footTap=false,holdAim=null,holdFire=null;
const gearButtons=inventory.map((item,i)=>{
  const button=document.createElement("button");button.type="button";button.className="gear-item";button.dataset.pick=String(i);
  button.innerHTML='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="'+item.icon+'"/></svg>';
  button.append(document.createTextNode(item.name));
  button.addEventListener("click",()=>{wheelPick=i;closeWheel(true);});
  gearRing.append(button);return button;
});
const gearCenter=document.createElement("div");gearCenter.className="gear-center";gearCenter.textContent="RS";gearRing.append(gearCenter);
function pickWheel(i,focus=false){
  if(i===null||i<0||i>=gearButtons.length)return;
  wheelPick=i;
  gearButtons.forEach((b,j)=>b.setAttribute("aria-pressed",String(j===i)));
  if(focus)gearButtons[i].focus({preventScroll:true});
}
function openWheel(){
  if(!driving||racing||!occupancy.state.player)return;
  clearControls();audio.silence();wheelStick=null;wheel.hidden=false;
  pickWheel(foot.state.equipped,true);
}
function closeWheel(accept=false){
  if(wheel.hidden)return;
  if(accept)foot.select(wheelPick);
  const wasHeld=padLevel(getPad(),7)>.24||held.has(K.r2)||holdFire!==null;
  wheel.hidden=true;fireArmed=!wasHeld;triggerBefore=wasHeld;clearControls();
  canvas.focus({preventScroll:true});refreshMode();
}
function toggleWheel(){if(wheel.hidden)openWheel();else closeWheel(true);}
wheelCancel.addEventListener("click",()=>closeWheel(false));
$("#touch-wheel").addEventListener("click",toggleWheel);
const camera = {x:layout.spawn.x,y:layout.spawn.y}, coverCamera = {x:293,y:234};
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const held = new Set(), padBefore = new Set();
const touch = {steer:0,walkY:0,throttle:0,brake:0,handbrake:0,aimX:0,aimY:0};
const controlCodes = new Set([...movement,K.l2,K.r2,K.r1,K.aimLeft,K.aimRight,K.aimUp,K.aimDown]);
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
  return {...game.state,...walk?.state,people:crowd.state.people,props:crowd.state.props,stains:crowd.state.stains,foot:walk?foot.state:null};
}
function refreshMode() {
  const walking=!racing && Boolean(occupancy.state.player);
  if(walking!==footStatus || $("#car-controls").hidden!==(racing||walking)) {
    footStatus=walking;
    document.body.toggleAttribute("data-on-foot",walking);
    $("#car-controls").hidden=racing||walking;
    $("#foot-controls").hidden=!walking;
    for(const id of ["#touch-aim-foot","#touch-fire-foot","#touch-wheel"])$(id).hidden=!walking;
    $("#touch-steer").setAttribute("aria-label",walking?"Trascina per camminare":"Sterza verso sinistra o destra");
    $("#touch-toggle").setAttribute("aria-label",walking?"Sali sull’auto vicina":"Scendi dall’auto");
  }
  $("#rally-controls").hidden=!racing;
  const target=$("#parking-status");
  if(racing){
    const progress=rally.state;
    const line=progress.countdown>0?`Partenza tra ${Math.ceil(progress.countdown)}`:
      progress.finished?`Arrivo · ${progress.rank}° / 4`:
      `Giro ${progress.lap}/${progress.totalLaps} · ${progress.rank}° / 4 · Nitro ${progress.nitro}`;
    $("#touch-nitro").disabled=progress.countdown>0||progress.finished||progress.nitro===0||progress.boostTime>0;
    if(target.textContent!==line)target.textContent=line;
    return;
  }
  const car=parking.state.car;
  const near=walking?parking.state.vehicles?.find(v=>v.id===occupancy.state.nearVehicle):null;
  const label=v=>v?.label??carLabels[v?.type]??"Auto";
  const line=performance.now()<messageUntil?message:
    walking?inventory[foot.state.equipped].name+(near?" · △ "+label(near):"") : label(car);
  if(target.textContent!==line)target.textContent=line;
}
function toggleVehicle() {
  if(!driving||racing)return;
  const transition=occupancy.interact();
  if(transition==="exit"||transition==="enter") {
    messageUntil=0;
    const wasHeld=padLevel(getPad(),7)>.24||held.has(K.r2)||holdFire!==null;
    clearControls();
    closeWheel(false);fireArmed=!wasHeld;triggerBefore=wasHeld;
    if(transition==="exit"){audio.silence();foot.enterFoot(occupancy.state.player);}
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
  const track=layout;
  const subject=occupancy.state.player??parking.state.car;
  const {vx,vy}=subject;
  const {x,y}=subject;
  const halfW = canvas.width / 2, halfH = canvas.height / 2;
  const focus=occupancy.state.player?foot.state.look:0, angle=foot.state.angle??0;
  const tx = clamp(x + clamp(vx*.26,-29,29)+Math.cos(angle)*focus*21,halfW,track.width-halfW);
  const ty = clamp(y + clamp(vy*.26,-23,23)+Math.sin(angle)*focus*17,halfH,track.height-halfH);
  const blend = snap ? 1 : 1 - Math.exp(-dt*5.7);
  camera.x += (tx-camera.x)*blend;
  camera.y += (ty-camera.y)*blend;
}
function clearControls() {
  held.clear();footTap=false;holdAim=null;holdFire=null;
  touch.aimX=touch.aimY=0;
  $("#touch-aim-foot").style.removeProperty("--ax");$("#touch-aim-foot").style.removeProperty("--ay");
  touch.steer = touch.walkY = touch.throttle = touch.brake = touch.handbrake = 0;
  $("#touch-steer").style.setProperty("--steer-x","0px");
  $("#touch-steer").style.setProperty("--steer-y","0px");
  document.querySelectorAll(".touch-drives [data-pressed]").forEach(b=>b.removeAttribute("data-pressed"));
}
function newCar() {
  if(racing)rally.reset();
  else {
    parking.reset();
    occupancy.reset();
    shoppers.reset();foot.reset();closeWheel(false);fireArmed=false;
  }
  clearControls();
  messageUntil=0;
  refreshMode();
  if(!racing)setCamera(0,true);
  drawScene();
}
function drawScene(){
  if(racing)drawRallyOverview(ctx,rally.state,rallyLayout);
  else drawParking(ctx,viewState(parking,occupancy,shoppers),layout,camera);
}
function start(mode=selection, configured=false) {
  if(driving) return;
  if(mode===1&&!configured){openRallySetup();return;}
  menuMusic.sync(false);
  driving = true;
  racing = mode===1;
  canvas.width=racing?768:384;
  canvas.height=racing?432:216;
  ctx.imageSmoothingEnabled=false;
  canvas.setAttribute("aria-label",racing?"Pista sterrata intera, con quattro pickup in gara":"Auto e parcheggio visti dall’alto");
  play.setAttribute("aria-label",racing?"Rally sterrato giocabile":"Parcheggio giocabile");
  selectEntry(mode);
  document.body.toggleAttribute("data-rally",racing);
  $("#touch-toggle").hidden=racing;
  $("#touch-nitro").hidden=!racing;
  menu.hidden = true;
  play.hidden = false;
  document.body.dataset.driving = "";
  newCar();
  canvas.focus({preventScroll:true});
}
function finish() {
  if(!driving) return;
  driving = false;closeWheel(false);
  menu.hidden = false;
  play.hidden = true;
  delete document.body.dataset.driving;
  delete document.body.dataset.onFoot;
  delete document.body.dataset.rally;
  clearControls();
  audio.silence();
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
function input(pad) {
  const key = (...codes)=>Number(codes.some(code=>held.has(code)));
  let stick = pad?.axes?.[0] ?? 0;
  stick = Math.sign(stick)*Math.max(0,Math.abs(stick)-.12)/.88;
  const keys = key(K.right)-key(K.left);
  const arrows = padLevel(pad,15)-padLevel(pad,14);
  const steer = [stick,keys,arrows,touch.steer].reduce((a,b)=>Math.abs(a)>=Math.abs(b)?a:b,0);
  return {
    steer:clamp(steer,-1,1),
    throttle:Math.max(padLevel(pad,7),key(K.r2),touch.throttle),
    brake:Math.max(padLevel(pad,6),key(K.l2),touch.brake),
    handbrake:Math.max(padLevel(pad,5),key(K.r1),touch.handbrake),
  };
}
function walkingInput(pad) {
  const key=(...codes)=>Number(codes.some(code=>held.has(code)));
  const digital={
    x:key(K.right)-key(K.left),
    y:key(K.down)-key(K.up),
  };
  const x=pad?.axes?.[0]??0,y=pad?.axes?.[1]??0, m=Math.hypot(x,y);
  const scaled=m>.12?clamp((m-.12)/.88,0,1)/m:0;
  const vectors=[digital,{x:x*scaled,y:y*scaled},{x:touch.steer,y:touch.walkY}];
  return vectors.reduce((a,b)=>Math.hypot(a.x,a.y)>=Math.hypot(b.x,b.y)?a:b);
}
function aimingInput(pad){
  const level=(p,n)=>Number(held.has(p))-Number(held.has(n));
  const options=[{x:pad?.axes?.[2]??0,y:pad?.axes?.[3]??0},{x:level(K.aimRight,K.aimLeft),y:level(K.aimDown,K.aimUp)},{x:touch.aimX,y:touch.aimY}];
  return options.reduce((a,b)=>Math.hypot(a.x,a.y)>=Math.hypot(b.x,b.y)?a:b);
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = clamp((now-previous)/1000,0,.044);
  previous = now;
  const p = getPad();
  if(pause.pad(p))return;
  const keys = [0,1,2,3,9,13].filter(n=>padLevel(p,n)>.6);
  const pressed = n=>keys.includes(n)&&!padBefore.has(n);
  if(!document.hidden&&driving&&!racing&&occupancy.state.player){
    if(pressed(13)){
      toggleWheel();padBefore.clear();for(const n of keys)padBefore.add(n);return;
    }
    if(!wheel.hidden){
      const look=aimingInput(p);const choice=wheelIndex(look.x,look.y);
      if(choice!==null&&choice!==wheelStick)pickWheel(choice,true);
      wheelStick=choice;
      if(pressed(0))closeWheel(true);
      else if(pressed(1))closeWheel(false);
      padBefore.clear();for(const n of keys)padBefore.add(n);return;
    }
  }
  if(!document.hidden){
    if(driving){
      if(pressed(1)||pressed(9))finish();
      else if(pressed(2))newCar();
      else if(pressed(3))toggleVehicle();
      else if(pressed(0)&&racing)rally.boost();
      if(driving){
        if(racing){
          rally.step(dt,input(p));
          refreshMode();
          drawScene();
          if(document.hasFocus())audio.update(rally.state,dt);
        } else {
          const walking=Boolean(occupancy.state.player);
          parking.step(dt,walking?{}:input(p));
          if(walking){
            const {x,y}=walkingInput(p);
            occupancy.step(dt,x,y);
          }
          const solids=parking.solids;
          shoppers.step(dt,walking?null:parking.state.car,solids);
          const actor=occupancy.state.player, trigger=padLevel(p,7)>.24||held.has(K.r2)||holdFire!==null||footTap;
          if(!trigger)fireArmed=true;
          if(actor){
            const aim=aimingInput(p);
            foot.aim(actor,aim.x,aim.y,dt);
          }
          foot.step(dt,actor,trigger&&fireArmed&&(!triggerBefore||footTap),solids);
          triggerBefore=trigger;footTap=false;
          if(document.hasFocus())for(const cue of foot.state.events)audio.footCue(cue);
          refreshMode();
          setCamera(dt);
          drawParking(ctx,viewState(parking,occupancy,shoppers),layout,camera);
          if(!walking&&document.hasFocus()){
            const noise=shoppers.state.events;
            audio.update(noise.length?{...parking.state,events:[...parking.state.events,...noise]}:parking.state,dt);
          }
        }
      }
    } else if(setup.open){
      const x=(p?.axes?.[0]??0)+padLevel(p,15)-padLevel(p,14);
      const y=(p?.axes?.[1]??0)+padLevel(p,13)-padLevel(p,12);
      const nx=Math.abs(x)>.55?Math.sign(x):0,ny=Math.abs(y)>.55?Math.sign(y):0;
      if(ny && ny!==setupNavY)setupMove(0,ny);
      else if(nx && nx!==setupNavX)setupMove(nx,0);
      setupNavX=nx; setupNavY=ny;
      if(pressed(1))cancelRallySetup();
      else if(pressed(0))setupConfirm();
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
const requestedMode=new URLSearchParams(location.search).get("mode");
selectEntry(requestedMode==="rally"?1:0);
$("#drive-back").addEventListener("click",finish);
$("#repair").addEventListener("click",newCar);
$("#touch-toggle").addEventListener("click",toggleVehicle);
const unlockSound = e=>{if(e.isTrusted)audio.unlock();};
window.addEventListener("pointerdown",unlockSound,{passive:true,capture:true});
window.addEventListener("pointerup",unlockSound,{passive:true,capture:true});
window.addEventListener("keydown",event=>{
  unlockSound(event);
  const {code}=event;
  const onButton=event.target instanceof HTMLElement&&Boolean(event.target.closest("button,a"));
  if(setup.open){
    if(code==="Escape"||code===K.circle){event.preventDefault();if(!event.repeat)cancelRallySetup();}
    else if(code===K.cross){event.preventDefault();if(!event.repeat)setupConfirm();}
    else if(movement.includes(code)){
      event.preventDefault();
      setupMove(code===K.left?-1:code===K.right?1:0,code===K.up?-1:code===K.down?1:0);
    }
    else if(document.activeElement?.tagName==="SELECT"&&(code==="ArrowLeft"||code==="ArrowRight")){
      event.preventDefault();setupMove(code==="ArrowLeft"?-1:1,0);
    }
    else if(code==="ArrowUp"||code==="ArrowDown"){
      event.preventDefault();setupMove(0,code==="ArrowUp"?-1:1);
    }
    return;
  }
  if(!driving){
    if(code==="Escape"||code===K.circle){event.preventDefault();backToMap();}
    else if(movement.includes(code)){
      event.preventDefault();
      if(!event.repeat)selectEntry(selection+(code===K.right||code===K.down?1:-1),true);
    }
    else if((code===K.cross||(!onButton&&code==="Enter"))&&!event.repeat){event.preventDefault();start();}
    return;
  }
  if(!wheel.hidden){
    if(code==="Escape"||code===K.circle){event.preventDefault();if(!event.repeat)closeWheel(false);return;}
    const direction={ArrowUp:0,ArrowRight:1,ArrowDown:2,ArrowLeft:3}[code];
    if(direction!==undefined){event.preventDefault();pickWheel(direction,true);return;}
    if(code==="KeyI"||code===K.cross||code==="Enter"){
      event.preventDefault();if(!event.repeat)closeWheel(true);return;
    }
    if(code==="Tab"){event.preventDefault();pickWheel((wheelPick+(event.shiftKey?3:1))%4,true);}
    return;
  }
  if(code==="KeyI"&&occupancy.state.player&&!racing){event.preventDefault();if(!event.repeat)openWheel();return;}
  if(code==="Escape"||code===K.circle){event.preventDefault();if(!event.repeat)finish();return;}
  if(code===K.square){event.preventDefault();if(!event.repeat)newCar();return;}
  if(code===K.cross&&racing){event.preventDefault();if(!event.repeat)rally.boost();return;}
  if(code===K.triangle){event.preventDefault();if(!event.repeat)toggleVehicle();return;}
  if(controlCodes.has(code)){
    event.preventDefault();
    held.add(code);
  }
});
window.addEventListener("keyup",event=>held.delete(event.code));
window.addEventListener("blur",()=>{clearControls();audio.silence();});
document.addEventListener("visibilitychange",()=>{
  if(document.hidden){clearControls();audio.silence();}
});
window.addEventListener("pagehide",e=>{if(e.persisted){audio.silence();}else{audio.dispose();}});

function touchControl(id,key,point) {
  const el=$(id);
  let pointer=null;
  function set(e){
    const r=el.getBoundingClientRect();
    touch[key]=point(r,e);
    el.setAttribute("data-pressed","");
    if(key==="steer"){
      const directional=!racing&&Boolean(occupancy.state.player);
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
$("#touch-nitro").addEventListener("click",()=>{if(driving&&racing)rally.boost();});
const aimPad=$("#touch-aim-foot"),firePad=$("#touch-fire-foot");
function touchAim(e){
  const r=aimPad.getBoundingClientRect(),x=(e.clientX-r.left-r.width/2)/Math.max(1,r.width*.40),y=(e.clientY-r.top-r.height/2)/Math.max(1,r.height*.40);
  const d=Math.max(1,Math.hypot(x,y));
  touch.aimX=x/d;touch.aimY=y/d;
  aimPad.style.setProperty("--ax",Math.round(x/d*16)+"px");aimPad.style.setProperty("--ay",Math.round(y/d*16)+"px");
}
aimPad.addEventListener("pointerdown",e=>{
  if(!occupancy.state.player||holdAim!==null)return;e.preventDefault();
  holdAim=e.pointerId;aimPad.setPointerCapture(holdAim);touchAim(e);
});
aimPad.addEventListener("pointermove",e=>{if(holdAim===e.pointerId)touchAim(e);});
firePad.addEventListener("pointerdown",e=>{
  if(!occupancy.state.player||holdFire!==null)return;e.preventDefault();
  holdFire=e.pointerId;footTap=true;firePad.setPointerCapture(holdFire);
});
for(const event of ["pointerup","pointercancel","lostpointercapture"]){
  aimPad.addEventListener(event,e=>{if(holdAim!==e.pointerId)return;holdAim=null;touch.aimX=touch.aimY=0;aimPad.style.removeProperty("--ax");aimPad.style.removeProperty("--ay");});
  firePad.addEventListener(event,e=>{if(holdFire===e.pointerId)holdFire=null;});
}

cover.state.car.x=288;
cover.state.car.y=237;
cover.state.car.angle=-1.24;
drawParking(preview,viewState(cover,null,coverShoppers),layout,coverCamera);
drawRallyOverview(rallyPreview,rallyCover.state,rallyLayout);
const pause=mountPlayPause({active:()=>driving,title:()=>racing?"Rally sterrato":"Parcheggio",
  controls:()=>$(racing?"#rally-controls":occupancy.state.player?"#foot-controls":"#car-controls").textContent,
  keyboard:"I tasti corrispondenti sono indicati accanto a ogni comando.",
  onPause:()=>{closeWheel(false);clearControls();audio.silence();},onResume:()=>canvas.focus({preventScroll:true}),
  onRestart:()=>{newCar();canvas.focus({preventScroll:true});},onBack:finish});
requestAnimationFrame(frame);
