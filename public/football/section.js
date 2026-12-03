import { createSectionMenuMusic } from "../section-menu-music.js";

const menuMusic = createSectionMenuMusic();
menuMusic.sync(true);
const $ = selector => document.querySelector(selector);
const cards = [...document.querySelectorAll(".drill-card")];
const names = new Map(cards.map(card=>[Number(card.dataset.mode),card.querySelector("strong").textContent]));
const list = $("#drill-list"), play = $("#drill-play"), setup = $("#drill-setup");
const pausePanel=$("#pause-menu");
const home=$("#setup-home"), away=$("#setup-away"), difficulty=$("#setup-difficulty");
const pauseChoices=[$("#pause-resume"),$("#pause-exit")];
const timeline=$("#time-scrub"), timeSlider=$("#time-slider"), scrubDone=$("#scrub-done");
const canvas = $("#football-canvas");
const status = $("#engine-status"), outcome = $("#drill-outcome"), result = $("#drill-result");
const stick=$("#touch-move"), aimStick=$("#touch-aim"), pieceTouch=$("#touch-setpieces");
const attackBar=$("#attack-bar"), meterBar=$("#piece-meter"), meter=$("#piece-power");
const pieceNames={
  10:{meter:"POTENZA",guide:"Levetta sinistra per mirare. Tieni e rilascia □ / Z per dosare la potenza."},
  11:{meter:"EFFETTO",aim:true,rt:true,guide:"Tieni R2 / V, piega la levetta destra a sinistra o destra per curvare, poi rilascia R2 / V."},
  12:{meter:"COLPO DI LEVETTA",aim:true,guide:"Fai uno scatto verso l’alto con la levetta destra / I e torna al centro: più è secco, più scende."},
  13:{meter:"ALLINEAMENTO",lt:true,guide:"Tieni L2 / C per allinearti al varco in basso. Premi □ / Z senza rilasciare il grilletto."},
  14:{meter:"RINCORSA",guide:"Premi × / X per iniziare la rincorsa. Premi □ / Z quando arrivi sul pallone."},
};
const challengeHints={
  20:"Incontra il cross e concludi di prima con □ / Z.",
  21:"Difendi la porta per 18 secondi; × / X contrasta, ○ / V scivola o libera.",
  22:"Salta il marcatore con la levetta sinistra e porta palla in fondo alla corsia.",
  23:"Intercetta il passaggio e porta palla oltre metà campo; × / X se serve un contrasto.",
  24:"Segna il pareggio in 16 secondi. □ / Z tira, × / X passa, ○ / V lancia lungo.",
};
const attackStages=[[5,1],[4,1],[4,2],[3,1],[3,2],[2,2],[1,2]];
const isPiece=n=>Object.hasOwn(pieceNames,n);
const clamp = (n,low,high) => Math.min(high,Math.max(low,n));
let current = 0, mode = null, version = 0, engine, enginePromise;
let seed = 0, started = false, previousOutcome = 0, playingConfig=null;
let inSetup=false, settingIndex=0;
let paused=false, pauseIndex=0, frameTime=0, scrub=null, padScrubReady=false;
const timeKeys=new Set();
let preferences={home:5,away:5,difficulty:1};
let triggerReady = false, crossReady = false, previousPad = {cross:false,circle:false,options:false}, nextDirection = 0;
const held = new Set(), touchButtons = new Map(), touchLatches = new Set();
const touch = {id:null,x:0,y:0};
const touchAim={id:null,x:0,y:0}, triggerTouches=new Map(), triggerLatches=new Set();
let aimLatch=null;
const keyBits = {KeyZ:1,KeyX:2,KeyC:4,KeyV:8,KeyQ:16,KeyE:32};
const playKeys = new Set([...Object.keys(keyBits),"ArrowLeft","ArrowRight","ArrowUp","ArrowDown",
  "KeyA","KeyD","KeyW","KeyS","KeyI","KeyJ","KeyK","KeyO","Escape","KeyR","Enter","Space","KeyT"]);
const menuKeys = new Set(["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","KeyA","KeyD","KeyW","KeyS",
  "Escape","Enter","Space","KeyX","KeyZ"]);

