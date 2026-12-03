import type { Tone } from "./kit";
const sounds: Record<Tone, [number, number, number, OscillatorType]> = {
  impact: [142, 43, 0.12, "triangle"],
  bounce: [189, 345, 0.1, "sine"],
  elastic: [460, 152, 0.17, "sine"],
  metal: [690, 153, 0.12, "square"],
  break: [250, 62, 0.16, "sawtooth"],
  power: [336, 825, 0.2, "triangle"],
  combo: [440, 884, 0.15, "square"],
  win: [330, 660, 0.26, "triangle"],
  lose: [240, 53, 0.27, "triangle"],
  water: [640, 380, 0.13, "sine"],
  hoof: [250, 130, 0.065, "sine"],
  bleat: [450, 318, 0.23, "triangle"],
  flutter: [600, 430, 0.085, "sine"],
  night: [610, 568, 0.22, "sine"],
  micro: [345, 525, 0.16, "sine"],
};
export class Audio {
  private context?: AudioContext;
  private bus?: GainNode;
  private active = 0;
  private runningScene = false;
  private roomNoise?: AudioBuffer;
  private last = new Map<Tone,number>();
  volume = 0.65;
  muted = false;
  get sharedContext() { return this.context; }
  unlock() {
    try {
      this.context ??= new AudioContext();
      if (!this.bus) {
        this.bus = this.context.createGain();
        this.bus.connect(this.context.destination);
      }
      this.apply();
      void this.context.resume().catch(() => {});
    } catch {}
  }
  setScene(active:boolean) {
    this.runningScene = active;
    this.apply();
  }
  apply() {
    if (this.bus) this.bus.gain.value = this.muted || !this.runningScene ? 0 : this.volume * 0.33;
  }
  private letterboxNoise(kind:Tone, time:number, length:number, pressure:number) {
    const a=this.context, bus=this.bus;
    if(!a || !bus || !a.createBuffer) return;
    if(!this.roomNoise) {
      this.roomNoise=a.createBuffer(1, a.sampleRate, a.sampleRate);
      const samples=this.roomNoise.getChannelData(0);
      for(let j=0;j<samples.length;j++) samples[j]=Math.random()*2-1;
    }
    const source=a.createBufferSource(), tone=a.createBiquadFilter(), env=a.createGain();
    source.buffer=this.roomNoise;
    tone.type="bandpass";
    tone.Q.value=kind==="water"?1.5:.87;
    tone.frequency.value=kind==="water"?680:kind==="hoof"?210:1150;
    env.gain.setValueAtTime(.001,time);
    env.gain.exponentialRampToValueAtTime(.095*pressure,time+.009);
    env.gain.exponentialRampToValueAtTime(.001,time+length);
    source.connect(tone).connect(env).connect(bus);
    source.onended=()=>{source.disconnect();tone.disconnect();env.disconnect();};
    source.start(time,Math.random()*.5,length);
  }
  play(kind: Tone, level = 1) {
    const a = this.context;
    const limit = kind === "win" || kind === "lose" ? 14 : 12;
    if (
      !a ||
      !this.bus ||
      a.state !== "running" ||
      this.muted ||
      !this.runningScene ||
      this.active >= limit
    )
      return;
    const [start, end, length, type] = sounds[kind];
    const time = a.currentTime;
    const natureSound = ["water","hoof","bleat","flutter","night","micro"].includes(kind);
    const pressure = Math.max(.25, Math.min(1.2, level));
    if(natureSound) {
      const interval = kind === "bleat" ? .2 : kind === "night" ? 1 : .10;
      if(time-(this.last.get(kind) ?? -Infinity)<interval) return;
      this.last.set(kind,time);
    }
    if(kind==="water" || kind==="hoof" || kind==="flutter") this.letterboxNoise(kind,time,length,pressure);
    const oscillator = a.createOscillator();
    const envelope = a.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(start * (1 + Math.min(level,10) * 0.03), time);
    oscillator.frequency.exponentialRampToValueAtTime(
      end * (1 + Math.min(level,10) * 0.03),
      time + length,
    );
    const loudness = natureSound ? (kind==="bleat" ? .092 : kind==="night" ? .035 : .055)*pressure
      : type === "square" || type === "sawtooth" ? 0.075 : 0.13;
    envelope.gain.setValueAtTime(loudness, time);
    envelope.gain.exponentialRampToValueAtTime(0.001, time + length);
    oscillator.connect(envelope).connect(this.bus);
    this.active++;
    oscillator.onended = () => {
      this.active--;
      oscillator.disconnect();
      envelope.disconnect();
    };
    oscillator.start(time);
    oscillator.stop(time + length);
  }
}
