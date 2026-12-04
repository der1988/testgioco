export function createMatchAudio(){
  let ctx,bus,buffer,ambience,nextStep=0;
  const gain=(value)=>{const node=ctx.createGain();node.gain.value=value;return node;};
  function init(){
    try{
      const AC=globalThis.AudioContext||globalThis.webkitAudioContext;
      if(!AC)return;
      if(!ctx){
        ctx=new AC();bus=gain(.65);bus.connect(ctx.destination);
        buffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
        const pcm=buffer.getChannelData(0);let lo=0;
        for(let i=0;i<pcm.length;i++){lo=.62*lo+.38*(Math.random()*2-1);pcm[i]=lo;}
      }
      if(ctx.state==="suspended")void ctx.resume().catch(()=>{});
      if(!ambience){
        ambience=ctx.createBufferSource();ambience.buffer=buffer;ambience.loop=true;
        const filter=ctx.createBiquadFilter();filter.type="bandpass";filter.frequency.value=460;filter.Q.value=.49;
        const volume=gain(.046);ambience.connect(filter).connect(volume).connect(bus);ambience.start();
      }
    }catch{}
  }
  function stop(){
    if(!ambience)return;
    try{ambience.stop();}catch{} ambience=null;
  }
  function noise(freq,limit,length,level,lag=0){
    const time=ctx.currentTime+lag, source=ctx.createBufferSource(), filter=ctx.createBiquadFilter(), volume=gain(.0001);
    source.buffer=buffer;filter.type="bandpass";filter.frequency.value=freq;filter.Q.value=limit;
    volume.gain.exponentialRampToValueAtTime(level,time+.009);
    volume.gain.exponentialRampToValueAtTime(.0001,time+length);
    source.connect(filter).connect(volume).connect(bus);
    source.start(time,Math.random());source.stop(time+length);
  }
  function tone(a,b,length,level,lag=0){
    const t=ctx.currentTime+lag,s=ctx.createOscillator(),v=gain(.0001);
    s.frequency.setValueAtTime(a,t);s.frequency.exponentialRampToValueAtTime(b,t+length);
    v.gain.exponentialRampToValueAtTime(level,t+.012);
    v.gain.exponentialRampToValueAtTime(.0001,t+length);
    s.connect(v).connect(bus);s.start(t);s.stop(t+length);
  }
  function event(i){
    if(ctx?.state!=="running"||!ambience)return;
    if(i===0){tone(1910,2320,.18,.12);tone(2410,2050,.16,.043,.05);noise(2240,3,.12,.028);}
    else if(i===1){tone(121,46,.13,.12);noise(470,1.3,.12,.19);}
    else if(i===2){tone(601,559,.37,.11);tone(1374,1151,.27,.078);noise(2050,1.7,.1,.076);}
    else {noise(640,.65,.95,.32);noise(1180,.7,1.5,.22,.11);}
  }
  function step(power){
    if(ctx?.state!=="running"||!ambience||power<.35||ctx.currentTime<nextStep)return;
    nextStep=ctx.currentTime+.28-power*.12;
    noise(250+Math.random()*190,.8,.075,.038*power);
  }
  return {init,stop,event,step};
}