function menuSelect(n,focus=false) {
  current=(n+cards.length)%cards.length;
  for (const [j,card] of cards.entries()){
    const active=j===current;
    card.tabIndex=active?0:-1; card.classList.toggle("is-current",active);
  }
  if(focus){
    cards[current].focus({preventScroll:true});
    cards[current].scrollIntoView({block:"nearest",inline:"nearest"});
  }
}
function mapExit() {
  if(window.parent!==window){
    menuMusic.sync(false);
    window.parent.postMessage("moonybaboon:arcade",location.origin);
    return;
  }
  location.assign(new URL("./",document.baseURI).href);
}
function displayStatus(label) {
  status.textContent=label??"";
  status.hidden=!label;
}
function clearInputs() {
  held.clear();touchButtons.clear();touchLatches.clear();triggerTouches.clear();triggerLatches.clear();aimLatch=null;
  for(const [element,v] of [[stick,touch],[aimStick,touchAim]]){
    v.id=null;v.x=v.y=0;
    element.style.setProperty("--mx","0%");element.style.setProperty("--my","0%");
  }
  document.querySelectorAll("#touch-controls .held").forEach(button=>button.classList.remove("held"));
}
function halt() {
  started=false;endScrub(false);padScrubReady=false;timeKeys.clear();
  engine?._football_lab_input(0,0,0);
  engine?._football_lab_setpieces_input?.(0,0,0,0);
  clearInputs();
}
function menu() {
  if(mode===null)return;
  version++;
  halt();
  mode=null; playingConfig=null; delete document.body.dataset.playing;
  closePause();
  list.hidden=false; play.hidden=true;
  menuMusic.sync(true);
  previousOutcome=0;
  // Triggers held in active play never become a navigation shortcut until released.
  triggerReady=false;
  menuSelect(current,true);
}
function showOutcome(code) {
  previousOutcome=code;
  outcome.hidden=!code;
  result.textContent=code===1?(mode===5?"ATTACK COMPLETATO":"PROVA COMPLETATA"):
    code===2?"AZIONE CHIUSA":"";
}
function startDrill() {
  if(mode===null||!engine)return;
  halt();closePause();
  if(playingConfig){
    if(typeof engine._football_lab_configure!=="function"){
      displayStatus("Configurazione non disponibile. Torna alla lista per riprovare.");return;
    }
    const {home,away,difficulty}=playingConfig;
    engine._football_lab_configure(home,away,difficulty);
  }
  if(engine._football_lab_start(mode,seed)===0){
    displayStatus("Impossibile iniziare l’esercizio. Torna alla lista per riprovare.");
    return;
  }
  showOutcome(0);
  crossReady=false;
  started=true;refreshModeBar();
  displayStatus(null);
  canvas.focus({preventScroll:true});
}
function loadEngine() {
  if(enginePromise)return enginePromise;
  enginePromise=new Promise((resolve,reject)=>{
    const dir=new URL("football/",document.baseURI);
    let settled=false;
    const finish=(error,module)=>{
      if(settled)return;
      settled=true;
      clearTimeout(timeout);
      error?reject(error):resolve(module);
    };
    const timeout=setTimeout(()=>finish(new Error("Tempo di caricamento superato")),30000);
    window.Module={
      canvas,
      locateFile:name=>new URL(name,dir).href,
      onRuntimeInitialized(){
        const module=window.Module;
        if(!["_football_lab_start","_football_lab_input","_football_lab_frame","_football_lab_outcome"]
          .every(key=>typeof module[key]==="function")){
          finish(new Error("Interfaccia di gioco non disponibile"));return;
        }
        finish(null,module);
      },
      onAbort(reason){
        const error=new Error(typeof reason==="string"?reason:"Il motore si è fermato");
        if(settled&&mode!==null){
          started=false;displayStatus("Campo interrotto. Ricarica la pagina per riprovare.");
        } else finish(error);
      },
    };
    const script=document.createElement("script"); script.async=true;
    script.src=new URL("football-engine.js",dir).href;
    script.addEventListener("error",()=>finish(new Error("Impossibile caricare il motore")));
    document.head.append(script);
  });
  return enginePromise;
}
async function launch(n,config=null) {
  if(mode!==null||!names.has(n))return;
  menuMusic.sync(false);
  menuSelect(cards.findIndex(card=>Number(card.dataset.mode)===n));
  mode=n; playingConfig=config; const thisVersion=++version;
  seed=(Date.now()^Math.imul(n+1,2654435761))>>>0;
  list.hidden=true;setup.hidden=true;inSetup=false;play.hidden=false;
  document.body.dataset.playing="";
  $("#drill-name").textContent=names.get(n);showOutcome(0);
  $("#pause-open").hidden=n!==3;$("#drill-return").hidden=n===3;
  $("#touch-scrub").hidden=n!==3;
  $("#option-label").textContent=n===3?"Pausa":"Esercizi";
  configureModeUI(n);
  displayStatus("Apertura del campo…");
  $(n===3?"#pause-open":"#drill-return").focus({preventScroll:true});
  try {
    engine=await loadEngine();
    if(mode===n&&version===thisVersion)startDrill();
  } catch (error) {
    if(mode===n&&version===thisVersion){
      displayStatus("Campo non disponibile. Ricarica la pagina per riprovare.");
      console.warn("Football engine:",error);
    }
  }
}

