/** A small, continuously modulated contact/wind voice. Nothing plays in menus. */
export function createSportSound() {
  const tones = {
    trampolino:{hz:300,q:.66,gain:.032},
    "pattinaggio-libero":{hz:1800,q:.85,gain:.022},
    "skate-libero":{hz:720,q:1.75,gain:.023},
    arrampicata:{hz:1250,q:.91,gain:.032},
  };
  let context, filter, output, source, tone, level=0, last=-1, disposed=false;
  const settingKey="moonybaboon.micro.audio";
  let volume=.65;
  function readVolume() {
    try {
      const config=JSON.parse(localStorage.getItem(settingKey)||"null");
      volume=config?.muted?0:Number.isFinite(config?.volume)?Math.max(0,Math.min(1,config.volume)):.65;
    } catch {volume=.65;}
  }
  readVolume();
  function unlock(e) {
    if(!e.isTrusted||disposed)return;
    const AC=window.AudioContext||window.webkitAudioContext;
    if(!AC)return;
    try {
      if(!context) {
        context=new AC();
        const length=context.sampleRate*3;
        const buffer=context.createBuffer(1,length,context.sampleRate);
        const pcm=buffer.getChannelData(0);
        let seed=414241, slow=0;
        for(let i=0;i<length;i++){
          seed=(Math.imul(seed,1664525)+1013904223)|0;
          const noise=seed/2147483648;
          slow=slow*.86+noise*.14;
          pcm[i]=noise*.35+slow*.65;
        }
        source=context.createBufferSource();
        filter=context.createBiquadFilter();filter.type="bandpass";
        output=context.createGain();output.gain.value=0;
        source.buffer=buffer;source.loop=true;
        source.connect(filter);filter.connect(output);output.connect(context.destination);
        source.start();
      }
      if(context.state==="suspended")context.resume().catch(()=>{});
      last=-1;reconcile();
    } catch {}
  }
  function reconcile() {
    if(!output || !context || disposed)return;
    const v=tone?Math.min(1,Math.max(0,level))*volume:0;
    if(Math.abs(v-last)<.012&&v!==0)return;
    if(v===last)return;
    last=v;
    const now=context.currentTime;
    output.gain.setTargetAtTime(v*(tone?.gain||0),now,.125);
    if(tone){
      filter.Q.setTargetAtTime(tone.q,now,.12);
      filter.frequency.setTargetAtTime(tone.hz*(.75+v*.85),now,.12);
    }
  }
  function storage(e) {if(e.key===null||e.key===settingKey){readVolume();last=-1;reconcile();}}
  function hide(e){level=0;reconcile();if(!e.persisted){disposed=true;source?.stop();context?.close()?.catch(()=>{});}}
  const gesture=["pointerdown","pointerup","keydown"];
  for(const name of gesture)window.addEventListener(name,unlock,{capture:true,passive:true});
  window.addEventListener("pagehide",hide);
  window.addEventListener("storage",storage);
  return {
    select(id){tone=tones[id];level=0;last=-1;reconcile();},
    update(next){level=next;reconcile();},
  };
}
