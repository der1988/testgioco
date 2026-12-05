const settingKey="moonybaboon.micro.audio";
const gestures=["pointerdown","pointerup","keydown","click"];

export function createBeachMenuMusic(page=document){
  const view=page.defaultView, track=page.createElement("audio");
  track.src=new URL("./king-of-the-beach.mp3",import.meta.url).href;
  track.loop=true;
  track.preload="metadata";
  track.hidden=true;
  track.setAttribute("aria-hidden","true");
  track.dataset.beachMenuMusic="";
  page.body.append(track);
  let active=false,away=false,disposed=false,silent=false,attempted=false;
  const wanted=()=>active&&!away&&!disposed&&!page.hidden&&!silent;
  function guard(){
    if(!wanted()&&!track.paused)track.pause();
  }
  function sync(force=false){
    if(!wanted()){
      // Cancel pending playback too (e.g. a match starts while media buffers).
      if(attempted||!track.paused)track.pause();
      attempted=false;
      return;
    }
    if(!track.paused||!force&&attempted)return;
    attempted=true;
    try{Promise.resolve(track.play()).then(guard,()=>{});}catch{}
  }
  function preference(){
    let settings;
    try{settings=JSON.parse(view.localStorage.getItem(settingKey)||"null");}catch{}
    const volume=Number.isFinite(settings?.volume)?Math.max(0,Math.min(1,settings.volume)):.65;
    silent=Boolean(settings?.muted)||volume===0;
    track.volume=.32*volume;
    track.muted=silent;
    sync();
  }
  const gesture=e=>{if(e.isTrusted&&!e.repeat)sync(true);};
  const storage=e=>{if(e.key===settingKey||e.key===null)preference();};
  const visibility=()=>sync();
  const hide=e=>{
    away=true;sync();
    if(!e.persisted)dispose();
  };
  const show=()=>{
    away=false;preference();
  };
  function dispose(){
    disposed=true;sync();
    for(const kind of gestures)view.removeEventListener(kind,gesture,true);
    view.removeEventListener("storage",storage);
    view.removeEventListener("pagehide",hide);
    view.removeEventListener("pageshow",show);
    page.removeEventListener("visibilitychange",visibility);
    track.removeEventListener("play",guard);
    track.removeEventListener("playing",guard);
    track.remove();
  }
  for(const kind of gestures)view.addEventListener(kind,gesture,{capture:true,passive:true});
  view.addEventListener("storage",storage);
  view.addEventListener("pagehide",hide);
  view.addEventListener("pageshow",show);
  page.addEventListener("visibilitychange",visibility);
  track.addEventListener("play",guard);
  track.addEventListener("playing",guard);
  preference();
  return {setActive(value){active=Boolean(value);sync();}};
}