function button(pad,i){const b=pad?.buttons?.[i];return Boolean(b&&(b.pressed||b.value>.6));}
function gamepad() {
  try{return [...(navigator.getGamepads?.()??[])].find(p=>p?.connected);}
  catch{return undefined;}
}
function axis(v){return Math.abs(v??0)>.17?clamp(v,-1,1):0;}
function strongest(...vectors){
  return vectors.reduce((best,candidate)=>Math.hypot(candidate.x,candidate.y)>Math.hypot(best.x,best.y)?candidate:best,
    {x:0,y:0});
}
function physical(pad){
  const digital={x:+button(pad,15)-+button(pad,14),y:+button(pad,13)-+button(pad,12)};
  return strongest(digital,{x:axis(pad?.axes?.[0]),y:axis(pad?.axes?.[1])});
}
function keyboard() {
  return {
    x:+(held.has("ArrowRight")||held.has("KeyD"))-+(held.has("ArrowLeft")||held.has("KeyA")),
    y:+(held.has("ArrowDown")||held.has("KeyS"))-+(held.has("ArrowUp")||held.has("KeyW")),
  };
}
function feed(pad){
  const v=strongest(physical(pad),keyboard(),touch);
  const magnitude=Math.max(1,Math.hypot(v.x,v.y));
  let bits=0;
  for (const key of held)if(!isPiece(mode)||!(key==="KeyC"||key==="KeyV"))bits|=keyBits[key]??0;
  for (const bit of touchButtons.values())bits|=bit;
  for (const bit of touchLatches)bits|=bit;
  touchLatches.clear();
  for(const [buttonIndex,bit] of [[2,1],[0,2],[3,4],[1,8],[4,16],[5,32]])if(button(pad,buttonIndex)&&(buttonIndex!==0||crossReady))bits|=bit;
  engine._football_lab_input(previousOutcome?0:v.x/magnitude,previousOutcome?0:v.y/magnitude,previousOutcome?0:bits);
}
function triggerValue(pad,index,key){
  const button=pad?.buttons?.[index];
  return Math.max(clamp(button?.value??Number(Boolean(button?.pressed)),0,1),
    Number(held.has(key)||[...triggerTouches.values()].includes(index)||triggerLatches.has(index)));
}
function feedPieces(pad){
  const keys={x:Number(held.has("KeyO"))-Number(held.has("KeyJ")),
    y:Number(held.has("KeyK"))-Number(held.has("KeyI"))};
  const aim=strongest({x:axis(pad?.axes?.[2]),y:axis(pad?.axes?.[3])},keys,
    touchAim.id===null?aimLatch??{x:0,y:0}:touchAim);
  const optional=engine._football_lab_setpieces_input;
  if(typeof optional==="function"){
    const m=Math.max(1,Math.hypot(aim.x,aim.y));
    optional(aim.x/m,aim.y/m,triggerValue(pad,6,"KeyC"),triggerValue(pad,7,"KeyV"));
  }
  aimLatch=null;triggerLatches.clear();
}
function configureModeUI(n){
  const spec=pieceNames[n], guide=$("#mode-guide"), normal=$("#standard-guide");
  if(spec)document.body.dataset.pieces=String(n);else delete document.body.dataset.pieces;
  meterBar.hidden=!spec;pieceTouch.hidden=!spec;aimStick.hidden=!spec?.aim;
  pieceTouch.querySelector('[data-trigger="6"]').hidden=!spec?.lt;
  pieceTouch.querySelector('[data-trigger="7"]').hidden=!spec?.rt;
  attackBar.hidden=n!==5;
  guide.hidden=!(spec||Object.hasOwn(challengeHints,n));normal.hidden=Boolean(spec);
  guide.textContent=spec?.guide??challengeHints[n]??"";
  if(n===14)document.querySelector('.touch-actions [data-bit="2"]').textContent="RINCORSA";
  else document.querySelector('.touch-actions [data-bit="2"]').innerHTML="PASSA<span> / CONTRASTA</span>";
  if(spec){
    $("#piece-meter-label").textContent=spec.meter;meter.value=0;
    if(spec.aim)guide.textContent+=" Tastiera: I J K O = levetta destra.";
  }
}
function refreshModeBar(){
  if(mode===5){
    const i=clamp(engine?._football_lab_attack_stage?.()??0,0,6);
    const seconds=clamp(Math.ceil(engine?._football_lab_attack_seconds?.()??30),0,30);
    const attempt=Math.max(1,engine?._football_lab_attack_attempt?.()??1);
    const write=(id,value)=>{const node=$(id);if(node.textContent!==value)node.textContent=value;};
    write("#attack-stage",i+1+"/7");
    write("#attack-cover",attackStages[i].join(" contro "));
    write("#attack-clock",seconds+" s");
    write("#attack-attempt",String(attempt));
    attackBar.toggleAttribute("data-urgent",seconds<=5);
    const feedback=engine?._football_lab_attack_feedback?.()??0;
    const label=$("#attack-feedback");
    label.hidden=!feedback;
    write("#attack-feedback",feedback===1?"RETE":feedback===2?"RIPROVA":"");
  }else if(isPiece(mode)){
    meter.value=clamp(engine?._football_lab_setpieces_meter?.()??0,0,1);
  }
}
function frame(now) {
  requestAnimationFrame(frame);
  const elapsed=clamp((now-frameTime)/1000,0,.05);
  frameTime=now;
  const pad=gamepad(), moving=physical(pad);
  const currentPad={cross:button(pad,0),circle:button(pad,1),options:button(pad,9),
    previous:button(pad,4),next:button(pad,5)};
  const l2=button(pad,6),trigger=l2||button(pad,7);
  const edges=Object.fromEntries(Object.keys(currentPad).map(key=>[key,currentPad[key]&&!previousPad[key]]));
  previousPad=currentPad;
  if(inSetup){
    if(edges.circle){closeSetup();return;}
    const direction=menuDirection(now,moving);
    if(direction){
      if(Math.abs(moving.y)>=Math.abs(moving.x))focusSetting(settingIndex+direction);
      else changeSetting(direction);
    }
    if(edges.options||edges.cross){
      if(edges.options||settingIndex===settingControls().length-1)confirmSetup();else focusSetting(settingIndex+1);
    }
    return;
  }
  if(mode===null){
    if(pad&&!trigger)triggerReady=true;
    if((pad&&trigger&&triggerReady)||edges.circle){
      triggerReady=false;mapExit();return;
    }
    const d=menuDirection(now,moving);
    if(d)menuSelect(current+d,true);
    if(edges.cross)openCard(current);
    return;
  }
  if(!currentPad.cross)crossReady=true;
  if(mode===3&&started){
    const rewindAxis=pad?.axes?.[2]??0;
    const neutral=Math.abs(rewindAxis)<.20;
    if(neutral)padScrubReady=true;
    if(!scrub){
      if(timeKeys.has("KeyT"))beginScrub("keyboard");
      else if(padScrubReady&&rewindAxis<-.24)beginScrub("stick");
    }
    if(scrub){
      if(edges.options&&!paused)openPause();
      if(scrub.kind==="touch")return;
      if(scrub.kind==="keyboard"){
        if(timeKeys.has("KeyT")){
          driveScrub(elapsed,Number(timeKeys.has("ArrowRight"))-Number(timeKeys.has("ArrowLeft")));
          return;
        }
      } else if(!neutral){
        scrub.neutralAt=null;
        driveScrub(elapsed,rewindAxis);
        return;
      } else {
        scrub.neutralAt??=now;
        if(now-scrub.neutralAt<400)return;
      }
      endScrub(true);
    }
  }
  if(paused){
    if(edges.options||edges.circle){resumePlay();return;}
    const jump=menuDirection(now,moving);
    if(jump)selectPause(pauseIndex+jump);
    if(edges.cross)pauseChoices[pauseIndex].click();
    return;
  }
  if(edges.options){
    if(mode===3&&started)openPause();else menu();
    return;
  }
  if(edges.cross&&previousOutcome){startDrill();return;}
  if(!started||!engine||document.hidden)return;
  try {
    feed(pad);
    if(isPiece(mode))feedPieces(pad);
    engine._football_lab_frame();
    refreshModeBar();
    const code=engine._football_lab_outcome();
    if(mode!==3&&(code===0||code===1||code===2)&&code!==previousOutcome)showOutcome(code);
  } catch (error) {
    started=false;
    displayStatus("Campo interrotto. Ricarica la pagina per riprovare.");
    console.warn("Football frame:",error);
  }
}
function menuDirection(now,{x,y}){
  const axis=Math.abs(x)>=Math.abs(y)?x:y;
  if(Math.abs(axis)<=.58){nextDirection=0;return 0;}
  if(now<nextDirection)return 0;
  nextDirection=now+(nextDirection?175:300);
  return Math.sign(axis);
}
function openCard(index){
  const n=Number(cards[index].dataset.mode);
  if(n===3)openSetup();
  else void launch(n);
}
for(const [i,card] of cards.entries()){
  card.addEventListener("focus",()=>menuSelect(i));
  card.addEventListener("click",()=>openCard(i));
}
$("#lab-return").addEventListener("click",event=>{event.preventDefault();mapExit();});
$("#drill-return").addEventListener("click",menu);
$("#drill-reset").addEventListener("click",startDrill);
$("#result-reset").addEventListener("click",startDrill);
$("#pause-open").addEventListener("click",openPause);
pauseChoices[0].addEventListener("click",resumePlay);
pauseChoices[1].addEventListener("click",menu);
$("#touch-scrub").addEventListener("click",()=>{
  if(beginScrub("touch"))timeSlider.focus({preventScroll:true});
});
timeSlider.addEventListener("input",()=>{
  if(scrub)setScrub(Number(timeSlider.value)-scrub.offset);
});
scrubDone.addEventListener("click",()=>endScrub(true));
for(const [i,item] of pauseChoices.entries())item.addEventListener("focus",()=>{pauseIndex=i;paintPause();});
window.addEventListener("keydown",event=>{
  const {code}=event;
  const onButton=event.target.closest?.("button,a");
  if(mode===3&&started&&(code==="ArrowLeft"||code==="ArrowRight"))timeKeys.add(code);
  if(inSetup){
    if(code==="Escape"){event.preventDefault();closeSetup();return;}
    if(event.target.tagName!=="SELECT"&&["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(code)){
      event.preventDefault();
      if(code==="ArrowUp"||code==="ArrowDown")focusSetting(settingIndex+(code==="ArrowDown"?1:-1));
      else changeSetting(code==="ArrowRight"?1:-1);
    }
    return;
  }
  if(mode===null){
    if(!menuKeys.has(code))return;
    if((code==="Enter"||code==="Space")&&onButton)return;
    event.preventDefault();
    if(code==="Escape"){mapExit();return;}
    if(["Enter","Space","KeyX","KeyZ"].includes(code)){if(!event.repeat)openCard(current);return;}
    menuSelect(current+(["ArrowRight","ArrowDown","KeyD","KeyS"].includes(code)?1:-1),true);
  }else if(mode===3&&started&&(code==="KeyT"||
    (["ArrowLeft","ArrowRight"].includes(code)&&(timeKeys.has("KeyT")||scrub&&scrub.kind!=="touch")))){
    event.preventDefault();timeKeys.add(code);return;
  }else if(scrub){
    if(code==="Escape"){
      event.preventDefault();
      if(scrub.kind==="touch")endScrub(true);
      else if(!paused)openPause();
    }
    return;
  }else if(paused){
    if(code==="Escape"){event.preventDefault();resumePlay();return;}
    if(code.startsWith("Arrow")){
      event.preventDefault();
      selectPause(pauseIndex+(["ArrowRight","ArrowDown"].includes(code)?1:-1));
    }
  }else if(playKeys.has(code)){
    if((code==="Enter"||code==="Space")&&onButton)return;
    if((code==="Enter"||code==="Space")&&!previousOutcome)return;
    event.preventDefault();
    if(code==="Escape"){if(mode===3&&started)openPause();else menu();return;}
    if(code==="KeyR"||code==="Enter"||code==="Space"){if(!event.repeat)startDrill();return;}
    held.add(code);
  }
});
window.addEventListener("keyup",event=>{held.delete(event.code);timeKeys.delete(event.code);});
function lostFocus(){
  clearInputs();timeKeys.clear();padScrubReady=false;
  if(scrub&&scrub.kind!=="touch")endScrub(true);
}
window.addEventListener("blur",lostFocus);
document.addEventListener("visibilitychange",()=>{if(document.hidden)lostFocus();});

function attachStick(element,channel,saveAim=false){
  const update=event=>{
    const r=element.getBoundingClientRect();
    const x=(event.clientX-(r.left+r.width/2))/Math.max(1,r.width*.4);
    const y=(event.clientY-(r.top+r.height/2))/Math.max(1,r.height*.4);
    const mag=Math.max(1,Math.hypot(x,y));
    channel.x=axis(x/mag);channel.y=axis(y/mag);
    if(saveAim&&Math.hypot(channel.x,channel.y)>Math.hypot(aimLatch?.x??0,aimLatch?.y??0))
      aimLatch={x:channel.x,y:channel.y};
    element.style.setProperty("--mx",channel.x*100+"%");
    element.style.setProperty("--my",channel.y*100+"%");
  };
  element.addEventListener("pointerdown",event=>{
    if(channel.id!==null)return;
    event.preventDefault();channel.id=event.pointerId;element.setPointerCapture(event.pointerId);update(event);
  });
  element.addEventListener("pointermove",event=>{if(event.pointerId===channel.id)update(event);});
  for(const type of ["pointerup","pointercancel","lostpointercapture"])element.addEventListener(type,event=>{
    if(event.pointerId!==channel.id)return;
    channel.id=null;channel.x=channel.y=0;
    element.style.setProperty("--mx","0%");element.style.setProperty("--my","0%");
  });
}
attachStick(stick,touch);attachStick(aimStick,touchAim,true);
for(const button of pieceTouch.querySelectorAll("[data-trigger]")){
  const value=Number(button.dataset.trigger);
  button.addEventListener("pointerdown",event=>{
    event.preventDefault();button.setPointerCapture(event.pointerId);
    triggerTouches.set(event.pointerId,value);triggerLatches.add(value);button.classList.add("held");
  });
  for(const type of ["pointerup","pointercancel","lostpointercapture"])button.addEventListener(type,event=>{
    triggerTouches.delete(event.pointerId);
    if(![...triggerTouches.values()].includes(value))button.classList.remove("held");
  });
  button.addEventListener("click",event=>{if(event.detail===0)triggerLatches.add(value);});
}
for(const button of document.querySelectorAll(".touch-actions button")){
  const bit=Number(button.dataset.bit);
  button.addEventListener("pointerdown",event=>{
    event.preventDefault();button.setPointerCapture(event.pointerId);
    touchButtons.set(event.pointerId,bit);touchLatches.add(bit);button.classList.add("held");
  });
  for (const type of ["pointerup","pointercancel","lostpointercapture"])button.addEventListener(type,event=>{
    touchButtons.delete(event.pointerId);
    if(![...touchButtons.values()].includes(bit))button.classList.remove("held");
  });
  button.addEventListener("click",event=>{if(event.detail===0)touchLatches.add(bit);});
}

function preview(card,id) {
  const view=card.querySelector("canvas"),g=view.getContext("2d");
  if(!g)return;
  g.imageSmoothingEnabled=false;
  const px=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h);};
  const line=(x,y,X,Y,c)=>{
    const t=Math.max(1,Math.abs(X-x),Math.abs(Y-y));
    for(let i=0;i<=t;i++)px(x+(X-x)*i/t,y+(Y-y)*i/t,1,1,c);
  };
  const border=(x,y,w,h,c)=>{px(x,y,w,1,c);px(x,y+h-1,w,1,c);px(x,y,1,h,c);px(x+w-1,y,1,h,c);};
  const grass="#587754",paint="#b5bf94";
  px(0,0,108,60,"#293e31");
  px(5,5,98,50,grass);
  for(let i=0;i<8;i++)px(6+i*12,6,6,48,i%2?"#4d6c4a":"#607d53");
  border(7,7,92,46,paint);
  border(66,15,32,31,paint);border(87,21,11,19,paint);
  border(98,24,7,13,"#e4d9b2");
  for(let i=100;i<104;i+=2)px(i,25,1,11,"#809478");
  px(77,30,1,1,paint);px(53,8,1,45,"#8d9f76");
  for(let i=0;i<54;i++)px(8+i*57%89,8+(i*19+i*i)%44,1,1,i%4?"#688359":"#6e875e");
  const groups={
    3:[[25,21,0],[35,37,0],[52,27,0],[74,17,1],[59,43,1],[92,31,1]],
    5:[[40,36,0],[49,23,0],[59,36,0],[69,18,0],[75,46,0],[83,31,1],[93,31,1]],
    10:[[54,34,0],[80,25,1],[80,33,1],[80,41,1],[94,32,1]],
    11:[[51,35,0],[76,26,1],[76,34,1],[93,32,1]],
    12:[[56,38,0],[77,27,1],[77,34,1],[94,29,1]],
    13:[[53,36,0],[77,19,1],[77,28,1],[77,37,1],[95,28,1]],
    14:[[42,36,0],[78,27,1],[78,35,1],[92,31,1]],
    20:[[42,46,0],[71,33,0],[76,22,1],[93,33,1]],
    21:[[14,30,0],[27,29,0],[37,17,1],[46,31,1],[37,43,1]],
    22:[[45,46,0],[67,48,1]],
    23:[[43,25,1],[48,41,1],[56,30,0],[65,25,1]],
    24:[[49,25,0],[51,37,0],[62,21,0],[70,32,1],[70,40,1],[82,24,1],[93,30,1]],
  };
  const sprites=groups[id]??groups[3];
  const actions=({
    3:[[36,37],[51,26],[69,18]],5:[[53,27],[69,26],[88,25]],
    10:[[58,35],[96,25]],11:[[56,35],[67,43],[85,41],[97,29]],12:[[58,36],[72,15],[90,24]],
    13:[[56,35],[76,35],[96,37]],14:[[45,34],[54,34],[69,25]],
    20:[[43,45],[55,38],[69,30],[93,26]],21:[[30,29],[30,21],[41,14]],22:[[46,46],[55,43],[65,53],[88,52]],
    23:[[43,25],[57,30],[66,36],[75,35]],24:[[53,35],[63,24],[89,29]],
  })[id]??[[57,35],[93,28]];
  for(let i=0;i<actions.length-1;i++){
    const [x,y]=actions[i],[X,Y]=actions[i+1];
    const n=Math.max(Math.abs(X-x),Math.abs(Y-y));
    for(let j=0;j<=n;j+=3)px(x+(X-x)*j/n,y+(Y-y)*j/n,1,1,"#e0cba3");
  }
  for(const [x,y,away] of sprites){
    px(x-4,y+3,9,2,"#45624a");
    px(x-2,y-2,5,7,away?"#ac6b5b":"#6c9395");px(x-1,y-2,4,4,away?"#d89576":"#93b7ad");
    px(x-1,y-5,3,3,"#daca9b");px(x-3,y+1,1,2,"#daca9b");px(x+3,y,1,2,"#daca9b");
    px(x-2,y+5,2,1,"#32483c");px(x+1,y+5,2,1,"#32483c");
  }
  const [x,y]=actions[0];
  px(x,y,2,2,"#e5d6ac"); px(x+1,y+1,1,1,"#897a5e");
  line(1,58,107,58,"#6e8264");line(2,2,15,2,"#8b9b77");
}
for(const card of cards)preview(card,Number(card.dataset.mode));
requestAnimationFrame(frame);

