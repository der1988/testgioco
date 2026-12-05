export function createMatchPointer(cursor,popup,scope) {
  let x=0,y=0,active=false,hover=null,select=null;
  const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
  const menus="#drill-list,#master-league,#freekick-setup,#match-setup,#drill-setup,#pause-menu,#match-fulltime,#match-pointer-options";
  const isControl=(n)=>n&&scope.contains(n)&&!n.disabled&&n.getClientRects().length&&(n.closest(menus)||n.id==="setup-lab-return");
  function target(){
    const n=document.elementFromPoint(x,y)?.closest('button,a,select,input[type="range"],label');
    return n?.tagName==="LABEL"?n.querySelector('select,input[type="range"]'):n;
  }
  function mark(){
    const n=target();
    if(n===hover&&isControl(n))return;
    hover?.classList.remove("is-pointer-over");
    hover=isControl(n)?n:null;
    hover?.classList.add("is-pointer-over");
  }
  function dismiss(){
    const opened=Boolean(select), original=select;
    const restore=popup.contains(document.activeElement);
    select=null;popup.hidden=true;
    if(restore&&original?.getClientRects().length)original.focus({preventScroll:true});
    return opened;
  }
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
      if(select){
        const r=popup.getBoundingClientRect();
        if(x>=r.left-10&&x<=r.right+10&&(dy>.20&&y>=r.bottom-23&&y<=r.bottom+7||dy<-.20&&y<=r.top+23&&y>=r.top-7))
          popup.scrollTop+=dy*425*dt;
      }else{
        const list=document.elementFromPoint(x,y)?.closest(".ml-player-list");
        const rect=list?.getBoundingClientRect();
        if(rect&&(dy>.24&&y>rect.bottom-24||dy<-.24&&y<rect.top+24))list.scrollTop+=dy*425*dt;
        else if(dy>.24&&y>innerHeight-26||dy<-.24&&y<26)window.scrollBy(0,dy*470*dt);
      }
      cursor.style.transform="translate("+Math.round(x)+"px,"+Math.round(y)+"px)";
    }
    if(active)mark();
  }
  function menu(n,focus=false){
    if(n===select){dismiss();return;}
    select=n;popup.replaceChildren();
    for(const o of n.options){
      if(o.disabled)continue;
      const b=document.createElement("button");
      b.type="button";b.textContent=o.textContent;b.setAttribute("aria-current",String(o.selected));
      b.addEventListener("click",()=>{
        n.value=o.value;dismiss();n.dispatchEvent(new Event("change",{bubbles:true}));
      });
      popup.append(b);
    }
    const r=n.getBoundingClientRect();
    popup.style.width=Math.max(138,Math.min(innerWidth-10,Math.max(r.width,220)))+"px";
    popup.hidden=false;
    const preferred=popup.querySelector('[aria-current=true]')??popup.firstElementChild;
    const h=popup.offsetHeight;
    popup.style.left=clamp(r.left,4,innerWidth-popup.offsetWidth-5)+"px";
    popup.style.top=clamp(r.bottom+h+6<=innerHeight?r.bottom+3:r.top-h-3,4,Math.max(4,innerHeight-h-4))+"px";
    popup.scrollTop=Math.max(0,(preferred?.offsetTop??0)-h/3);
    if(focus)preferred?.focus({preventScroll:true});
  }
  function navigatePopup(delta){
    if(!select)return false;
    hide();
    const list=[...popup.children], i=Math.max(0,list.indexOf(document.activeElement));
    list[(i+delta+list.length)%list.length]?.focus({preventScroll:false});
    return true;
  }
  function accept(){
    if(!active){
      if(select){if(popup.contains(document.activeElement))document.activeElement.click(); return true;}
      return false;
    }
    const n=target();
    if(!isControl(n)){dismiss();return true;}
    if(n.tagName==="SELECT"){menu(n);mark();return true;}
    if(n.matches('input[type="range"]')){
      const r=n.getBoundingClientRect();
      const f=clamp((x-r.left)/r.width,0,1), min=+n.min, step=+n.step;
      n.value=String(min+step*Math.round(f*(+n.max-min)/step));
      n.focus({preventScroll:true});n.dispatchEvent(new Event("input",{bubbles:true}));return true;
    }
    if(!popup.contains(n))dismiss();
    n.focus({preventScroll:true});n.click();if(active)mark();return true;
  }
  scope.addEventListener("pointerdown",e=>{
    if(e.pointerType!=="")hide();
    if(!popup.contains(e.target))dismiss();
  });
  window.addEventListener("resize",reset);
  return {move,accept,reset,hide,dismiss,navigatePopup,open:n=>menu(n,true)};
}
