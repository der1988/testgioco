// "Sabbia e sale": an original eight-bar soca/chiptune cue for Beach Volley.
const bpm=112, beat=60/bpm, bar=beat*4;
const chords=[
  [38,45,54,57,62], [35,42,50,54,59], [43,50,55,59,62], [45,52,55,61,64],
  [42,45,54,57,62], [43,50,55,59,62], [40,47,55,59,62], [45,52,55,61,64],
];
const melody=[
  [[.5,74],[1.25,76],[1.75,69],[2.5,71],[3,69, .48]],
  [[.25,66],[1,69],[1.5,71],[2.25,73],[3.25,74,.45]],
  [[.5,71],[1.25,74],[1.75,76],[2.75,78],[3.25,74]],
  [[.25,73],[1,69],[1.75,67],[2.5,69],[3.5,73]],
  [[0,78],[.75,76],[1.25,74],[2,69],[2.75,66],[3.25,69]],
  [[.5,71],[1.25,74],[1.75,79],[2.5,78],[3.25,74]],
  [[.25,76],[1,71],[1.5,67],[2.25,66],[3.25,67]],
  [[.5,69],[1.25,73],[2,76],[2.75,73],[3.5,69]],
];
const cycle=bar*chords.length;
const omega=2*Math.PI;
const hz=midi=>440*2**((midi-69)/12);
const key="moonybaboon.micro.audio";
const gestures=["pointerdown","pointerup","keydown","click"];

export function renderVolleyLoop(rate) {
  const song=new Float32Array(Math.round(cycle*rate));
  let seed=414;
  const noise=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return seed/2147483648;};
  function stamp(at,length,voice) {
    const start=Math.round(at*rate), count=Math.ceil(length*rate);
    for(let i=0;i<count;i++)song[(start+i)%song.length]+=voice(i/rate,length);
  }
  function tone(at,midi,length,gain,type) {
    const f=hz(midi);
    stamp(at,length,(t,d)=>{
      const s=omega*f*t;
      const envelope=Math.min(1,t/.005,(d-t)/.025)*Math.exp(-t*(type==="bass"?4.8:8.2));
      if(type==="bass")return gain*envelope*(.86*Math.sin(s)+.14*Math.sin(2*s));
      if(type==="keys")return gain*envelope*(.84*Math.sin(s)+.16*Math.sin(2*s));
      // Bell-like synth tail with a restrained pulse-colored attack.
      const pulse=.5*Math.sin(s)+.13*Math.sin(3*s)+.045*Math.sin(5*s);
      return gain*envelope*(pulse+.27*Math.sin(s*2.016)*Math.exp(-12*t)+.06*Math.sin(s*4.08)*Math.exp(-36*t));
    });
  }
  function drum(at,type,gain) {
    let last=0;
    const d=type==="kick"?.14:type==="rim"?.065:.048;
    stamp(at,d,t=>{
      const n=noise(), high=n-last;last=n;
      const a=Math.min(1,t/.002);
      if(type==="kick")return gain*a*Math.exp(-32*t)*Math.sin(omega*(49*t+2.7*(1-Math.exp(-41*t))));
      if(type==="rim")return gain*a*Math.exp(-75*t)*(.44*n+.56*Math.sin(omega*790*t));
      return gain*a*Math.exp(-106*t)*high;
    });
  }
  for(const [i,[root,fifth,...harmony]] of chords.entries()) {
    const start=i*bar;
    const at=n=>start+n*beat;
    for(const [division,n,len] of [[0,root,.62],[1.5,root+12,.35],[2.25,fifth,.32],[3,root,.39],[3.75,fifth,.19]])
      tone(at(division),n,beat*len,.32,"bass");
    for(const [idx,d] of [.75,1.5,2.75,3.5].entries())
      harmony.forEach((n,j)=>tone(at(d)+j*.009,n,beat*.33,idx%2?.054:.044,"keys"));
    for(const [d,n,len=.32] of melody[i]) {
      tone(at(d),n,beat*len,.46,"lead");
      tone(at(d)+beat*.37,n,beat*len,.072,"lead");
    }
    for(const d of [0,2.25])drum(at(d),"kick",.27);
    for(const d of [1,3])drum(at(d),"rim",.21);
    for(const [j,d] of [.5,1.25,1.75,2.5,3.25,3.75].entries())
      drum(at(d),"hat",j%2?.047:.079);
  }
  return song;
}

export function createVolleyMusic(page=document) {
  const view=page.defaultView;
  let active=false, allowed=false, offset=0, started=0, preference={};
  let context, output, buffer, source;
  const wanted=()=>active&&allowed&&!page.hidden&&!preference?.muted;
  function stop(){
    if(!source)return;
    const old=source;source=undefined;
    offset=(offset+context.currentTime-started)%buffer.duration;
    old.stop();
    old.disconnect();
  }
  function sync(){
    if(!wanted()){stop();return;}
    if(!context || context.state!=="running" || source)return;
    if(!buffer){
      const samples=renderVolleyLoop(context.sampleRate);
      buffer=context.createBuffer(1,samples.length,context.sampleRate);
      buffer.copyToChannel(samples,0);
    }
    source=context.createBufferSource();
    source.buffer=buffer;source.loop=true;source.connect(output);
    started=context.currentTime;source.start(started,offset);
  }
  function preferences(){
    try{preference=JSON.parse(view.localStorage.getItem(key)||"{}");}catch{preference={};}
    if(output)output.gain.value=.18*(Number.isFinite(preference?.volume)?Math.min(1,Math.max(0,preference.volume)):.65);
    sync();
  }
  function unlock(){
    allowed=true;
    if(!wanted())return;
    const Context=view.AudioContext||view.webkitAudioContext;
    if(!Context)return;
    try{
      if(!context){
        context=new Context();output=context.createGain();output.connect(context.destination);
        preferences();
      }
      if(context.state==="running")sync();
      else context.resume().then(sync,()=>{});
    }catch{}
  }
  function gesture(event){
    if(event.isTrusted&&!event.repeat)unlock();
  }
  // Bubble-phase clicks can see the game opened by that click.
  for(const event of gestures)view.addEventListener(event,gesture,{passive:true});
  page.addEventListener("visibilitychange",sync);
  view.addEventListener("storage",event=>{if(event.key===key||event.key===null)preferences();});
  view.addEventListener("pagehide",()=>{stop();});
  view.addEventListener("pageshow",sync);
  preferences();
  return {setActive(value){
    const wasActive=active;active=Boolean(value);
    if(wasActive&&!active){stop();offset=0;}
    if(active && (allowed || view.navigator?.userActivation?.hasBeenActive))unlock();
  },unlock};
}
