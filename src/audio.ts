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
};
export class Audio {
  private context?: AudioContext;
  private bus?: GainNode;
  private active = 0;
  volume = 0.65;
  muted = false;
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
  apply() {
    if (this.bus) this.bus.gain.value = this.muted ? 0 : this.volume * 0.33;
  }
  play(kind: Tone, level = 1) {
    const a = this.context;
    const limit = kind === "win" || kind === "lose" ? 14 : 12;
    if (
      !a ||
      !this.bus ||
      a.state !== "running" ||
      this.muted ||
      this.active >= limit
    )
      return;
    const [start, end, length, type] = sounds[kind];
    const time = a.currentTime;
    const oscillator = a.createOscillator();
    const envelope = a.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(start * (1 + level * 0.03), time);
    oscillator.frequency.exponentialRampToValueAtTime(
      end * (1 + level * 0.03),
      time + length,
    );
    const loudness = type === "square" || type === "sawtooth" ? 0.1 : 0.24;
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
