export function createMatchPointer(cursor,popup,scope) {
  let x=0,y=0,active=false,hover=null,select=null;
  const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
  const isControl=(n)=>n&&scope.contains(n)&&!n.disabled;
  function target(){
    const n=document.elementFromPoint(x,y)?.closest('button,select,input[type="range"],label');
    return n?.tagName==="LABEL"?n.querySelector('select,input[type="range"]'):n;
  }
  function mark(){
    const n=target();
    if(n===hover)return;
    hover?.classList.remove("is-pointer-over");
    hover=isControl(n)?n:null;
    hover?.classList.add("is-pointer-over");
  }
  function dismiss(){
    const opened=Boolean(select);
    select=null;popup.hidden=true;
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
    if(len>.18){
      if(!active){
        const focused=document.activeElement?.getBoundingClientRect();
        x=focused?.width?focused.left+focused.width/2:innerWidth*.5;
        y=focused?.height?focused.top+focused.height/2:innerHeight*.45;
      }
      active=true;cursor.removeAttribute("hidden");
      const speed=(.38+.62*len)*580*dt;
      x=clamp(x+dx*speed,3,innerWidth-5);y=clamp(y+dy*speed,3,innerHeight-5);
      if(dy>.24&&y>innerHeight-33||dy<-.24&&y<33){
        if(select)popup.scrollTop+=dy*492*dt;
        else window.scrollBy(0,dy*470*dt);
      }else if(select){
        const r=popup.getBoundingClientRect();
        if(x>=r.left&&x<=r.right&&(dy>.24&&y>=r.bottom-19&&y<=r.bottom||dy<-.24&&y<=r.top+19&&y>=r.top))
          popup.scrollTop+=dy*375*dt;
      }
      cursor.style.transform="translate("+Math.round(x)+"px,"+Math.round(y)+"px)";
    }
    if(active)mark();
  }
  function menu(n){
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
    popup.hidden=false;popup.scrollTop=0;
    const r=n.getBoundingClientRect(), h=popup.offsetHeight;
    popup.style.left=clamp(r.left,4,innerWidth-popup.offsetWidth-5)+"px";
    popup.style.top=(r.bottom+h+6<=innerHeight?r.bottom+3:Math.max(4,r.top-h-3))+"px";
  }
  function accept(){
    if(!active)return false;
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
    n.focus({preventScroll:true});n.click();mark();return true;
  }
  scope.addEventListener("pointerdown",e=>{
    if(e.pointerType!=="")hide();
    if(!popup.contains(e.target))dismiss();
  });
  return {move,accept,reset,hide,dismiss};
}
