const $ = selector => document.querySelector(selector);
const cards = [...document.querySelectorAll(".drill-card")];
const names = cards.map(card => card.querySelector("strong").textContent);
const list = $("#drill-list"), play = $("#drill-play");
const canvas = $("#football-canvas");
const status = $("#engine-status"), outcome = $("#drill-outcome"), result = $("#drill-result");
const stick = $("#touch-move");
const clamp = (n,low,high) => Math.min(high,Math.max(low,n));
let current = 0, mode = null, version = 0, engine, enginePromise;
let seed = 0, started = false, previousOutcome = 0;
let triggerReady = false, crossReady = false, previousPad = {cross:false,circle:false,options:false}, nextDirection = 0;
const held = new Set(), touchButtons = new Map(), touchLatches = new Set();
const touch = {id:null, x:0, y:0};
const keyBits = {KeyZ:1,KeyX:2,KeyC:4,KeyV:8,KeyQ:16,KeyE:32};
const playKeys = new Set([...Object.keys(keyBits),"ArrowLeft","ArrowRight","ArrowUp","ArrowDown",
  "KeyA","KeyD","KeyW","KeyS","Escape","KeyR","Enter"]);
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
  mode=null; delete document.body.dataset.playing;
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
  halt();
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
async function launch(n) {
  if(mode!==null||!Number.isInteger(n)||n<0||n>=cards.length)return;
  menuSelect(n); mode=n; const thisVersion=++version;
  seed=(Date.now()^Math.imul(n+1,2654435761))>>>0;
  list.hidden=true; play.hidden=false;
  document.body.dataset.playing="";
  $("#drill-name").textContent=names[n];showOutcome(0);
  displayStatus("Apertura del campo…");
  $("#drill-return").focus({preventScroll:true});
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
  const pad=gamepad(), moving=physical(pad);
  const currentPad={cross:button(pad,0),circle:button(pad,1),options:button(pad,9)};
  const trigger=button(pad,6)||button(pad,7);
  const edges=Object.fromEntries(Object.keys(currentPad).map(key=>[key,currentPad[key]&&!previousPad[key]]));
  previousPad=currentPad;
  if(mode===null){
    if(pad&&!trigger)triggerReady=true;
    if((pad&&trigger&&triggerReady)||edges.circle){
      triggerReady=false;mapExit();return;
    }
    const a=Math.abs(moving.x)>=Math.abs(moving.y)?moving.x:moving.y;
    if(Math.abs(a)>.58){
      if(now>=nextDirection){menuSelect(current+Math.sign(a),true);nextDirection=now+(nextDirection?175:300);}
    } else nextDirection=0;
    if(edges.cross)void launch(current);
    return;
  }
  if(!currentPad.cross)crossReady=true;
  if(edges.options){menu();return;}
  if(edges.cross&&previousOutcome){startDrill();return;}
  if(!started||!engine||document.hidden)return;
  try {
    feed(pad);
    engine._football_lab_frame();
    const code=engine._football_lab_outcome();
    if((code===0||code===1||code===2)&&code!==previousOutcome)showOutcome(code);
  } catch (error) {
    started=false;
    displayStatus("Campo interrotto. Ricarica la pagina per riprovare.");
    console.warn("Football frame:",error);
  }
}

for(const [i,card] of cards.entries()){
  card.addEventListener("focus",()=>menuSelect(i));
  card.addEventListener("click",()=>void launch(i));
}
$("#lab-return").addEventListener("click",event=>{event.preventDefault();mapExit();});
$("#drill-return").addEventListener("click",menu);
$("#drill-reset").addEventListener("click",startDrill);
$("#result-reset").addEventListener("click",startDrill);
window.addEventListener("keydown",event=>{
  const {code}=event;
  if(mode===null){
    if(!menuKeys.has(code))return;
    // Leave focused native buttons and links usable by Enter and Space.
    if((code==="Enter"||code==="Space")&&event.target.closest?.("button,a"))return;
    event.preventDefault();
    if(code==="Escape"){mapExit();return;}
    if(["Enter","Space","KeyX","KeyZ"].includes(code)){if(!event.repeat)void launch(current);return;}
    menuSelect(current+(["ArrowRight","ArrowDown","KeyD","KeyS"].includes(code)?1:-1),true);
  }else if(playKeys.has(code)){
    if(code==="Enter"&&!previousOutcome)return;
    event.preventDefault();
    if(code==="Escape"){menu();return;}
    if(code==="KeyR"||code==="Enter"){if(!event.repeat)startDrill();return;}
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
  ][layout];
  const actions=[[[59,34],[81,29],[90,25]],[[52,35],[69,25],[79,32]],[[46,31],[51,34],[58,34]]][layout];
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
cards.forEach(preview);
requestAnimationFrame(frame);
