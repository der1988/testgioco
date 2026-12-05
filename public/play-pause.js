import {exitActiveFullscreen} from "./fullscreen-escape.js?v=1";
const down=(pad,i)=>Boolean(pad?.buttons?.[i]?.pressed||(pad?.buttons?.[i]?.value??0)>.55);
const kbdGuide="Tastiera: WASD = analogico sinistro · Frecce = analogico destro · Q/E = L2/R2 · Z/C = L1/R1 · H/J/G/Y = ✕/○/□/△.";
const get=value=>typeof value==="function"?value():value;
export function mountPlayPause({active,title,controls,keyboard=kbdGuide,onPause,onResume,onRestart,onBack,openKey=true}) {
  const d=document;
  const css=new URL("./play-pause.css?v=1",import.meta.url).href;
  if(!d.querySelector("link[data-lab-pause]")){
    const link=d.createElement("link");link.rel="stylesheet";link.href=css;link.dataset.labPause="";d.head.append(link);
  }
  d.body.dataset.labPauseReady="";
  function el(tag,cls,copy){
    const node=d.createElement(tag);node.className=cls??"";node.textContent=copy??"";return node;
  }
  const action=(copy,fn)=>{
    const node=el("button","lab-pause-action",copy);node.type="button";node.addEventListener("click",fn);return node;
  };
  const toggleButton=action("Ⅱ",()=>open());
  toggleButton.className="lab-pause-toggle";toggleButton.hidden=true;
  toggleButton.title="Pausa (Start / Esc)";toggleButton.setAttribute("aria-label","Pausa (Start o Escape)");
  const shade=el("div","lab-pause-shade"), panel=el("section","lab-pause-panel");
  shade.hidden=true;panel.setAttribute("role","dialog");panel.setAttribute("aria-modal","true");panel.setAttribute("aria-labelledby","lab-pause-heading");
  const heading=el("h2","lab-pause-heading","Pausa"), kicker=el("p","lab-pause-kicker");heading.id="lab-pause-heading";
  const actions=el("div","lab-pause-actions"), help=el("div","lab-pause-help");
  const explanation=el("p","lab-pause-copy"), keys=el("p","lab-pause-keys");
  const helpBack=action("← Menu pausa",()=>section(false));
  help.append(explanation,keys,helpBack);help.hidden=true;
  const resume=action("▶ Riprendi",()=>close("resume"));
  const restart=action("↻ Ricomincia",()=>close("restart"));
  const guide=action("Comandi",()=>section(true));
  const back=action("← Torna indietro",()=>close("back"));
  actions.append(resume,restart,guide,back);panel.append(kicker,heading,actions,help);shade.append(panel);
  d.body.append(toggleButton,shade);
  let holder=null, previous=[], direction=0, latch=false;
  const options=()=>help.hidden?[resume,restart,guide,back]:[helpBack];
  function section(openHelp){
    actions.hidden=openHelp;help.hidden=!openHelp;
    heading.textContent=openHelp?"Comandi":"Pausa";
    if(openHelp){
      explanation.textContent=get(controls)||"Usa i comandi indicati per questo gioco.";
      keys.textContent=get(keyboard)||"";
      helpBack.focus({preventScroll:true});
    }else resume.focus({preventScroll:true});
  }
  function change(delta){
    const items=options(), at=items.indexOf(d.activeElement);
    items[(at+delta+items.length)%items.length].focus({preventScroll:true});
  }
  function open(){
    if(!get(active)||!shade.hidden)return false;
    holder=d.activeElement;shade.hidden=false;toggleButton.hidden=true;
    d.body.dataset.labPaused="";
    kicker.textContent=get(title)||"Moonybaboon LAB";
    section(false);onPause?.();return true;
  }
  function close(reason="resume"){
    if(shade.hidden)return;
    shade.hidden=true;delete d.body.dataset.labPaused;
    if(reason==="resume"){onResume?.();holder?.focus({preventScroll:true});}
    if(reason==="restart")onRestart?.();
    if(reason==="back")onBack?.();
    holder=null;
  }
  function toggle(){if(shade.hidden)return open();if(!help.hidden)section(false);else close();}
  window.addEventListener("keydown",e=>{
    if(exitActiveFullscreen(e))return;
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    if(shade.hidden){
      if(openKey&&e.code==="Escape"&&get(active)){
        e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)open();
      }
      return;
    }
    e.stopImmediatePropagation();
    if(e.code==="Enter"||e.code==="Space")return;
    if(e.code==="Tab"){e.preventDefault();change(e.shiftKey?-1:1);return;}
    e.preventDefault();
    if(e.code==="Escape"||e.code==="KeyJ"){if(!e.repeat)toggle();return;}
    if(e.code==="KeyH"){if(!e.repeat)d.activeElement?.click();return;}
    if(/^(Arrow|Key[WASD])/.test(e.code))change(/Left|Up|Key[WA]/.test(e.code)?-1:1);
  },true);
  function pad(gamepad){
    const start=down(gamepad,9), a=down(gamepad,0),b=down(gamepad,1);
    const prev=previous;previous=[start,a,b];
    const playing=Boolean(get(active));
    const visible=!shade.hidden;
    toggleButton.hidden=!playing||visible;
    if(!playing&&visible){close("none");return false;}
    if(start&&!prev[0]&&playing){
      latch=true;toggle();return true;
    }
    if(!shade.hidden){
      const x=gamepad?.axes?.[0]||0,y=gamepad?.axes?.[1]||0;
      const dpad=down(gamepad,13)||down(gamepad,15)?1:down(gamepad,12)||down(gamepad,14)?-1:0;
      const axis=Math.abs(x)>Math.abs(y)?x:y;
      const v=dpad||(Math.abs(axis)>.56?Math.sign(axis):0);
      if(v&&v!==direction)change(v);
      direction=v;
      if(a&&!prev[1]){latch=true;d.activeElement?.click();}
      else if(b&&!prev[2]){latch=true;toggle();}
      return true;
    }
    direction=0;
    if(latch){
      const held=start||a||b;
      if(!held)latch=false;
      return held;
    }
    return false;
  }
  return {open,close,pad,get paused(){return !shade.hidden;}};
}
