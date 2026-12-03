const $ = selector => document.querySelector(selector);
const cards = [...document.querySelectorAll(".drill-card")];
const names = new Map(cards.map(card=>[Number(card.dataset.mode),card.querySelector("strong").textContent]));
const list = $("#drill-list"), play = $("#drill-play"), setup = $("#drill-setup");
const settingsPanel=$("#setup-settings"), editor=$("#position-editor"), pitch=$("#editor-pitch");
const markers=$("#editor-markers"), pausePanel=$("#pause-menu");
const home=$("#setup-home"), away=$("#setup-away"), difficulty=$("#setup-difficulty");
const pauseChoices=[$("#pause-resume"),$("#pause-rewind"),$("#pause-exit")];
const canvas = $("#football-canvas");
const status = $("#engine-status"), outcome = $("#drill-outcome"), result = $("#drill-result");
const stick = $("#touch-move");
const clamp = (n,low,high) => Math.min(high,Math.max(low,n));
let current = 0, mode = null, version = 0, engine, enginePromise;
let seed = 0, started = false, previousOutcome = 0, playingConfig=null;
let setupMode=null, settingIndex=0, editorOpen=false, positions=[], playerIndex=0, grabbing=false, editorDrag=null;
let paused=false, pauseIndex=0, backSeconds=0, frameTime=0;
const preferences={3:{home:5,away:5,difficulty:1},4:{home:3,away:3,difficulty:1}};
let triggerReady = false, crossReady = false, previousPad = {cross:false,circle:false,options:false}, nextDirection = 0;
const held = new Set(), touchButtons = new Map(), touchLatches = new Set();
const touch = {id:null, x:0, y:0};
const keyBits = {KeyZ:1,KeyX:2,KeyC:4,KeyV:8,KeyQ:16,KeyE:32};
const playKeys = new Set([...Object.keys(keyBits),"ArrowLeft","ArrowRight","ArrowUp","ArrowDown",
  "KeyA","KeyD","KeyW","KeyS","Escape","KeyR","Enter","Space","KeyT"]);
const menuKeys = new Set(["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","KeyA","KeyD","KeyW","KeyS",
  "Escape","Enter","Space","KeyX","KeyZ"]);