function openPause(){
  if(paused||mode!==3)return;
  if(!started){menu();return;}
  paused=true;pausePanel.hidden=false;
  document.body.dataset.paused="";
  engine._football_lab_input(0,0,0);clearInputs();
  selectPause(0);
}
function closePause(){
  paused=false;pausePanel.hidden=true;delete document.body.dataset.paused;
}
function resumePlay(){
  if(!paused)return;
  if(scrub)endScrub(true);else engine?._football_lab_resume?.();
  closePause();clearInputs();crossReady=false;canvas.focus({preventScroll:true});
}
function paintPause(){
  pauseChoices.forEach((b,i)=>b.classList.toggle("is-current",pauseIndex===i));
}
function selectPause(i){
  pauseIndex=(i+pauseChoices.length)%pauseChoices.length;paintPause();
  pauseChoices[pauseIndex].focus({preventScroll:true});
}

function beginScrub(kind){
  if(mode!==3||!started||scrub||engine?._football_lab_scrub_begin?.()!==1)return false;
  engine._football_lab_input(0,0,0);clearInputs();
  scrub={offset:0,span:clamp(engine._football_lab_scrub_span?.()??0,0,300),carry:0,neutralAt:null,kind};
  const touch=kind==="touch";
  timeSlider.min=String(-scrub.span);
  timeline.hidden=false;timeline.toggleAttribute("data-touch",touch);scrubDone.hidden=!touch;
  document.body.dataset.scrubbing="";
  $("#scrub-hint").textContent=touch?"Scorri la linea, poi conferma il punto da cui ripartire.":
    kind==="keyboard"?"← / → per scorrere. Rilascia T per ripartire.":
    "Levetta destra: ← indietro · → avanti. Lasciala al centro per ripartire.";
  paintScrub();
  return true;
}
function paintScrub(){
  timeSlider.value=String(scrub.offset);
  const position=scrub.offset===0?"Presente":"−"+(-scrub.offset/30).toFixed(1).replace(".",",")+" s";
  $("#time-offset").textContent=position;
  timeSlider.setAttribute("aria-valuetext",position);
}
function setScrub(delta){
  if(!scrub||!delta)return;
  const desired=clamp(scrub.offset+delta,-scrub.span,0);
  if(desired===scrub.offset)return;
  const offset=engine._football_lab_scrub(desired-scrub.offset);
  if(Number.isFinite(offset)){scrub.offset=clamp(offset,-scrub.span,0);paintScrub();}
}
function driveScrub(dt,axis){
  const dead=.2,strength=Math.max(0,(Math.abs(axis)-dead)/(1-dead));
  if(!strength){scrub.carry=0;return;}
  scrub.carry+=Math.sign(axis)*strength*56*dt;
  const steps=Math.trunc(scrub.carry);scrub.carry-=steps;
  setScrub(steps);
}
function endScrub(commit){
  if(!scrub)return;
  if(commit)engine?._football_lab_resume?.();
  scrub=null;timeline.hidden=true;delete document.body.dataset.scrubbing;
  padScrubReady=false;timeKeys.clear();clearInputs();crossReady=false;
  if(commit)paused?selectPause(pauseIndex):canvas.focus({preventScroll:true});
}

