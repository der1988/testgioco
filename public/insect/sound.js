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
// Each habitat pairs a field-texture seed, a contact material and a response.
// [bed, contact, response, interval, pitch multiplier]. No room loops a melody.
export const habitatSoundProfiles = Object.freeze({
  0: ["draft","thread","thread",7.4,.84], 1:["meadow","grass","hop",5.5,1.12],
  4:["sand","grit","earth",6.3,.80], 5:["canopy","twig","leaf",7.1,1.02],
  10:["draft","wing","wing",8.1,1.13], 11:["tank","fin","bubble",6.8,.91],
  12:["pond","skate","ripple",5.6,1.13], 13:["surf","sand","shell",6.5,.87],
  14:["soil","bark","roll",7.2,.83], 15:["garden","slide","leaf",7.8,.78],
  16:["reeds","wing","flutter",5.8,1.22], 17:["pond","ripple","splash",6.4,.86],
  18:["pane","toe","toe",8.6,1.17], 19:["soil","earth","tension",7.9,.68],
  20:["deep","fin","suction",8.1,.71], 21:["garden","leaf","flutter",6.7,1.28],
  22:["canopy","twig","bite",7.5,1.14], 23:["attic","dust","echo",9.1,.92],
  24:["soil","grit","dig",8.2,1.09], 25:["deep","fin","pulse",8.8,.75],
  26:["reeds","twig","leaf",7.9,.91], 27:["tidal","suction","shell",7.0,.76],
  29:["tidal","fin","pulse",7.8,1.08], 31:["pond","skate","ripple",6.2,.91],
  32:["tank","fin","jet",6.5,1.22], 33:["seabed","grit","shell",8.4,.72],
  34:["barkhollow","bark","twig",8.0,1.08], 36:["reef","shell","snap",6.3,.66],
  37:["tank","fin","bubble",7.3,1.14], 38:["seabed","sand","shell",6.1,1.15],
  39:["seabed","slide","tension",8.6,.87], 40:["tidal","suction","bubble",8.3,1.22],
  44:["surf","grit","shell",5.7,.95], 46:["attic","wing","echo",7.2,.72],
  47:["dew","dust","hop",7.8,1.28], 49:["cave","thread","drop",7.3,.93],
  50:["dew","skate","pulse",6.6,1.24], 51:["barkhollow","toe","hop",7.5,.95],
  118:["reeds","wing","toe",8.9,1.36], 134:["micro","fin","pulse",8.9,1.30],
  144:["rain","drop","ripple",4.4,1.12],
});

// Filtered noise carries the texture; an optional short resonance adds a
// contact's body. Frequencies are intentionally not tuned to musical notes.
// [band Hz, end ratio, seconds, peak gain, Q, optional resonant Hz]
const textures = {
  draft:[410,.74,1.12,.025,.66], meadow:[1340,.79,.69,.038,.82],
  sand:[610,1.16,.41,.026,.81], canopy:[1050,.57,.79,.029,.74],
  tank:[280,1.21,.97,.038,.65,171], pond:[480,1.54,.76,.038,.72,248],
  surf:[370,.82,1.28,.046,.64], soil:[204,.65,.56,.035,.68],
  garden:[1140,1.49,.78,.024,.91], reeds:[990,.83,.65,.033,.69],
  pane:[750,.54,1.09,.024,.68], deep:[166,.87,1.25,.04,.69,101],
  attic:[310,.51,.89,.032,.64], tidal:[396,.93,.95,.036,.69,188],
  seabed:[199,1.12,1.09,.033,.82], barkhollow:[420,.57,.68,.038,.73],
  reef:[310,1.68,1.19,.042,.7,121], dew:[739,1.51,.71,.023,1.03,303],
  cave:[589,.66,1.3,.034,.77,232], micro:[251,1.4,.91,.032,.81,172],
  rain:[1730,.72,.68,.039,.65],
  thread:[1370,1.8,.099,.048,1.95,359], grass:[1630,.64,.115,.049,.85],
  hop:[695,1.69,.13,.063,.95,265], grit:[620,.46,.075,.059,1.03],
  earth:[218,.49,.108,.073,.83,107], twig:[439,.71,.077,.055,1.44,311],
  leaf:[1270,.56,.127,.066,.77], dust:[1230,.74,.075,.043,1.16],
  wing:[940,1.29,.10,.045,2.4], fin:[305,1.34,.103,.057,.77],
  bubble:[515,1.89,.16,.054,1.72,352], skate:[812,.65,.088,.050,1.23],
  ripple:[487,1.74,.139,.058,1.02,265], shell:[807,.73,.106,.064,1.87,527],
  bark:[584,.76,.096,.058,1.12], roll:[330,.59,.19,.057,.79,159],
  slide:[711,1.29,.132,.047,.74], flutter:[748,1.21,.137,.064,1.76],
  splash:[966,.52,.148,.066,.91,230], toe:[1593,.6,.058,.049,1.28],
  tension:[378,1.67,.132,.056,1.69,212], suction:[459,.57,.125,.061,1.41,204],
  bite:[1380,.62,.074,.062,.76], echo:[1220,.8,.123,.048,2.1,547],
  dig:[541,.50,.144,.069,.86], pulse:[252,1.37,.165,.062,.95,155],
  jet:[1310,.59,.163,.068,.92], snap:[975,.42,.092,.068,1.27,221],
  drop:[1060,.74,.10,.055,1.64,681],
};