function menuSelect(n,focus=false) {
  current=(n+cards.length)%cards.length;
  for (const [j,card] of cards.entries()){
    const active=j===current;
    card.tabIndex=active?0:-1; card.classList.toggle("is-current",active);
  }
  if(focus)cards[current].focus({preventScroll:true});
}
function mapExit() {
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
  held.clear(); touchButtons.clear(); touchLatches.clear();
  touch.id=null; touch.x=touch.y=0;
  stick.style.setProperty("--mx","0%");
  stick.style.setProperty("--my","0%");
  document.querySelectorAll(".touch-actions .held").forEach(button=>button.classList.remove("held"));
}
function halt() {
  started=false;
  engine?._football_lab_input(0,0,0);
  clearInputs();
}
function menu() {
  if(mode===null)return;
  version++;
  halt();
  mode=null; playingConfig=null; delete document.body.dataset.playing;
  closePause();
  list.hidden=false; play.hidden=true;
  previousOutcome=0;
  // Triggers held in active play never become a navigation shortcut until released.
  triggerReady=false;
  menuSelect(current,true);
}
function showOutcome(code) {
  previousOutcome=code;
  outcome.hidden=!code;
  result.textContent=code===1?"RETE. ESERCIZIO COMPLETATO":code===2?"AZIONE CHIUSA":"";
}
function startDrill() {
  if(mode===null||!engine)return;
  halt();closePause();
  if(playingConfig){
    if(typeof engine._football_lab_configure!=="function"){
      displayStatus("Configurazione non disponibile. Torna alla lista per riprovare.");return;
    }
    const {home,away,difficulty,layout}=playingConfig;
    engine._football_lab_configure(home,away,difficulty);
    if(layout)for(const player of layout)engine._football_lab_set_position(player.team,player.slot,player.x,player.y);
  }
  if(engine._football_lab_start(mode,seed)===0){
    displayStatus("Impossibile iniziare l’esercizio. Torna alla lista per riprovare.");
    return;
  }
  showOutcome(0);
  crossReady=false;
  started=true;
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
  menuSelect(cards.findIndex(card=>Number(card.dataset.mode)===n));
  mode=n; playingConfig=config; const thisVersion=++version;
  seed=(Date.now()^Math.imul(n+1,2654435761))>>>0;
  list.hidden=true;setup.hidden=true;setupMode=null;editorOpen=false;play.hidden=false;
  document.body.dataset.playing="";
  $("#drill-name").textContent=names.get(n);showOutcome(0);
  $("#pause-open").hidden=n<3;$("#drill-return").hidden=n>=3;
  $("#option-label").textContent=n>=3?"Pausa":"Esercizi";
  displayStatus("Apertura del campo…");
  $(n>=3?"#pause-open":"#drill-return").focus({preventScroll:true});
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
  for (const key of held)bits|=keyBits[key]??0;
  for (const bit of touchButtons.values())bits|=bit;
  for (const bit of touchLatches)bits|=bit;
  touchLatches.clear();
  for(const [buttonIndex,bit] of [[2,1],[0,2],[3,4],[1,8],[4,16],[5,32]])if(button(pad,buttonIndex)&&(buttonIndex!==0||crossReady))bits|=bit;
  engine._football_lab_input(previousOutcome?0:v.x/magnitude,previousOutcome?0:v.y/magnitude,previousOutcome?0:bits);
}
function frame(now) {
  requestAnimationFrame(frame);
  const elapsed=clamp((now-frameTime)/1000,0,.05);
  frameTime=now;
  const pad=gamepad(), moving=physical(pad);
  const currentPad={cross:button(pad,0),circle:button(pad,1),options:button(pad,9),
    previous:button(pad,4),next:button(pad,5),rewind:button(pad,6)};
  const trigger=currentPad.rewind||button(pad,7);
  const edges=Object.fromEntries(Object.keys(currentPad).map(key=>[key,currentPad[key]&&!previousPad[key]]));
  previousPad=currentPad;
  if(setupMode!==null){
    if(edges.circle){setupBack();return;}
    if(editorOpen){
      if(edges.options){confirmSetup();return;}
      if(edges.previous||edges.next)choosePlayer(playerIndex+(edges.next?1:-1),true);
      if(edges.cross)grabPlayer();
      if(grabbing)movePlayer(moving.x*elapsed*.47,moving.y*elapsed*.47);
      else {
        const d=menuDirection(now,moving);
        if(d)directionalPlayer(moving.x,moving.y);
      }
    }else{
      const d=menuDirection(now,moving);
      if(d){
        if(Math.abs(moving.y)>=Math.abs(moving.x))focusSetting(settingIndex+d);
        else changeSetting(d);
      }
      if(edges.options||edges.cross){
        if(edges.options||settingIndex===settingControls().length-1)confirmSetup();else focusSetting(settingIndex+1);
      }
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
  if(paused){
    if(edges.options||edges.circle){resumePlay();return;}
    const jump=menuDirection(now,moving);
    if(jump)selectPause(pauseIndex+jump);
    if(edges.cross)pauseChoices[pauseIndex].click();
    if(edges.rewind)rewindPlay();
    return;
  }
  if(edges.options){
    if(mode>=3&&started)openPause();else menu();
    return;
  }
  if(edges.rewind&&mode===3&&started){openPause();rewindPlay();return;}
  if(edges.cross&&previousOutcome){startDrill();return;}
  if(!started||!engine||document.hidden)return;
  try {
    feed(pad);
    engine._football_lab_frame();
    const code=engine._football_lab_outcome();
    if(mode<3&&(code===0||code===1||code===2)&&code!==previousOutcome)showOutcome(code);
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
  if(n>=3)openSetup(n);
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
pauseChoices[1].addEventListener("click",rewindPlay);
pauseChoices[2].addEventListener("click",menu);
for(const [i,item] of pauseChoices.entries())item.addEventListener("focus",()=>{pauseIndex=i;paintPause();});
window.addEventListener("keydown",event=>{
  const {code}=event;
  const onButton=event.target.closest?.("button,a");
  if(setupMode!==null){
    if(code==="Escape"){event.preventDefault();setupBack();return;}
    if(editorOpen){
      if(code==="Space"&&(!onButton||onButton.classList.contains("player-marker"))){event.preventDefault();if(!event.repeat)confirmSetup();return;}
      if(["KeyQ","KeyE"].includes(code)){event.preventDefault();choosePlayer(playerIndex+(code==="KeyE"?1:-1),true);return;}
      if(code==="Enter"&&!onButton){event.preventDefault();if(!event.repeat)grabPlayer();return;}
      if(code.startsWith("Arrow")){
        event.preventDefault();
        const x=Number(code==="ArrowRight")-Number(code==="ArrowLeft");
        const y=Number(code==="ArrowDown")-Number(code==="ArrowUp");
        if(grabbing)movePlayer(x*.018,y*.018);else directionalPlayer(x,y);
      }
    }else if(event.target.tagName!=="SELECT"&&["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(code)){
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
  }else if(paused){
    if(code==="Escape"){event.preventDefault();resumePlay();return;}
    if(code==="KeyT"){event.preventDefault();if(!event.repeat)rewindPlay();return;}
    if(code.startsWith("Arrow")){
      event.preventDefault();
      selectPause(pauseIndex+(["ArrowRight","ArrowDown"].includes(code)?1:-1));
    }
  }else if(playKeys.has(code)){
    if((code==="Enter"||code==="Space")&&onButton)return;
    if((code==="Enter"||code==="Space")&&!previousOutcome)return;
    event.preventDefault();
    if(code==="Escape"){if(mode>=3&&started)openPause();else menu();return;}
    if(code==="KeyT"&&mode===3&&started){if(!event.repeat){openPause();rewindPlay();}return;}
    if(code==="KeyR"||code==="Enter"||code==="Space"){if(!event.repeat)startDrill();return;}
    held.add(code);
  }
});
window.addEventListener("keyup",event=>held.delete(event.code));
window.addEventListener("blur",clearInputs);
document.addEventListener("visibilitychange",()=>{if(document.hidden)clearInputs();});

function updateStick(event){
  const r=stick.getBoundingClientRect();
  const x=(event.clientX-(r.left+r.width/2))/Math.max(1,r.width*.4);
  const y=(event.clientY-(r.top+r.height/2))/Math.max(1,r.height*.4);
  const mag=Math.max(1,Math.hypot(x,y));
  touch.x=axis(x/mag); touch.y=axis(y/mag);
  stick.style.setProperty("--mx",touch.x*100+"%");
  stick.style.setProperty("--my",touch.y*100+"%");
}
stick.addEventListener("pointerdown",event=>{
  if(touch.id!==null)return;
  event.preventDefault();touch.id=event.pointerId;stick.setPointerCapture(event.pointerId);updateStick(event);
});
stick.addEventListener("pointermove",event=>{if(event.pointerId===touch.id)updateStick(event);});
for(const type of ["pointerup","pointercancel","lostpointercapture"])stick.addEventListener(type,event=>{
  if(event.pointerId!==touch.id)return;
  touch.id=null;touch.x=touch.y=0;
  stick.style.setProperty("--mx","0%");stick.style.setProperty("--my","0%");
});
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

function preview(card,layout) {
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
  const sprites=[
    [[56,35,0],[92,31,1]],
    [[49,37,0],[70,21,0],[76,37,1],[93,31,1]],
    [[45,30,0],[63,31,1],[54,41,0],[94,31,1]],
    [[25,21,0],[35,37,0],[52,27,0],[74,17,1],[59,43,1],[92,31,1]],
    [[23,30,0],[45,17,0],[45,42,0],[71,24,1],[71,36,1],[92,31,1]],
  ][layout];
  const actions=[[[59,34],[81,29],[90,25]],[[52,35],[69,25],[79,32]],[[46,31],[51,34],[58,34]],[[36,37],[51,26],[69,18]],[[28,30],[54,30],[73,45]]][layout];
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
  const [x,y]=layout===2?[60,35]:[60,36];
  px(x,y,2,2,"#e5d6ac"); px(x+1,y+1,1,1,"#897a5e");
  line(1,58,107,58,"#6e8264");line(2,2,15,2,"#8b9b77");
}
for(const card of cards)preview(card,Number(card.dataset.mode));
paintPitch();
requestAnimationFrame(frame);

function openPause(){
  if(paused||mode===null||mode<3)return;
  if(!started){menu();return;}
  paused=true;backSeconds=0;pausePanel.hidden=false;
  document.body.dataset.paused="";
  engine._football_lab_input(0,0,0);clearInputs();
  selectPause(0);
}
function closePause(){
  paused=false;backSeconds=0;pausePanel.hidden=true;delete document.body.dataset.paused;
}
function resumePlay(){
  if(!paused)return;
  engine?._football_lab_resume?.();
  closePause();clearInputs();crossReady=false;canvas.focus({preventScroll:true});
}
function availableRewind(){
  return mode===3?Math.max(0,Math.min(5-backSeconds/2,engine?._football_lab_rewind_available?.()??0)):0;
}
function paintPause(){
  pauseChoices[1].hidden=mode!==3;
  const available=availableRewind();
  pauseChoices[1].disabled=available===0;
  $("#rewind-status").textContent=mode!==3?"":
    backSeconds?backSeconds+" s indietro"+(available?" · "+(2*available)+" s ancora disponibili":""):
      available?2*available+" s di riavvolgimento disponibili":"Non c’è ancora abbastanza azione da riavvolgere.";
  pauseChoices.forEach((b,i)=>b.classList.toggle("is-current",pauseIndex===i));
}
function selectPause(i){
  paintPause();
  const n=pauseChoices.length,dir=i<pauseIndex?-1:1;
  let k=(i+n)%n;
  while(pauseChoices[k].disabled||pauseChoices[k].hidden)k=(k+n+dir)%n;
  pauseIndex=k;paintPause();pauseChoices[k].focus({preventScroll:true});
}
function rewindPlay(){
  if(!paused||availableRewind()<1)return;
  if(engine._football_lab_rewind()===1)backSeconds+=2;
  paintPause();
  if(pauseChoices[pauseIndex].disabled)selectPause(0);
}

function fillSelect(select,min,max,value){
  select.replaceChildren(...Array.from({length:max-min+1},(_,i)=>new Option(String(min+i),String(min+i))));
  select.value=String(clamp(value,min,max));
}
function settingControls(){
  return setupMode===3?[home,away,difficulty,$("#setup-next")]:[home,away,$("#setup-next")];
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
function openSetup(n){
  setupMode=n;editorOpen=false;setup.hidden=false;
  settingsPanel.hidden=false;editor.hidden=true;list.hidden=true;
  $("#setup-title").textContent=names.get(n);
  $("#row-difficulty").hidden=n!==3;
  $("#setup-next").textContent=n===3?"▶ ENTRA IN CAMPO":"POSIZIONA I GIOCATORI →";
  const values=preferences[n];
  fillSelect(home,1,n===3?10:5,values.home);
  fillSelect(away,n===3?0:1,n===3?10:5,values.away);
  difficulty.value=String(values.difficulty);
  positions=[];
  focusSetting(0);
}
function closeSetup(){
  setupMode=null;editorOpen=false;setup.hidden=true;list.hidden=false;
  triggerReady=false;menuSelect(current,true);
}
function setupBack(){
  if(!editorOpen){closeSetup();return;}
  editorOpen=false;editor.hidden=true;settingsPanel.hidden=false;focusSetting(settingControls().length-1);
}
function config(){
  return {home:Number(home.value),away:Number(away.value),difficulty:Number(difficulty.value)};
}
function confirmSetup(){
  if(setupMode===null)return;
  const chosen=setupMode,setting=config();
  preferences[chosen]=setting;
  if(chosen===4&&!editorOpen){
    if(positions.length!==setting.home+setting.away||positions.some(player=>player.slot>=(player.team?setting.away:setting.home))){
      positions=defaults(setting.home,setting.away);
    }
    editorOpen=true;settingsPanel.hidden=true;editor.hidden=false;
    grabbing=false;editorDrag=null;renderPlayers();choosePlayer(0,true);
  }else void launch(chosen,{...setting,layout:chosen===4?positions.map(player=>({...player})):null});
}
[home,away,difficulty,$("#setup-next")].forEach(field=>field.addEventListener("focus",()=>{
  settingIndex=settingControls().indexOf(field);paintSettings();
}));
$("#setup-next").addEventListener("click",confirmSetup);
$("#setup-return").addEventListener("click",closeSetup);
$("#editor-back").addEventListener("click",setupBack);
$("#editor-start").addEventListener("click",confirmSetup);
$("#editor-defaults").addEventListener("click",()=>{
  positions=defaults(Number(home.value),Number(away.value));
  grabbing=false;renderPlayers();choosePlayer(0,true);
});
function defaults(red,blue){
  return [red,blue].flatMap((n,team)=>Array.from({length:n},(_,slot)=>({
    team,slot,x:(slot+1)/(n+1),y:(team?.64:.28)+(slot%2)*.08,
  })));
}
function paintPitch(){
  const g=pitch.querySelector("canvas").getContext("2d");
  if(!g)return;
  g.imageSmoothingEnabled=false;
  const r=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
  const chalk="#bbcfab";
  r(0,0,280,350,"#3d5845");
  for(let i=0;i<10;i++)r(8,12+i*32,264,32,i%2?"#628353":"#6c8c59");
  const box=(x,y,w,h)=>{
    r(x,y,w,2,chalk);r(x,y+h-2,w,2,chalk);r(x,y,2,h,chalk);r(x+w-2,y,2,h,chalk);
  };
  box(8,12,264,326);r(8,174,264,2,chalk);r(138,173,4,4,chalk);
  for(let a=0;a<6.284;a+=.029)r(Math.round(140+Math.cos(a)*25),Math.round(175+Math.sin(a)*25),2,2,chalk);
  for(const [top,area,small] of [[12,64,28],[338,-64,-28]]){
    box(62,Math.min(top,top+area),156,Math.abs(area));
    box(102,Math.min(top,top+small),76,Math.abs(small));
    box(115,top===12?4:338,50,8);
  }
}
function syncPlayerLocation(node,p){
  node.style.left=((8+p.x*264)/280*100)+"%";node.style.top=((12+p.y*326)/350*100)+"%";
}
function renderPlayers(){
  markers.replaceChildren(...positions.map((player,index)=>{
    const node=document.createElement("button");
    const color=player.team?"Blu":"Rosso";
    node.type="button";node.className="player-marker "+(player.team?"away":"home");
    node.textContent=String(player.slot+1);node.setAttribute("aria-label",color+" "+(player.slot+1));
    syncPlayerLocation(node,player);
    node.addEventListener("focus",()=>choosePlayer(index,false));
    node.addEventListener("click",event=>{if(event.detail===0)grabPlayer();});
    node.addEventListener("pointerdown",event=>{
      event.preventDefault();choosePlayer(index,true);editorDrag={id:event.pointerId,index,moved:false};
      node.setPointerCapture(event.pointerId);
    });
    node.addEventListener("pointermove",event=>{
      if(editorDrag?.id===event.pointerId){editorDrag.moved=true;placePlayer(event.clientX,event.clientY);}
    });
    for(const ev of ["pointerup","pointercancel","lostpointercapture"])node.addEventListener(ev,event=>{
      if(editorDrag?.id===event.pointerId){editorDrag=null;grabbing=false;paintSelection();}
    });
    return node;
  }));
}
function paintSelection(){
  [...markers.children].forEach((node,i)=>{
    node.setAttribute("aria-pressed",String(i===playerIndex));
    node.classList.toggle("is-held",i===playerIndex&&grabbing);
  });
  const p=positions[playerIndex];
  if(p)$("#editor-status").textContent=
    (p.team?"BLU ":"ROSSO ")+(p.slot+1)+(grabbing?" · IN SPOSTAMENTO":" · SELEZIONATO");
}
function choosePlayer(i,focus){
  const n=positions.length;
  if(!n)return;
  const next=(i+n)%n;
  if(next!==playerIndex)grabbing=false;
  playerIndex=next;paintSelection();
  if(focus)markers.children[playerIndex]?.focus({preventScroll:true});
}
function grabPlayer(){
  grabbing=!grabbing;paintSelection();
}
function movePlayer(dx,dy){
  const p=positions[playerIndex];
  if(!p||(!dx&&!dy))return;
  p.x=clamp(p.x+dx,.04,.96);p.y=clamp(p.y+dy,.04,.96);
  syncPlayerLocation(markers.children[playerIndex],p);
}
function placePlayer(x,y){
  const p=positions[playerIndex], rect=pitch.getBoundingClientRect();
  if(!p||!rect.width||!rect.height)return;
  p.x=clamp(((x-rect.left)/rect.width*280-8)/264,.04,.96);
  p.y=clamp(((y-rect.top)/rect.height*350-12)/326,.04,.96);
  syncPlayerLocation(markers.children[playerIndex],p);
}
pitch.addEventListener("pointerdown",event=>{
  if(event.target.closest(".player-marker"))return;
  event.preventDefault();placePlayer(event.clientX,event.clientY);
  markers.children[playerIndex]?.focus({preventScroll:true});
});
function directionalPlayer(x,y){
  const p=positions[playerIndex];
  if(!p)return;
  let index=-1,value=Infinity;
  positions.forEach((q,i)=>{
    if(i===playerIndex)return;
    const dx=q.x-p.x,dy=q.y-p.y,m=Math.hypot(dx,dy),dot=(dx*x+dy*y)/(m*Math.hypot(x,y));
    if(dot>.24&&m/(dot*dot)<value){index=i;value=m/(dot*dot);}
  });
  if(index>=0)choosePlayer(index,true);
}
