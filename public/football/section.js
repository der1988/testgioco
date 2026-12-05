import {lockFullscreenEscape} from "../fullscreen-escape.js?v=1";
import {choiceFocus,choiceFor,stepChoice,syncFootballChoices,installFootballChoices} from "./menu-choices.js?v=pixel1";
import { keyboard as K, directions, movement, navigation } from "../keyboard-layout.js";
import { createFootballMenuAudio } from "./menu-audio.js?v=pixelcue1";
import { mountMenuPlayer } from "./menu-player.js?v=kickoff2";

import { matchUI } from "./match-ui.js?v=formato1";
import { createStadiumIntro } from "./stadium-intro.js?v=stadi1";
import { createMasterMenu } from "./master-ui.js?v=formato1";

lockFullscreenEscape();
const menuAudio = createFootballMenuAudio();
menuAudio.setMenuActive(true);
const $ = selector => document.querySelector(selector);
const cards = [...document.querySelectorAll(".drill-card")];
const names = new Map(cards.map(card=>[Number(card.dataset.mode),card.querySelector("strong").textContent]));
const list = $("#drill-list"), play = $("#drill-play"), setup = $("#drill-setup");
mountMenuPlayer($("#football-menu-player"));
const pausePanel=$("#pause-menu");
const home=$("#setup-home"), away=$("#setup-away"), difficulty=$("#setup-difficulty");
const pauseFormation=$("#pause-formation");
const pauseHelp=$("#football-pause-help"), pauseActions=pausePanel.querySelector(".pause-actions");
const pauseChoices=()=>pauseHelp.hidden?[$("#pause-resume"),pauseFormation,$("#pause-restart"),$("#pause-guide"),$("#pause-exit")].filter(b=>!b.hidden):[$("#pause-guide-back")];
function showPauseHelp(show){
  pauseHelp.hidden=!show;pauseActions.hidden=show;
  $("#football-pause-heading").textContent=show?"COMANDI":"PAUSA";
  if(show){
    const block=$("#football-pause-copy"), rows=[];
    const append=(heading,nodes)=>{
      if(!nodes.length)return;
      const title=document.createElement("h3");title.textContent=heading;
      const list=document.createElement("ul");
      for(const rule of nodes){
        const li=document.createElement("li");li.textContent=typeof rule==="string"?rule:rule.textContent.trim();list.append(li);
      }
      rows.push(title,list);
    };
    append("In campo",[...$("#standard-guide").children,...(isMatch(mode)?[$("#match-switch-guide")]:[])]);
    if(matchEngine(mode)||guided){
      const onMatch=matchEngine(mode);
      append("Palla ferma",[...$("#setpiece-guide").children].filter(n=>n.id!==(onMatch?"restart-tap-guide":"restart-hold-guide")&&n.id!==(onMatch?"restart-height-axis":"")));
    }
    const note=$("#mode-guide")?.textContent.trim();
    if(note)append(names.get(mode)??"Modalità",[note]);
    if(mode===3)append("Allenamento",["Levetta destra o frecce orizzontali: scorri gli ultimi dieci secondi."]);
    block.replaceChildren(...rows);block.scrollTop=0;
  }
  selectPause(0);
}
const timeline=$("#time-scrub"), timeSlider=$("#time-slider"), scrubDone=$("#scrub-done");
const canvas = $("#football-canvas"), venueIntro=createStadiumIntro(canvas);
const practiceSetup=$("#freekick-setup"), practiceScore=$("#freekick-practice-score");
const practiceTaker=$("#freekick-taker");
for(const [i,p] of matchUI.practicePlayers.entries())if(i>0)practiceTaker.add(new Option(p.name,String(i),false,i===9));
function paintPracticeBoard(){
  const distance=Number($("#freekick-distance").value), angle=Number($("#freekick-angle").value), count=Number($("#freekick-wall").value);
  const a=angle*Math.PI/180,r=distance*1.94;
  const x=84+Math.sin(a)*r,y=9+Math.cos(a)*r;
  const ball=$("#freekick-map-ball"), wall=$("#freekick-map-wall");
  ball.setAttribute("cx",x);ball.setAttribute("cy",y);
  $("#freekick-map-guide").setAttribute("d","M84 9L"+x+" "+y);
  const fraction=1-9/distance,midX=84+(x-84)*fraction,midY=9+(y-9)*fraction;
  wall.replaceChildren(...Array.from({length:count},(_,i)=>{
    const dot=document.createElementNS("http://www.w3.org/2000/svg","rect"),d=(i-(count-1)*.5)*5;
    dot.setAttribute("x",midX+Math.cos(a)*d-1.6);dot.setAttribute("y",midY-Math.sin(a)*d-1.6);
    dot.setAttribute("width","3");dot.setAttribute("height","3");return dot;
  }));
  const location=$("#freekick-angle").selectedOptions[0].textContent;
  $("#freekick-map-label").textContent=distance+" m · "+location+" · "+(count?"Barriera da "+count:"Senza barriera");
}
for(const id of ["#freekick-distance","#freekick-angle","#freekick-wall"])$(id).addEventListener("change",paintPracticeBoard);
const practiceControls=()=>[...practiceSetup.querySelectorAll("button,select")].filter(x=>!x.closest(".football-choice")).map(choiceFocus).filter(x=>x?.getClientRects().length&&!x.disabled);
const practiceActive=()=>!practiceSetup.hidden;
const matchEngine=n=>isMatch(n)||n===9;
function showPracticeSetup(open){
  practiceSetup.hidden=!open;list.hidden=open;
  matchUI.pointer.reset();
  if(open){paintPracticeBoard();syncFootballChoices(practiceSetup);choiceFocus($("#freekick-distance")).focus({preventScroll:true});}
  else{menuAudio.sound("back");menuSelect(current,true);}
}
function practiceNav(delta,change=false){
  if(matchUI.pointer.navigatePopup(delta))return;
  matchUI.pointer.hide();
  const focus=document.activeElement, items=practiceControls();
  if(change&&choiceFor(focus)){
    const source=choiceFor(focus);
    if(stepChoice(source,delta))choiceFocus(source)?.focus({preventScroll:true});
    return;
  }
  menuAudio.sound("select");
  items[(items.indexOf(choiceFocus(focus))+delta+items.length)%items.length]?.focus();
}
function practiceAccept(){
  if(matchUI.pointer.accept())return;
  const focus=document.activeElement;
  if(focus.tagName==="BUTTON")focus.click();
}
$("#freekick-back").onclick=()=>showPracticeSetup(false);
$("#freekick-start").onclick=()=>{
  const number=id=>Number($(id).value);
  const config={distance:number("#freekick-distance"),angle:number("#freekick-angle"),taker:number("#freekick-taker"),wall:number("#freekick-wall")};
  menuAudio.sound("confirm");practiceSetup.hidden=true;void launch(9,config);
};
const replayMark=$("#football-replay-mark");
const status = $("#engine-status"), outcome = $("#drill-outcome"), result = $("#drill-result");
const stick=$("#touch-move"), attackBar=$("#attack-bar");
const attackStages=[[5,1],[4,1],[4,2],[3,1],[3,2],[2,2],[1,2]];
const clamp = (n,low,high) => Math.min(high,Math.max(low,n));
const isMatch=n=>n===6||n===7||n===8;
let masterFixture=null;
const master=createMasterMenu({
  prepare:(home,away,fixture,format)=>{masterFixture=fixture;matchUI.openMaster(home,away,format);},
  exit:()=>{master.close();list.hidden=false;menuSelect(current,true);menuAudio.sound("back");},
  sound:kind=>menuAudio.sound(kind),
});
let current = 0, mode = null, version = 0, engine, enginePromise;
let seed = 0, started = false, previousOutcome = 0, playingConfig=null;
let inSetup=false, settingIndex=0;
let paused=false, pauseIndex=0, frameTime=0, scrub=null, padScrubReady=false;
const timeKeys=new Set(), switchKeys=new Set();
const switchArrows=new Set([K.aimLeft,K.aimRight,K.aimUp,K.aimDown]);
let directionReady=false;
let preferences={home:5,away:2,difficulty:0};
let triggerReady = false, crossReady = false, previousPad = {cross:false,circle:false,options:false}, nextDirection = 0;
const held = new Set(), touchButtons = new Map(), touchLatches = new Set();
const touchCurve=new Map(), guide=$("#setpiece-guide"), curveControls=$("#touch-curve");
const power=$("#football-power"), powerAction=$("#power-action"), powerValue=$("#power-value"), powerMeter=$("#power-meter");
const powerLabels=["Potenza","Passaggio corto","Passaggio lungo","Tiro"];
let guided=false, chargeRestart=false;
function paintReplay(active){
  if(replayMark.hidden===active){
    replayMark.hidden=!active;
    play.toggleAttribute("data-replay",active);
  }
}
const touch = {id:null,x:0,y:0};
const keyBits = {[K.square]:1,[K.cross]:2,[K.triangle]:4,[K.circle]:8,[K.l1]:16,[K.r1]:32};
const playKeys = new Set([...Object.keys(keyBits),...movement,K.l2,K.r2,"Escape"]);
const menuKeys = new Set([...movement,"Escape","Enter",K.cross,K.circle,K.l2,K.r2]);

