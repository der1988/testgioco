const themes = [
  [440, "triangle"],
  [290, "triangle"],
  [670, "sine"],
  [190, "triangle"],
  [100, "sine"],
  [255, "triangle"],
  [148, "sawtooth"],
  [385, "triangle"],
  [92, "triangle"],
  [510, "sine"],
  [535, "triangle"],
  [280, "sine"],
];
const events = {
  buzz: [0.27, 0.285, 0.22, 0.008],
  step: [0.52, 0.42, 0.045, 0.074],
  launch: [0.7, 1.9, 0.13, 0.115],
  land: [0.86, 0.33, 0.13, 0.14],
  attach: [1.1, 1.96, 0.14, 0.12],
  fix: [1.7, 2.4, 0.15, 0.1],
  double: [1.4, 2.3, 0.12, 0.1],
  release: [0.88, 0.51, 0.12, 0.1],
  jump: [0.71, 1.11, 0.1, 0.1],
  caught: [1.4, 2.55, 0.18, 0.12],
  action: [0.85, 1.32, 0.095, 0.082],
  off: [0.75, 0.4, 0.12, 0.064],
  miss: [0.51, 0.33, 0.08, 0.063],
  delivery: [1.14, 1.91, 0.145, 0.09],
  ambient: [0.23, 0.27, 0.25, 0.016],
};
export function labSound() {
  let context,
    output,
    muted = false,
    ambientAt = 0,
    stepAt = 0;
  let previousTone = -1;
  let chaseBus, chaseAt = 0, chaseBeat = 0, chasing = false;
  function enable() {
    try {
      context ??= new AudioContext();
      if (!output) {
        output = context.createGain();
        output.gain.value = muted ? 0 : 0.42;
        output.connect(context.destination);
      }
      if (context.state !== "running") void context.resume().catch(() => {});
    } catch {}
  }
  function play(kind, event) {
    if (muted || context?.state !== "running" || !events[event]) return;
    const [frequency, shape] = themes[kind] ?? themes[11];
    const [from, to, duration, volume] = events[event];
    const start = context.currentTime;
    if ((event === "step" || event === "buzz") && start < stepAt) return;
    if (event === "step" || event === "buzz") stepAt = start + (event === "buzz" ? 0.19 : 0.1);
    if (event === "ambient") {
      if (start < ambientAt) return;
      ambientAt = start + 3.1 + kind * 0.14;
    }
    if (previousTone === start && (event === "step" || event === "ambient"))
      return;
    previousTone = start;
    const osc = context.createOscillator(),
      gain = context.createGain();
    osc.type = event === "ambient" || event === "buzz" ? "sine" : shape;
    osc.frequency.setValueAtTime(frequency * from, start);
    osc.frequency.exponentialRampToValueAtTime(
      frequency * to,
      start + duration,
    );
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain);
    gain.connect(output);
    osc.start(start);
    osc.stop(start + duration);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
  }
  return {
    enable,
    play,
    shellTap({ type, frequency, force, bed, ratio = 2.41, decay = .14 }) {
      if (type !== "shell-tap" || muted || context?.state !== "running" ||
          !Number.isFinite(frequency) || !Number.isFinite(force)) return;
      const start = context.currentTime;
      const pitch = Math.max(100, Math.min(1800, frequency));
      const strength = Math.max(0, Math.min(1, force));
      const hard = bed === "rock";
      const ring = Math.max(.05, Math.min(.38, decay));
      const overtone = Math.max(1.3, Math.min(3.5, ratio));
      // Give each shell two resonant modes and a brief transient. Sand takes
      // energy out of the higher mode and ring instead of just changing pitch.
      for (const [ratio, duration, level] of [
        [1, ring, .16], [overtone, ring * (hard ? .61 : .39), hard ? .07 : .022],
        [.54, .032 + strength * .014, .11],
      ]) {
        const osc = context.createOscillator(), envelope = context.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(pitch * ratio, start);
        envelope.gain.setValueAtTime(.001, start);
        envelope.gain.exponentialRampToValueAtTime(level * (.22 + strength * .78), start + .005);
        envelope.gain.exponentialRampToValueAtTime(.001, start + duration);
        osc.connect(envelope); envelope.connect(output);
        osc.start(start); osc.stop(start + duration);
        osc.onended = () => { osc.disconnect(); envelope.disconnect(); };
      }
    },
    chase(active) {
      if (!context || !output) return;
      if (!chaseBus) { chaseBus = context.createGain(); chaseBus.gain.value = 0; chaseBus.connect(output); }
      const now = context.currentTime;
      if (active !== chasing) {
        chaseBus.gain.cancelScheduledValues(now);
        chaseBus.gain.setTargetAtTime(active ? .32 : 0, now, .025);
        chasing = active;
        if (active) { chaseAt = now; chaseBeat = 0; }
      }
      if (!active || context.state !== "running" || now < chaseAt) return;
      // A restrained minor ostinato, driven by the audio clock at 150 BPM.
      const notes = [0, 7, 12, 10, 0, 3, 7, 15];
      const osc = context.createOscillator(), envelope = context.createGain();
      const beat = chaseBeat++;
      osc.type = beat % 2 ? "triangle" : "sine";
      osc.frequency.setValueAtTime(110 * 2 ** (notes[beat % 8] / 12), now);
      envelope.gain.setValueAtTime(.001, now);
      envelope.gain.exponentialRampToValueAtTime(beat % 4 === 0 ? .22 : .13, now + .008);
      envelope.gain.exponentialRampToValueAtTime(.001, now + .15);
      osc.connect(envelope); envelope.connect(chaseBus);
      osc.start(now); osc.stop(now + .16);
      osc.onended = () => { osc.disconnect(); envelope.disconnect(); };
      chaseAt = Math.max(chaseAt + .2, now + .01);
    },
    toggle() {
      muted = !muted;
      if (output) output.gain.value = muted ? 0 : 0.42;
      return muted;
    },
  };
}