export function labSound(makeContext = () => new AudioContext(), sharedContext) {
  let context = sharedContext,
    output,
    muted = false,
    volume = 1,
    suspended = false,
    noise,
    ambientAt = 0,
    stepAt = 0;
  let previousTone = -1;
  let roomId = -1, elapsed = 0, ambientDue = 0, movementDue = 0, responseDue = 0, voiced = false, fixed = false;
  let variant = 0;
  const naturalVoices = new Set();
  const blocked = () => suspended || globalThis.document?.hidden || muted || volume === 0;
  const running = () => !blocked() && context?.state === "running" && output;

  function applyPreferences() {
    if (output) output.gain.value = blocked() ? 0 : volume * .42;
  }
  function stopHabitat() {
    const n = Math.max(0, context?.currentTime ?? 0);
    for (const voice of naturalVoices) {
      voice.gain.cancelScheduledValues(n);
      voice.gain.setTargetAtTime(.0001, n, .009);
      for (const source of voice.sources) try { source.stop(n + .029); } catch {}
    }
    naturalVoices.clear();
  }
  function resetHabitat() {
    stopHabitat();
    roomId = -1;
    elapsed = ambientDue = movementDue = responseDue = 0;
    voiced = fixed = false;
    variant = 0;
  }
  function setPreferences(next = {}) {
    if (Number.isFinite(next.volume)) volume = Math.max(0, Math.min(1, next.volume));
    if (typeof next.muted === "boolean") muted = next.muted;
    applyPreferences();
    if (blocked()) { resetHabitat(); chase(false); }
  }
  function suspend(active) {
    if (suspended === Boolean(active)) return;
    suspended = Boolean(active);
    applyPreferences();
    if (suspended) { resetHabitat(); chase(false); }
  }
  function noiseBuffer() {
    if (noise || !context.createBuffer) return noise;
    const sr = context.sampleRate;
    noise = context.createBuffer(1, sr, sr);
    const out = noise.getChannelData(0);
    let seed = 11677;
    for (let i = 0; i < out.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      out[i] = (seed / 2147483648 - 1) * .68;
    }
    return noise;
  }
  function natural(type, pitch, strength = 1, bed = false) {
    if (!running() || naturalVoices.size >= 5) return;
    const [frequency, sweep, duration, level, q, resonant] = textures[type];
    const start = context.currentTime;
    const variation = 1 + .11 * Math.sin(++variant * 15.341 + roomId * 1.77);
    const f = frequency * pitch * variation;
    const envelope = context.createGain();
    const audible = level * strength;
    const attack = bed ? Math.min(.25, duration * .27) : .014;
    envelope.gain.setValueAtTime(.0001, start);
    envelope.gain.exponentialRampToValueAtTime(audible, start + attack);
    envelope.gain.exponentialRampToValueAtTime(.0001, start + duration);
    envelope.connect(output);

    const sources = [], filters = [];
    if (context.createBufferSource && context.createBiquadFilter && noiseBuffer()) {
      const hiss = context.createBufferSource(), filter = context.createBiquadFilter();
      hiss.buffer = noise;
      hiss.loop = true;
      filter.type = "bandpass";
      filter.Q.value = q;
      filter.frequency.setValueAtTime(f, start);
      filter.frequency.exponentialRampToValueAtTime(f * sweep, start + duration);
      hiss.connect(filter); filter.connect(envelope);
      sources.push(hiss); filters.push(filter);
    }
    if (resonant || !sources.length) {
      const osc = context.createOscillator(), ring = context.createGain();
      osc.type = "sine";
      ring.gain.value = resonant && sources.length ? .13 : .22;
      osc.frequency.setValueAtTime((resonant || f * .62) * pitch * variation, start);
      osc.frequency.exponentialRampToValueAtTime((resonant || f * .62) * pitch * variation * sweep, start + duration);
      osc.connect(ring); ring.connect(envelope);
      sources.push(osc); filters.push(ring);
    }
    const voice = { sources, gain: envelope.gain };
    naturalVoices.add(voice);
    let decaying = sources.length;
    for (const source of sources) {
      source.onended = () => {
        source.disconnect();
        if (--decaying) return;
        naturalVoices.delete(voice);
        for (const f of filters) f.disconnect();
        envelope.disconnect();
      };
      source.start(start);
      source.stop(start + duration);
    }
  }
  function habitat(kind, dt, info = {}) {
    const p = habitatSoundProfiles[kind];
    if (!p || info.paused || blocked()) { if (roomId !== -1) resetHabitat(); return; }
    if (!running()) return;
    const [bed, contact, response, interval, pitch] = p;
    if (kind !== roomId) {
      resetHabitat();
      roomId = kind;
      ambientDue = .46 + .12 * (kind % 5);
      movementDue = .12;
      responseDue = 0;
    }
    elapsed += Math.max(0, Math.min(.10, dt || 0));
    if (elapsed >= ambientDue) {
      natural(bed, pitch, 1, true);
      ambientDue = elapsed + interval + .44 * Math.sin(variant * 3.2);
    }
    const strength = Math.max(info.action ? .62 : 0, info.pressure || 0, info.secondary || 0);
    const pressed = strength > .24;
    if ((pressed && !voiced || info.fix && !fixed) && elapsed >= responseDue) {
      natural(response, pitch, .66 + Math.min(1, strength) * .3);
      responseDue = elapsed + .36;
      movementDue = Math.max(movementDue, elapsed + .17);
    }
    voiced = pressed;
    fixed = Boolean(info.fix);
    const moving = info.moving === true ? .65 : Number(info.moving) || 0;
    if (moving > .14 && elapsed >= movementDue) {
      natural(contact, pitch, .38 + .29 * Math.min(1, moving));
      // Flight is a sparse air stroke, never a constant bed or buzz.
      movementDue = elapsed + (contact === "wing" ? 1.42 : .42) + (kind % 7) * .054;
    }
  }
  function dispose() {
    resetHabitat();
    chase(false);
    if (context) {
      try { output?.disconnect(); } catch {}
      if (context !== sharedContext) void context.close?.()?.catch(() => {});
      context = output = noise = chaseBus = undefined;
    }
  }

  let chaseBus, chaseAt = 0, chaseBeat = 0, chasing = false;
  function enable() {
    try {
      context ??= makeContext();
      if (!output) {
        output = context.createGain();
        applyPreferences();
        output.connect(context.destination);
      }
      if (context.state !== "running") void context.resume().catch(() => {});
    } catch {}
  }
  function play(kind, event) {
    if (!running() || !events[event]) return;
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
  function shellTap({ type, frequency, force, bed, ratio = 2.41, decay = .14 }) {
      if (type !== "shell-tap" || !running() ||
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
  }
  function chase(active) {
      if (!context || !output) return;
      active = Boolean(active) && !blocked();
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
  }
  return {
    enable, play, habitat, setPreferences, suspend, dispose, shellTap, chase,
    toggle() { setPreferences({ muted: !muted }); return muted; },
  };
}
