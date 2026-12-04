export function createVehicleAudio(){
  let c, master, pulse, low, wash, exhaust, engine, surf, closed=false;
  function branch(source,filter){
    const node=c.createGain();node.gain.value=0;
    source.connect(filter??node);
    if(filter)filter.connect(node);
    node.connect(master);source.start();
    return node.gain;
  }
  function osc(type,hz){
    const o=c.createOscillator();o.type=type;o.frequency.value=hz;return o;
  }
  function unlock(){
    if(closed)return;
    try{
      if(!c){
        const Audio=globalThis.AudioContext??globalThis.webkitAudioContext;
        if(!Audio)return;
        c=new Audio();master=c.createGain();master.gain.value=0;master.connect(c.destination);
        const b=c.createBuffer(1,c.sampleRate*2,c.sampleRate);
        const samples=b.getChannelData(0);
        let seed=83241, prev=0;
        for(let i=0;i<samples.length;i++){
          seed=Math.imul(seed,1664525)+1013904223>>>0;
          const n=seed/2147483648-1;prev=.8*prev+.2*n;
          samples[i]=.6*prev+.4*n;
        }
        low=osc("sine",38);pulse=osc("triangle",83);
        wash=c.createBufferSource();wash.buffer=b;wash.loop=true;
        const fl=c.createBiquadFilter();fl.type="lowpass";fl.frequency.value=160;
        engine=branch(low);exhaust=branch(pulse,fl);
        surf=c.createBiquadFilter();surf.type="bandpass";surf.Q.value=.74;
        wash=branch(wash,surf);
      }
      if(c.state!=="running")void c.resume()?.catch(()=>{});
    }catch{}
  }
  function target(p,n,rate=.07){p?.setTargetAtTime(n,c.currentTime,rate);}
  function update(g){
    if(c?.state!=="running"||!master||!wash)return;
    const s=g.state, speed=Math.hypot(s.vx,s.vy), load=Math.abs(s.power), heli=g.mode.key==="elicottero", boat=g.mode.key==="motoscafo";
    const flap=heli?(.81+.19*Math.sin(c.currentTime*25)):1;
    target(master.gain,.69);
    target(low.frequency,heli?23*s.rotor:boat?33+42*load+speed*.16:29+speed*.45+36*load);
    target(pulse.frequency,heli?49*s.rotor:boat?56+speed*.46+31*load:61+speed+53*load);
    target(engine,heli?.049*flap:.028+.025*load);
    target(exhaust,heli?(.038+.029*load)*flap:.022+.044*load);
    target(surf.frequency,heli?455+s.z*1.6:boat?560+2.6*speed:s.surface==="asfalto"?470+speed*3.1:326+speed*2.7);
    target(wash,heli?.064*flap+speed/2400:boat?speed*.00108:speed*(s.surface==="asfalto"?.00041:.0009)+s.slip*.049);
  }
  function silence(){if(master)target(master.gain,0,.026);}
  function dispose(){silence();closed=true;c?.close()?.catch(()=>{});}
  return {unlock,update,silence,dispose};
}
