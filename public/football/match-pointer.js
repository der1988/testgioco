import {choiceFocus} from "./menu-choices.js?v=pixel1";
export function createMatchPointer(cursor,_popup,scope) {
  let x=0,y=0,active=false,hover=null;
  const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
  const menus="#drill-list,#master-league,#freekick-setup,#match-setup,#drill-setup,#pause-menu,#match-fulltime,#match-pointer-options";
  const isControl=(n)=>n&&scope.contains(n)&&!n.disabled&&n.getClientRects().length&&(n.closest(menus)||n.id==="setup-lab-return");
  function target(){
    const n=document.elementFromPoint(x,y)?.closest('button,a,select,input[type="range"],label');
    return n?.tagName==="LABEL"?choiceFocus(n.querySelector('select,input[type="range"]')):n;
  }
  function mark(){
    const n=target();
    if(n===hover&&isControl(n))return;
    hover?.classList.remove("is-pointer-over");
    hover=isControl(n)?n:null;
    hover?.classList.add("is-pointer-over");
  }
  const dismiss=()=>false; // Choice widgets are inline: there is no popup to close.
  function hide(){
    active=false;cursor.setAttribute("hidden","");
    hover?.classList.remove("is-pointer-over");hover=null;
  }
  function reset(){
    hide();dismiss();
  }
  function move(dx,dy,dt){
    const len=Math.min(1,Math.hypot(dx,dy));
    if(len>.16){
      if(!active){
        const focused=document.activeElement?.getBoundingClientRect();
        x=focused?.width?focused.left+focused.width/2:innerWidth*.5;
        y=focused?.height?focused.top+focused.height/2:innerHeight*.45;
      }
      active=true;cursor.removeAttribute("hidden");
      const speed=(98+len**1.7*530)*dt;
      x=clamp(x+dx/len*speed,2,innerWidth-3);y=clamp(y+dy/len*speed,2,innerHeight-3);
      const list=document.elementFromPoint(x,y)?.closest(".ml-player-list");
      const rect=list?.getBoundingClientRect();
      if(rect&&(dy>.24&&y>rect.bottom-24||dy<-.24&&y<rect.top+24))list.scrollTop+=dy*425*dt;
      else if(dy>.24&&y>innerHeight-26||dy<-.24&&y<26)window.scrollBy(0,dy*470*dt);
      cursor.style.transform="translate("+Math.round(x)+"px,"+Math.round(y)+"px)";
    }
    if(active)mark();
  }
  function accept(){
    if(!active)return false;
    const n=target();
    if(!isControl(n))return true;
    if(n.matches('input[type="range"]')){
      const r=n.getBoundingClientRect();
      const f=clamp((x-r.left)/r.width,0,1), min=+n.min, step=+n.step;
      n.value=String(min+step*Math.round(f*(+n.max-min)/step));
      n.focus({preventScroll:true});n.dispatchEvent(new Event("input",{bubbles:true}));return true;
    }
    n.focus({preventScroll:true});n.click();if(active)mark();return true;
  }
  scope.addEventListener("pointerdown",e=>{
    if(e.pointerType!=="")hide();
  });
  window.addEventListener("resize",reset);
  return {move,accept,reset,hide,dismiss,navigatePopup:()=>false};
}