function fillSelect(select,min,max,value){
  select.replaceChildren(...Array.from({length:max-min+1},(_,i)=>new Option(String(min+i),String(min+i))));
  select.value=String(clamp(value,min,max));
}
function settingControls(){
  return [home,away,difficulty,$("#setup-next")];
}
function paintSettings(){
  const controls=settingControls();
  controls.forEach((node,i)=>{
    const row=node.closest(".setup-row")??node;
    row.classList.toggle("is-current",i===settingIndex);
  });
}
function focusSetting(i){
  const controls=settingControls();
  settingIndex=(i+controls.length)%controls.length;
  paintSettings();controls[settingIndex].focus({preventScroll:true});
}
function changeSetting(direction){
  const field=settingControls()[settingIndex];
  if(field.tagName!=="SELECT")return;
  field.selectedIndex=clamp(field.selectedIndex+direction,0,field.options.length-1);
}
function openSetup(){
  inSetup=true;setup.hidden=false;list.hidden=true;
  $("#setup-title").textContent=names.get(3);
  fillSelect(home,1,10,preferences.home);fillSelect(away,0,10,preferences.away);
  difficulty.value=String(preferences.difficulty);
  focusSetting(0);
}
function closeSetup(){
  inSetup=false;setup.hidden=true;list.hidden=false;
  triggerReady=false;menuSelect(current,true);
}
function confirmSetup(){
  if(!inSetup)return;
  preferences={home:Number(home.value),away:Number(away.value),difficulty:Number(difficulty.value)};
  void launch(3,preferences);
}
[home,away,difficulty,$("#setup-next")].forEach(field=>field.addEventListener("focus",()=>{
  settingIndex=settingControls().indexOf(field);paintSettings();
}));
$("#setup-next").addEventListener("click",confirmSetup);
$("#setup-return").addEventListener("click",closeSetup);