function menuSelect(n,focus=false) {
  const next=(n+cards.length)%cards.length;
  if(next!==current&&!list.hidden)menuAudio.sound("select");
  current=next;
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
  menuAudio.sound("back");
  menuAudio.setMenuActive(false);
  if(window.parent!==window){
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
  touchCurve.clear();
  $("#touch-controls").querySelectorAll("[data-curve]").forEach(b=>b.style.removeProperty("--press"));
  held.clear();touchButtons.clear();touchLatches.clear();switchKeys.clear();directionReady=false;
  touch.id=null;touch.x=touch.y=0;
  stick.style.setProperty("--mx","0%");stick.style.setProperty("--my","0%");
  document.querySelectorAll("#touch-controls .held").forEach(button=>button.classList.remove("held"));
}
function halt() {
  started=false;venueIntro.cancel();practiceScore.hidden=true;endScrub(false);padScrubReady=false;timeKeys.clear();paintReplay(false);
  engine?._football_lab_input(0,0,0);
  engine?._football_lab_setpiece_input?.(0,0);
  paintSetpiece(false,false);
  paintPower(0);
  clearInputs();
}
function menu() {
  if(mode===null)return;
  const returnToCareer=mode===8;
  version++;
  halt();
  matchUI.pointer.reset();
  matchUI.show(false);
  mode=null; playingConfig=null; delete document.body.dataset.playing;
  closePause();
  list.hidden=false; play.hidden=true;
  menuAudio.setMenuActive(true);
  previousOutcome=0;
  // Triggers held in active play never become a navigation shortcut until released.
  triggerReady=false;
  if(returnToCareer){
    masterFixture=null;matchUI.leaveMaster();list.hidden=true;master.open();
  }else menuSelect(current,true);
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
  if(playingConfig&&mode===3){
    if(typeof engine._football_lab_configure!=="function"){
      displayStatus("Configurazione non disponibile. Torna alla lista per riprovare.");return;
    }
    const {home,away,difficulty}=playingConfig;
    engine._football_lab_configure(home,away,difficulty);
  }
  const briefing=matchEngine(mode)?matchUI.configure(engine,{fixture:mode===8?masterFixture:null,practice:mode===9?playingConfig:null}):null;
  if(matchEngine(mode)&&!briefing){
    displayStatus("Motore partita non disponibile. Ricarica la pagina.");return;
  }
  if(!matchEngine(mode)){
    engine._football_lab_freekick_practice?.(0,0,0,0);
    engine._football_lab_development?.(0);
    engine._football_lab_master_tactics?.(0,0,0,0);
    engine._football_lab_match_ground?.(0);
    engine._football_lab_match_speed?.(18);
  }
  if(engine._football_lab_start(matchEngine(mode)?6:mode,seed)===0){
    displayStatus("Impossibile iniziare l’esercizio. Torna alla lista per riprovare.");
    return;
  }
  showOutcome(0);
  if(isMatch(mode)){matchUI.show(true);matchUI.pause(false);}
  crossReady=false;
  started=true;refreshModeBar();
  displayStatus(null);
  canvas.focus({preventScroll:true});
  if(isMatch(mode)&&briefing){
    engine._football_lab_frame();
    venueIntro.play(briefing,(skipped)=>{
      clearInputs();crossReady=false;
      if(skipped)engine?._football_lab_match_skip_intro?.();
      canvas.focus({preventScroll:true});
    });
  }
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
      locateFile:name=>new URL(name.endsWith(".wasm")?name+"?v=traccia2":name,dir).href,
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
    script.src=new URL("football-engine.js?v=traccia2",dir).href;
    script.addEventListener("error",()=>finish(new Error("Impossibile caricare il motore")));
    document.head.append(script);
  });
  return enginePromise;
}
async function launch(n,config=null) {
  if(mode!==null||!names.has(n))return;
  menuAudio.setMenuActive(false);
  matchUI.pointer.reset();
  menuSelect(cards.findIndex(card=>Number(card.dataset.mode)===n));
  mode=n; playingConfig=config; const thisVersion=++version;
  seed=(Date.now()^Math.imul(n+1,2654435761))>>>0;
  list.hidden=true;setup.hidden=true;inSetup=false;play.hidden=false;
  document.body.dataset.playing="";
  $("#drill-name").textContent=names.get(n);showOutcome(0);
  const groundLabel=$("#match-ground-label");
  groundLabel.hidden=n!==7;groundLabel.textContent=n===7?matchUI.ground.name:"";
  matchUI.show(isMatch(n));
  $("#pause-open").hidden=false;$("#drill-return").hidden=true;
  $("#touch-scrub").hidden=n!==3;
  $("#option-label").textContent=n===3||isMatch(n)?"Pausa":"Esercizi";
  configureModeUI(n);
  displayStatus("Apertura del campo…");
  $("#pause-open").focus({preventScroll:true});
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
    ...directions(key=>held.has(key)),
  };
}
function feed(pad){
  const v=strongest(physical(pad),keyboard(),touch);
  const magnitude=Math.max(1,Math.hypot(v.x,v.y));
  let bits=0;
  for (const key of held)bits|=keyBits[key]??0;
  for (const bit of touchButtons.values())bits|=bit;
  for (const bit of touchLatches)bits|=bit;
  touchLatches.clear();
  for(const [buttonIndex,bit] of [[2,1],[0,2],[3,4],[1,8],[4,16],[5,32]])if(button(pad,buttonIndex)&&(buttonIndex!==0||crossReady))bits|=bit;
  engine._football_lab_input(previousOutcome?0:v.x/magnitude,previousOutcome?0:v.y/magnitude,previousOutcome?0:bits);
  let left=Math.max(Number(held.has(K.l2)),pad?.buttons?.[6]?.value??0);
  let right=Math.max(Number(held.has(K.r2)),pad?.buttons?.[7]?.value??0);
  for(const entry of touchCurve.values()){
    if(entry.side==="left")left=Math.max(left,entry.press);
    else right=Math.max(right,entry.press);
  }
  engine._football_lab_setpiece_input?.(previousOutcome?0:left,previousOutcome?0:right);
}
function aimSwitch(pad){
  const kx=Number(switchKeys.has(K.aimRight))-Number(switchKeys.has(K.aimLeft));
  const ky=Number(switchKeys.has(K.aimDown))-Number(switchKeys.has(K.aimUp));
  const x=kx||ky?kx:pad?.axes?.[2]??0, y=kx||ky?ky:pad?.axes?.[3]??0;
  const length=Math.hypot(x,y);
  if(length<.33){directionReady=true;return;}
  if(length<.59||!directionReady)return;
  directionReady=false;
  engine._football_lab_match_switch(x,y);
}
function paintSetpiece(active,charge){
  if(guided!==active){
    guided=active;
    guide.hidden=curveControls.hidden=!active;
    document.body.toggleAttribute("data-aiming-restart",active);
    $("#standard-guide").hidden=active;
    $("#match-switch-guide").hidden=active||!isMatch(mode);
    stick.setAttribute("aria-label",active?"Tocca e trascina per scegliere direzione e altezza":"Tocca e trascina per muovere");
    if(!active){
      touchCurve.clear();
      for(const b of curveControls.querySelectorAll("button")){
        b.classList.remove("held");b.style.removeProperty("--press");
      }
    }
  }
  const info=$("#freekick-info"), details=engine?._football_lab_freekick_info;
  info.hidden=!charge;
  if(charge){
    const player=matchUI.takerName(details?.(7)??-1), distance=details?.(1)??0, effect=details?.(2)??0;
    const label=[player,distance>0?distance+" m":""].filter(Boolean).join(" · ");
    const curl=effect<0?"Effetto ← "+Math.abs(effect)+"%":effect>0?"Effetto → "+effect+"%":"Tiro dritto";
    if($("#freekick-player").textContent!==label)$("#freekick-player").textContent=label;
    if($("#freekick-effect").textContent!==curl)$("#freekick-effect").textContent=curl;
  }
  if(chargeRestart!==charge){
    chargeRestart=charge;
    document.body.toggleAttribute("data-charging-restart",charge);
    $("#restart-height-axis").hidden=charge;
    if(active)stick.setAttribute("aria-label",charge?"Trascina per scegliere la direzione":"Trascina per scegliere direzione e altezza");
    $("#restart-tap-guide").hidden=charge;
    $("#restart-hold-guide").hidden=!charge;
  }
}
function paintPower(packed){
  const kind=Math.floor(packed/1000);
  const visible=(kind>=1&&kind<=3)||chargeRestart;
  if(power.hidden===visible)power.hidden=!visible;
  if(!visible)return;
  const amount=clamp(packed%1000,0,100);
  const elevation=chargeRestart?(engine?._football_lab_freekick_info?.(3)??0):0;
  const loft=amount>92?" · Rischio alto":elevation>50?" · Alto":elevation>16?" · Medio":" · Basso";
  const label=(powerLabels[kind]??powerLabels[0])+(kind===3&&chargeRestart?loft:"");
  if(powerAction.textContent!==label){powerAction.textContent=label;powerMeter.setAttribute("aria-label",label+" · Potenza");}
  if(powerMeter.value!==amount){powerMeter.value=amount;powerValue.textContent=amount+"%";}
  power.toggleAttribute("data-maxed",amount>=100);
}
function configureModeUI(n){
  attackBar.hidden=n!==5;
  $("#match-switch-guide").hidden=!isMatch(n);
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
  if(mode===null&&Object.values(edges).some(Boolean)&&navigator.userActivation?.hasBeenActive)menuAudio.unlock();
  if(venueIntro.active){
    if(edges.cross||edges.options||edges.circle){venueIntro.skip();if(edges.options)openPause();}
    return;
  }
  if(matchUI.isOpen||inSetup||mode===null||paused||isMatch(mode)&&matchUI.finished()){
    matchUI.pointer.move(clamp(pad?.axes?.[2]??0,-1,1),clamp(pad?.axes?.[3]??0,-1,1),elapsed);
  }
  if(practiceActive()){
    if(edges.circle){if(!matchUI.pointer.dismiss())showPracticeSetup(false);return;}
    const direction=menuDirection(now,moving);
    if(direction)practiceNav(direction,Math.abs(moving.x)>Math.abs(moving.y));
    if(edges.options)$("#freekick-start").click();
    else if(edges.cross)practiceAccept();
    return;
  }
  if(master.isOpen){
    if(edges.circle){if(!matchUI.pointer.dismiss())$("#master-back").click();return;}
    const direction=menuDirection(now,moving);
    if(direction){const horizontal=Math.abs(moving.x)>Math.abs(moving.y);if(!horizontal||!choiceFor(document.activeElement))menuAudio.sound("select");master.navigate(direction,matchUI.pointer,horizontal);}
    if(edges.cross)master.accept(matchUI.pointer);
    return;
  }
  if(matchUI.isOpen){
    if(edges.circle){if(!matchUI.pointer.dismiss())closeMatchSetup();return;}
    const direction=menuDirection(now,moving);
    if(direction){const horizontal=Math.abs(moving.x)>Math.abs(moving.y);if(!horizontal||!choiceFor(document.activeElement))menuAudio.sound("select");matchUI.navigate(direction,horizontal);}
    if(edges.options)matchUI.advance();
    else if(edges.cross)matchUI.accept();
    return;
  }
  if(inSetup){
    if(edges.circle){if(!matchUI.pointer.dismiss())closeSetup();return;}
    const direction=menuDirection(now,moving);
    if(direction&&!matchUI.pointer.navigatePopup(direction)){
      matchUI.pointer.hide();
      if(Math.abs(moving.y)>=Math.abs(moving.x))focusSetting(settingIndex+direction);
      else changeSetting(direction);
    }
    if(edges.options||edges.cross){
      if(edges.cross&&matchUI.pointer.accept())return;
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
    if(d){matchUI.pointer.hide();menuSelect(current+d,true);}
    if(edges.cross&&!matchUI.pointer.accept())openCard(current);
    return;
  }
  if(!currentPad.cross)crossReady=true;
  if(mode===3&&started){
    const rewindAxis=pad?.axes?.[2]??0;
    const neutral=Math.abs(rewindAxis)<.20;
    if(neutral)padScrubReady=true;
    if(!scrub){
      if(timeKeys.has(K.aimLeft))beginScrub("keyboard");
      else if(padScrubReady&&rewindAxis<-.24)beginScrub("stick");
    }
    if(scrub){
      if(edges.options&&!paused)openPause();
      if(scrub.kind==="touch")return;
      const keyboardAxis=Number(timeKeys.has(K.aimRight))-Number(timeKeys.has(K.aimLeft));
      const axis=scrub.kind==="keyboard"?keyboardAxis:rewindAxis;
      if(Math.abs(axis)>=.20){
        scrub.neutralAt=null;
        driveScrub(elapsed,axis);
        return;
      }
      scrub.neutralAt??=now;
      if(now-scrub.neutralAt<400)return;
      endScrub(true);
    }
  }
  if(paused){
    if(edges.options||edges.circle){if(!pauseHelp.hidden)showPauseHelp(false);else resumePlay();return;}
    const jump=menuDirection(now,moving);
    if(jump){matchUI.pointer.hide();selectPause(pauseIndex+jump);}
    if(edges.cross&&!matchUI.pointer.accept())pauseChoices()[pauseIndex].click();
    return;
  }
  if(isMatch(mode)&&started&&engine?._football_lab_match_get(0,0)===1&&(edges.cross||edges.options)){
    engine._football_lab_match_skip_intro?.();crossReady=false;clearInputs();if(edges.options)openPause();return;
  }
  if(edges.options){
    if(started)openPause();else menu();
    return;
  }
  if(isMatch(mode)&&matchUI.finished()){
    if(edges.circle)menu();
    if(edges.cross&&!matchUI.pointer.accept())reopenMatchSetup();
    return;
  }
  if(edges.cross&&previousOutcome){startDrill();return;}
  if(!started||!engine||document.hidden)return;
  try {
    feed(pad);
    if(isMatch(mode))aimSwitch(pad);
    engine._football_lab_frame();
    const replay=Boolean(engine._football_lab_replay_active?.());
    paintReplay(replay);
    const aiming=!replay&&Boolean(engine._football_lab_setpiece_active?.());
    paintSetpiece(aiming,aiming&&(engine._football_lab_freekick_info?.(0)>0||matchEngine(mode)&&engine._football_lab_match_get(0,0)===7));
    if(mode===9){
      const read=engine._football_lab_freekick_info;
      const attempts=read?.(4)??0, goals=read?.(5)??0, last=read?.(6)??0;
      const label=goals+" gol / "+attempts+" tentativi"+(last===2?" · Gol!":last===1?" · Non segnato":"");
      if(practiceScore.textContent!==label)practiceScore.textContent=label;
      practiceScore.hidden=false;
    }
    paintPower(replay||previousOutcome?0:engine._football_lab_power?.()??0);
    refreshModeBar();
    if(isMatch(mode)){
      matchUI.animate();
      if(mode===8&&masterFixture&&matchUI.finished()){
        const gain=master.finish(masterFixture,engine._football_lab_match_get(3,0),engine._football_lab_match_get(3,1),matchUI.developmentStats());
        const reward=$("#master-match-reward");
        reward.hidden=false;reward.textContent=gain===null?"Risultato già registrato.":"+"+gain+" ◈ · Risultato registrato";
        masterFixture=null;
      }
    }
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
function closeMatchSetup(){
  menuAudio.sound("back");
  if(matchUI.editing){matchUI.close(false);selectPause(1);return;}
  if(matchUI.isMaster){
    matchUI.close();matchUI.leaveMaster();masterFixture=null;master.open();return;
  }
  if(matchUI.returnToTeams())return;
  matchUI.close();list.hidden=false;menuSelect(current,true);
}
function reopenMatchSetup(){
  const n=mode;menu();if(n===8)return;openCard(cards.findIndex(c=>Number(c.dataset.mode)===n));
}
$("#match-back").addEventListener("click",closeMatchSetup);
function saveMasterLineup(){
  const {starters,formation,plan}=matchUI.masterLineup;
  master.lineup(starters,formation,plan);
}
$("#master-save-plan").addEventListener("click",()=>{
  if(!matchUI.isMaster||matchUI.editing)return;
  saveMasterLineup();closeMatchSetup();
});
$("#match-start").addEventListener("click",()=>{
  if(matchUI.editing){
    if(matchUI.isMaster)master.tactics(matchUI.masterLineup.plan);
    matchUI.close(true);resumePlay();return;
  }
  menuAudio.sound("confirm");
  const n=matchUI.isMaster?8:matchUI.isLocal?7:6;
  if(n===8)saveMasterLineup();
  venueIntro.unlockAudio();matchUI.audio.init();matchUI.close();void launch(n);
});
$("#match-replay").addEventListener("click",reopenMatchSetup);
$("#match-exit").addEventListener("click",menu);
document.addEventListener("visibilitychange",()=>{
  if(isMatch(mode))matchUI.pause(document.hidden||paused);
});
function openCard(index){
  if(list.hidden||mode!==null)return;
  menuAudio.sound("confirm");
  matchUI.pointer.reset();
  const n=Number(cards[index].dataset.mode);
  if(n===9)showPracticeSetup(true);
  else if(n===8){list.hidden=true;master.open();}
  else if(isMatch(n)){list.hidden=true;matchUI.open(false,n===7);}
  else if(n===3)openSetup();
  else void launch(n);
}
for(const [i,card] of cards.entries()){
  card.addEventListener("focus",()=>menuSelect(i));
  card.addEventListener("pointerenter",event=>{if(event.pointerType==="mouse")menuSelect(i);});
  card.addEventListener("click",()=>openCard(i));
}
for(const id of ["#lab-return","#setup-lab-return"]) $(id).addEventListener("click",event=>{event.preventDefault();mapExit();});
$("#match-speed").addEventListener("input",()=>menuAudio.sound("adjust"));
$("#drill-return").addEventListener("click",menu);
$("#drill-reset").addEventListener("click",startDrill);
$("#result-reset").addEventListener("click",startDrill);
$("#pause-open").addEventListener("click",openPause);
$("#pause-resume").addEventListener("click",resumePlay);
$("#pause-exit").addEventListener("click",menu);
$("#pause-guide").addEventListener("click",()=>showPauseHelp(true));
$("#pause-guide-back").addEventListener("click",()=>showPauseHelp(false));
$("#pause-restart").addEventListener("click",()=>{if(scrub)endScrub(false);closePause();startDrill();});
pauseFormation.addEventListener("click",()=>{if(isMatch(mode)&&paused){clearInputs();matchUI.open(true);}});
$("#touch-scrub").addEventListener("click",()=>{
  if(beginScrub("touch"))timeSlider.focus({preventScroll:true});
});
timeSlider.addEventListener("input",()=>{
  if(scrub)setScrub(Number(timeSlider.value)-scrub.offset);
});
scrubDone.addEventListener("click",()=>endScrub(true));
for(const item of document.querySelectorAll(".pause-actions button"))item.addEventListener("focus",()=>{pauseIndex=pauseChoices().indexOf(item);paintPause();});
window.addEventListener("keydown",event=>{
  const {code}=event;
  const onButton=event.target.closest?.("button,a");
  if(venueIntro.active){
    if(["Escape","Enter",K.cross,K.circle].includes(code)){event.preventDefault();venueIntro.skip();if(code==="Escape")openPause();}
    return;
  }
  if(isMatch(mode)&&started&&engine?._football_lab_match_get(0,0)===1&&["Escape","Enter",K.cross].includes(code)){
    event.preventDefault();engine._football_lab_match_skip_intro?.();crossReady=false;clearInputs();if(code==="Escape")openPause();return;
  }
  if(practiceActive()){
    if(code==="Escape"||code===K.circle){event.preventDefault();if(!matchUI.pointer.dismiss())showPracticeSetup(false);return;}
    if(code===K.cross){event.preventDefault();if(!event.repeat)practiceAccept();return;}
    const dir=navigation[code];
    if(dir){event.preventDefault();practiceNav(dir==="up"||dir==="left"?-1:1,dir==="left"||dir==="right");}
    return;
  }
  if(master.isOpen){
    if(code==="Escape"||code===K.circle){event.preventDefault();if(!matchUI.pointer.dismiss())$("#master-back").click();return;}
    if(code===K.cross){event.preventDefault();if(!event.repeat)master.accept(matchUI.pointer);return;}
    const dir=navigation[code];
    if(dir){event.preventDefault();master.navigate(dir==="up"||dir==="left"?-1:1,matchUI.pointer,dir==="left"||dir==="right");}
    return;
  }
  if(matchUI.isOpen){
    if(code==="Escape"){event.preventDefault();if(!matchUI.pointer.dismiss())closeMatchSetup();return;}
    if(code===K.cross){event.preventDefault();if(!event.repeat)matchUI.accept();return;}
    const dir=navigation[code];
    if(dir){event.preventDefault();const horizontal=dir==="left"||dir==="right";if(!horizontal||!choiceFor(document.activeElement))menuAudio.sound("select");matchUI.navigate(dir==="up"||dir==="left"?-1:1,horizontal);}
    return;
  }
  if(isMatch(mode)&&matchUI.finished()&&(code===K.cross||code==="Escape")){
    event.preventDefault(); if(code===K.cross)reopenMatchSetup();else menu();return;
  }
  if(inSetup){
    if(code==="Escape"||code===K.circle){event.preventDefault();if(!matchUI.pointer.dismiss())closeSetup();return;}
    if(code===K.cross){event.preventDefault();if(!event.repeat&&!matchUI.pointer.accept())$("#setup-next").click();return;}
    const direction=navigation[code];
    if(direction){
      event.preventDefault();
      if(matchUI.pointer.navigatePopup(direction==="up"||direction==="left"?-1:1))return;
      matchUI.pointer.hide();
      if(direction==="up"||direction==="down")focusSetting(settingIndex+(direction==="down"?1:-1));
      else changeSetting(direction==="right"?1:-1);
    }
    return;
  }
  if(mode===null){
    if(!menuKeys.has(code))return;
    if(code==="Enter"&&onButton)return;
    event.preventDefault();
    if(["Escape",K.circle,K.l2,K.r2].includes(code)){mapExit();return;}
    if(code==="Enter"||code===K.cross){if(!event.repeat&&!matchUI.pointer.accept())openCard(current);return;}
    matchUI.pointer.hide();menuSelect(current+([K.right,K.down].includes(code)?1:-1),true);
  }else if(!paused&&isMatch(mode)&&started&&switchArrows.has(code)){
    event.preventDefault();switchKeys.add(code);return;
  }else if(!paused&&mode===3&&started&&[K.aimLeft,K.aimRight].includes(code)&&scrub?.kind!=="touch"){
    event.preventDefault();timeKeys.add(code);return;
  }else if(scrub){
    if(code==="Escape"){
      event.preventDefault();
      if(scrub.kind==="touch")endScrub(true);
      else if(!paused)openPause();
    }
    return;
  }else if(paused){
    if(code==="Escape"||code===K.circle){event.preventDefault();if(!pauseHelp.hidden)showPauseHelp(false);else resumePlay();return;}
    if(code===K.cross){event.preventDefault();if(!event.repeat)pauseChoices()[pauseIndex].click();return;}
    if(navigation[code]){
      event.preventDefault();
      selectPause(pauseIndex+(["right","down"].includes(navigation[code])?1:-1));
    }
  }else if(playKeys.has(code)){
    event.preventDefault();
    if(code==="Escape"){if(started)openPause();else menu();return;}
    if(previousOutcome&&code===K.cross){if(!event.repeat)startDrill();return;}
    if(guided&&!event.repeat&&(keyBits[code]&15))touchLatches.add(keyBits[code]);
    held.add(code);
  }
});
window.addEventListener("keyup",event=>{held.delete(event.code);timeKeys.delete(event.code);switchKeys.delete(event.code);});
function lostFocus(){
  engine?._football_lab_cancel_kick_charge?.();
  clearInputs();timeKeys.clear();padScrubReady=false;
  paintPower(0);
  if(scrub&&scrub.kind!=="touch")endScrub(true);
}
window.addEventListener("blur",lostFocus);
document.addEventListener("visibilitychange",()=>{if(document.hidden)lostFocus();});

function attachStick(element,channel){
  const update=event=>{
    const r=element.getBoundingClientRect();
    const x=(event.clientX-(r.left+r.width/2))/Math.max(1,r.width*.4);
    const y=(event.clientY-(r.top+r.height/2))/Math.max(1,r.height*.4);
    const mag=Math.max(1,Math.hypot(x,y));
    channel.x=axis(x/mag);channel.y=axis(y/mag);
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
attachStick(stick,touch);
for(const button of document.querySelectorAll(".touch-actions button")){
  const bit=Number(button.dataset.bit);
  button.addEventListener("pointerdown",event=>{
    event.preventDefault();button.setPointerCapture(event.pointerId);
    touchButtons.set(event.pointerId,bit);touchLatches.add(bit);button.classList.add("held");
  });
  for (const type of ["pointerup","pointercancel","lostpointercapture"])button.addEventListener(type,event=>{
    if(type==="pointercancel"&&touchButtons.has(event.pointerId))engine?._football_lab_cancel_kick_charge?.();
    touchButtons.delete(event.pointerId);
    if(![...touchButtons.values()].includes(bit))button.classList.remove("held");
  });
  button.addEventListener("click",event=>{if(event.detail===0)touchLatches.add(bit);});
}

for(const b of curveControls.querySelectorAll("[data-curve]")){
  const update=e=>{
    const rect=b.getBoundingClientRect();
    const drag=clamp(1-(e.clientY-rect.top)/Math.max(1,rect.height),0,1);
    const press=clamp(.24+.76*Math.max(drag,e.pressure>0&&e.pressure!==.5?e.pressure:0),.24,1);
    touchCurve.set(e.pointerId,{side:b.dataset.curve,press});
    b.style.setProperty("--press",press*100+"%");
  };
  b.addEventListener("pointerdown",e=>{
    if(!guided||paused||!started)return;
    e.preventDefault();b.setPointerCapture(e.pointerId);update(e);b.classList.add("held");
  });
  b.addEventListener("pointermove",e=>{if(touchCurve.has(e.pointerId))update(e);});
  for(const name of ["pointerup","pointercancel","lostpointercapture"])b.addEventListener(name,e=>{
    touchCurve.delete(e.pointerId);b.classList.remove("held");b.style.removeProperty("--press");
  });
}

function openPause(){
  if(paused||mode===null||isMatch(mode)&&matchUI.finished())return;
  if(isMatch(mode))matchUI.pause(true);
  if(!started){menu();return;}
  if(scrub)endScrub(true);
  matchUI.pointer.reset();
  paused=true;menuAudio.setEffectsActive?.(true);menuAudio.sound("confirm");pausePanel.hidden=false;pauseFormation.hidden=!isMatch(mode);
  $("#pause-exit").textContent=mode===8?"← TORNA AL CAMPIONATO":"← TORNA INDIETRO";
  document.body.dataset.paused="";
  engine._football_lab_input(0,0,0);engine._football_lab_setpiece_input?.(0,0);
  engine._football_lab_cancel_kick_charge?.();
  clearInputs();
  power.hidden=true;
  showPauseHelp(false);
}
function closePause(){
  matchUI.pointer.reset();
  if(paused)menuAudio.setEffectsActive?.(false);
  paused=false;pausePanel.hidden=true;delete document.body.dataset.paused;
}
function resumePlay(){
  if(isMatch(mode))matchUI.pause(false);
  if(!paused)return;
  if(scrub)endScrub(true);else engine?._football_lab_resume?.();
  closePause();clearInputs();crossReady=false;canvas.focus({preventScroll:true});
}
function paintPause(){
  pauseChoices().forEach((b,i)=>b.classList.toggle("is-current",pauseIndex===i));
}
function selectPause(i){
  const count=pauseChoices().length;
  pauseIndex=(i+count)%count;paintPause();
  pauseChoices()[pauseIndex].focus({preventScroll:true});
}

function beginScrub(kind){
  if(mode!==3||!started||scrub||engine?._football_lab_scrub_begin?.()!==1)return false;
  engine._football_lab_input(0,0,0);engine._football_lab_setpiece_input?.(0,0);clearInputs();
  scrub={offset:0,span:clamp(engine._football_lab_scrub_span?.()??0,0,300),carry:0,neutralAt:null,kind};
  const touch=kind==="touch";
  timeSlider.min=String(-scrub.span);
  timeline.hidden=false;timeline.toggleAttribute("data-touch",touch);scrubDone.hidden=!touch;
  document.body.dataset.scrubbing="";
  $("#scrub-hint").textContent=touch?"Scorri la linea, poi conferma il punto da cui ripartire.":
    kind==="keyboard"?"← / → per scorrere. Rilascia le frecce per ripartire.":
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
  const next=(i+controls.length)%controls.length;
  if(next!==settingIndex)menuAudio.sound("select");
  settingIndex=next;
  paintSettings();choiceFocus(controls[settingIndex]).focus({preventScroll:true});
}
function changeSetting(direction){
  const field=settingControls()[settingIndex];
  if(field.tagName!=="SELECT")return;
  if(stepChoice(field,direction))choiceFocus(field)?.focus({preventScroll:true});
}
function openSetup(){
  inSetup=true;setup.hidden=false;list.hidden=true;
  $("#setup-title").textContent=names.get(3);
  fillSelect(home,1,10,preferences.home);fillSelect(away,0,10,preferences.away);
  difficulty.value=String(preferences.difficulty);
  syncFootballChoices(setup);focusSetting(0);
}
function closeSetup(){
  menuAudio.sound("back");
  matchUI.pointer.reset();
  inSetup=false;setup.hidden=true;list.hidden=false;
  triggerReady=false;menuSelect(current,true);
}
function confirmSetup(){
  if(!inSetup)return;
  menuAudio.sound("confirm");
  preferences={home:Number(home.value),away:Number(away.value),difficulty:Number(difficulty.value)};
  void launch(3,preferences);
}
setup.addEventListener("focusin",event=>{
  const field=choiceFor(event.target)??event.target;
  const index=settingControls().indexOf(field);
  if(index>=0){settingIndex=index;paintSettings();}
});
$("#setup-next").addEventListener("click",confirmSetup);
$("#setup-return").addEventListener("click",closeSetup);

installFootballChoices($("#football"),kind=>menuAudio.sound(kind));
$("#football").addEventListener("click",event=>{
  const b=event.target.closest?.("button");
  if(!b||b.closest("[data-inline-choice]")||!b.closest("#match-setup,#master-league,#freekick-setup,#drill-setup,#pause-menu"))return;
  const id=b.id;
  const type=b.matches("#master-confirm-sell,.ml-action-danger,.is-destructive,[data-action=destructive]")?"destructive":/back|return|exit|resume/.test(id)?"back":
    b.matches(".match-shirt,[data-slot],.local-team-choice,[data-ground],.ml-tabs button")?"select":"confirm";
  menuAudio.sound(type);
},true);
requestAnimationFrame(frame);
