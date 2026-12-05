type PrefixedDocument = Document & {
  webkitFullscreenEnabled?: boolean;
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => void | Promise<void>;
};
type PrefixedElement = HTMLElement & {webkitRequestFullscreen?: () => void | Promise<void>};

export function labIsFullscreen() {
  const page=document as PrefixedDocument;
  return Boolean(page.fullscreenElement??page.webkitFullscreenElement);
}

export function mountLabFullscreen(button:HTMLButtonElement,status:HTMLElement) {
  const page=button.ownerDocument as PrefixedDocument;
  const root=page.documentElement as PrefixedElement;
  const standard=page.fullscreenEnabled&&typeof root.requestFullscreen==="function"&&typeof page.exitFullscreen==="function";
  const prefixed=page.webkitFullscreenEnabled&&typeof root.webkitRequestFullscreen==="function"&&typeof page.webkitExitFullscreen==="function";
  if(!standard&&!prefixed)return;

  const active=()=>Boolean(standard?page.fullscreenElement:page.webkitFullscreenElement);
  function paint() {
    const on=active();
    button.setAttribute("aria-pressed",String(on));
    button.title=on?"Esci dallo schermo intero":"Entra a schermo intero";
  }
  let waiting=false;
  async function toggle() {
    if(waiting)return;
    waiting=true;
    status.textContent="";
    try {
      if(standard){
        if(active())await page.exitFullscreen();
        else await root.requestFullscreen();
      }else if(active())await page.webkitExitFullscreen!();
      else await root.webkitRequestFullscreen!();
    }catch{
      status.textContent="Il browser non ha consentito lo schermo intero.";
    }finally{
      waiting=false;
      paint();
    }
  }
  page.addEventListener("fullscreenchange",paint);
  page.addEventListener("webkitfullscreenchange",paint);
  page.addEventListener("webkitfullscreenerror",()=>{status.textContent="Il browser non ha consentito lo schermo intero.";paint();});
  button.addEventListener("click",()=>void toggle());
  page.defaultView?.addEventListener("keydown",event=>{
    if(event.code!=="Escape"||!active()||event.altKey||event.metaKey||event.ctrlKey)return;
    event.preventDefault();event.stopImmediatePropagation();void toggle();
  },true);
  paint();
  button.hidden=false;
}
