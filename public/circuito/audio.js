const clamp = (n, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, Number.isFinite(n) ? n : lo));
const finite = (n, fallback) => Number.isFinite(n) ? n : fallback;

function combustionWave(a) {
  // A complete four-stroke cycle occupies two turns. Four unequally voiced
  // cylinder pulses give the exhaust its fourth harmonic and low unevenness.
  const real = new Float32Array(49), imag = new Float32Array(49);
  const fires = [[0, 1], [.25, .79], [.503, .93], [.751, .85]];
  for (let k = 1; k < real.length; k++) {
    const envelope = (1 - Math.exp(-k * .28)) / (1 + (k * .19) ** 1.65);
    for (const [phase, force] of fires) {
      const t = -phase * k * Math.PI * 2 - Math.atan(k * .13);
      real[k] += Math.cos(t) * force * envelope;
      imag[k] += Math.sin(t) * force * envelope;
    }
  }
  return a.createPeriodicWave(real, imag);
}

function roadNoise(a) {
  const size = Math.floor(a.sampleRate * 2);
  const b = a.createBuffer(1, size, a.sampleRate), data = b.getChannelData(0);
  let seed = 19339, low = 0;
  for (let i = 0; i < size; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const white = seed / 2147483648 - 1;
    low = low * .86 + white * .14;
    data[i] = white * .65 + low * .35;
  }
  return b;
}

export function createParkingAudio(makeContext = () => {
  const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  return Audio ? new Audio() : undefined;
}) {
  let a, master, limiter, exhaust, low, air, roll, squeal, rubber, scrape, buffer;
  let admitted = false, disposed = false, quiet = true, lastGear, shift = 0, phase = 0;
  let activeImpacts = 0, priorPlanted, priorWet, priorVz = 0;
  const transientAt = { impact: -1, detach: -1, scrape: -1, landing: -1, splash: -1 };
  const lastParam = new WeakMap();
  let seen = new WeakSet();
  const continuous = [];

  function gain(node, value = 0) {
    const g = a.createGain();
    g.gain.value = value;
    if (node) g.connect(node);
    return g;
  }
  function filter(type, hz, q = .8) {
    const f = a.createBiquadFilter();
    f.type = type; f.frequency.value = hz; f.Q.value = q;
    return f;
  }
  function grain(type, hz, q, offset = 0) {
    const source = a.createBufferSource(), tone = filter(type, hz, q), amp = gain(master);
    source.buffer = buffer;
    source.loop = true;
    source.connect(tone); tone.connect(amp);
    source.start(a.currentTime, offset);
    continuous.push(source);
    return { source, tone, amp };
  }
  function oscillator(type, hz, color, cutoff) {
    const source = a.createOscillator(), amp = gain(master);
    source.frequency.value = hz;
    if (color) source.setPeriodicWave(color);
    else source.type = type;
    const tone = filter("lowpass", cutoff, .8);
    source.connect(tone); tone.connect(amp);
    source.start();
    continuous.push(source);
    return {source, tone, amp};
  }
  function init() {
    a = makeContext();
    if (!a) return;
    if (a.createDynamicsCompressor) {
      limiter = a.createDynamicsCompressor();
      limiter.threshold.value = -18; limiter.knee.value = 12;
      limiter.ratio.value = 3.2; limiter.attack.value = .009; limiter.release.value = .15;
      limiter.connect(a.destination);
    }
    master = gain(limiter ?? a.destination);
    buffer = roadNoise(a);
    exhaust = oscillator("sine", 8.3, combustionWave(a), 1100);
    low = oscillator("triangle", 15, undefined, 153);
    air = grain("bandpass", 695, .82, .11);
    roll = grain("bandpass", 310, .7, .36);
    rubber = grain("bandpass", 1070, 1.7, .74);
    squeal = oscillator("triangle", 845, undefined, 1520);
    scrape = grain("bandpass", 1440, 2.7, 1.43);
  }
  function ramp(param, target, time=.044) {
    const previous = lastParam.get(param);
    if (previous !== undefined && Math.abs(target - previous) < Math.max(.0002, Math.abs(target) * .0017)) return;
    lastParam.set(param, target);
    param.setTargetAtTime(target, a.currentTime, time);
  }
  function unlock() {
    if (disposed) return;
    admitted = true;
    try {
      if (!a) init();
      if (a?.state !== "running") void a?.resume()?.catch(() => {});
    } catch {
      // If Web Audio is not available, play remains usable without sound.
    }
  }

  function transient(kind, power, pan = 0) {
    if (!a || !master || activeImpacts >= 4 || power <= .015) return;
    const now = a.currentTime;
    const noisy = kind === "scrape", wet = kind === "splash", land = kind === "landing";
    if (now < transientAt[kind]) return;
    transientAt[kind] = now + (wet ? .34 : land ? .17 : noisy ? .16 : kind === "detach" ? .105 : .075);

    const detach = kind === "detach";
    const source = a.createBufferSource();
    source.buffer = buffer;
    const grit = filter("bandpass", (wet ? 1200 : land ? 147 : noisy ? 1740 : detach ? 1220 : 210)
      + power * (wet ? 570 : noisy ? 760 : 135), wet ? .57 : noisy ? 2.4 : 1.02);
    const length = (wet ? .19 : land ? .12 : noisy ? .12 : detach ? .27 : .19) + power * .078;
    grit.frequency.exponentialRampToValueAtTime(grit.frequency.value * (noisy ? .66 : .43), now + length);
    const airNode = gain(undefined);
    const stereo = a.createStereoPanner?.();
    if (stereo) { stereo.pan.value = clamp(pan, -.55, .55); airNode.connect(stereo); stereo.connect(master); }
    else airNode.connect(master);
    airNode.gain.setValueAtTime(.0001, now);
    airNode.gain.exponentialRampToValueAtTime(.018 + power * (wet ? .097 : land ? .081 : noisy ? .072 : .19), now + .009);
    airNode.gain.exponentialRampToValueAtTime(.0001, now + length);
    source.connect(grit); grit.connect(airNode);

    const modes = noisy || wet ? [] : land ? [[82 + 28 * power, .088, .25]] : detach ? [[557, .11, .13], [1266, .055, .074], [1830, .036, .081]] : [[96 + 64 * power, .13, .33]];
    for (const [freq, ringLength, level] of modes) {
      const tone = a.createOscillator(), envelope = gain(airNode);
      tone.type = "sine"; tone.frequency.setValueAtTime(freq, now);
      tone.frequency.exponentialRampToValueAtTime(freq * (detach ? .83 : .49), now + ringLength);
      envelope.gain.setValueAtTime(level, now);
      envelope.gain.exponentialRampToValueAtTime(.001, now + ringLength);
      tone.connect(envelope);
      tone.start(now); tone.stop(now + ringLength);
      tone.onended = () => {tone.disconnect(); envelope.disconnect();};
    }
    activeImpacts++;
    source.start(now, Math.min(1.5, (now * 3.77) % 1.62)); source.stop(now + length);
    source.onended = () => {
      activeImpacts--;
      source.disconnect(); grit.disconnect(); airNode.disconnect(); stereo?.disconnect();
    };
  }

  function update(state, dt = 1 / 60) {
    if (!admitted || disposed || a?.state !== "running" || !master || !scrape || !state) return;
    const car = state.car ?? state;
    if (quiet) {
      ramp(master.gain, .68, .035);
      quiet = false;
    }
    const rpm = clamp(finite(car.rpm, 850), 440, 9200);
    const gear = car.gear;
    // The driving model uses the brake pedal as reverse throttle once
    // reverse is engaged, and the forward pedal then acts against it.
    const load = clamp(gear < 0 ? car.brake : car.throttle);
    const integrity = clamp(finite(car.condition, 1) > 1 ? car.condition / 100 : finite(car.condition, 1));
    const wear = 1 - integrity;
    const speed = Math.abs(finite(car.speed, 0));
    // The parking simulation reports signed road speed in world pixels/second.
    const moving = clamp(speed / 135);
    const planted = car.grounded !== false && car.surface !== "air";
    const wet = car.surface === "water" || car.surface === "puddle";
    const loose = car.surface === "dirt" || car.surface === "gravel" || car.surface === "sand" || car.surface === "mud";
    const grass = car.surface === "grass";
    const slip = planted ? clamp(finite(car.skid, 0)) * clamp(speed / 32) : 0;
    const edgeForce = planted ? clamp(finite(car.scrape, 0)) : 0;
    const brake = clamp(Number(gear < 0 ? car.throttle : car.brake) || 0);
    const handbrake = clamp(Number(car.handbrake) || 0);

    if (lastGear !== undefined && gear !== undefined && gear !== lastGear) shift = .19;
    lastGear = gear;
    shift = Math.max(0, shift - clamp(dt, 0, .125));
    const gap = shift / .19;
    phase += clamp(dt, 0, .125) * (3.4 + moving * 4.7);
    const growl = 1 + .007 * Math.sin(phase * 2.6) * (1 + wear * 2.2);
    const drive = load * (1 - gap * .67);
    const rot = clamp((rpm - 800) / 6350);

    ramp(exhaust.source.frequency, rpm * growl / 120, .043);
    ramp(exhaust.amp.gain, (.044 + drive * .093 + rot * .026) * (1 - gap * .54), .056);
    ramp(exhaust.tone.frequency, 505 + rot * 980 + drive * 675);
    ramp(low.source.frequency, rpm / 60, .050);
    ramp(low.amp.gain, .016 + drive * .023 + wear * .010, .063);
    ramp(air.tone.frequency, 405 + 1350 * rot + 420 * load);
    ramp(air.amp.gain, .012 + drive * .107 + gap * .064 + wear * rot * .026, .055);

    const rollBase = wet ? 445 : loose ? 264 : grass ? 152 : 184;
    const rollSweep = wet ? 1070 : grass ? 600 : 925;
    ramp(roll.tone.frequency, rollBase + rollSweep * moving + brake * 90);
    ramp(roll.tone.Q, wet ? .56 : loose ? 1.22 : .7);
    const grit = loose ? 1.06 + Math.sin(phase * 9.2) * .17 : wet ? .88 : grass ? .65 : 1;
    ramp(roll.amp.gain, planted ? Math.pow(moving, .76) * (.14 + brake * .035) * (1 - slip * .35) * grit : 0, .039);
    const squealing = Math.pow(slip, 1.18) * clamp(moving * 2.8) * (wet ? .62 : loose || grass ? .44 : 1);
    ramp(rubber.amp.gain, squealing * (.14 + handbrake * .073), .034);
    ramp(rubber.tone.frequency, 750 + moving * 1240 + handbrake * 210);
    ramp(squeal.source.frequency, 575 + moving * 830 + Math.sin(phase * 4.2) * (36 + 68 * slip));
    ramp(squeal.amp.gain, squealing * (.042 + handbrake * .034), .039);

    ramp(scrape.tone.frequency, 735 + edgeForce * 1380 + moving * 320 + Math.sin(phase * 10) * 148);
    ramp(scrape.amp.gain, edgeForce ** .77 * clamp(moving * 5 + .11) * .14, .035);

    if (planted && priorPlanted === false && speed > 8)
      transient(wet ? "splash" : "landing", clamp((-priorVz + speed * .23) / 93, .12, .48));
    else if (planted && wet && priorWet === false && speed > 10)
      transient("splash", clamp(speed / 166, .10, .45));
    priorPlanted = planted;
    priorWet = wet;
    priorVz = finite(car.vz);

    for (const e of state.events ?? []) {
      if (!e || typeof e !== "object" || seen.has(e)) continue;
      seen.add(e);
      const kind = e.kind === "land" ? "landing" : e.kind;
      if (!Object.hasOwn(transientAt, kind)) continue;
      const panning = Number.isFinite(car.x) ? (finite(e.x, car.x) - car.x) / 95 : 0;
      transient(kind, clamp(e.power), panning);
    }
  }
  function silence() {
    if (quiet || !a || !master) return;
    quiet = true;
    lastGear = priorPlanted = priorWet = undefined;
    shift = priorVz = 0;
    ramp(master.gain, 0, .023);
  }
  function dispose() {
    if (disposed) return;
    silence();
    disposed = true;
    seen = new WeakSet();
    for (const src of continuous) {
      try { src.stop(); } catch {}
      src.disconnect();
    }
    continuous.length = 0;
    master?.disconnect(); limiter?.disconnect();
    try { void a?.close?.()?.catch(() => {}); } catch {}
  }
  function footCue(name) {
    if(!admitted||a?.state!=="running"||disposed)return;
    const tones={hand:[135,57,.09],sidearm:[290,102,.06],scatter:[180,53,.13],grenade:[313,192,.07],pop:[96,37,.19]};
    const tone=tones[name];if(!tone)return;
    const [high,low,len]=tone,t=a.currentTime,o=a.createOscillator(),amp=gain(limiter??a.destination);
    o.type=name==="sidearm"?"square":"triangle";
    o.frequency.setValueAtTime(high,t);o.frequency.exponentialRampToValueAtTime(low,t+len);
    amp.gain.setValueAtTime(name==="sidearm"?.024:.065,t);
    amp.gain.exponentialRampToValueAtTime(.0001,t+len);
    o.connect(amp);o.start(t);o.stop(t+len);
    o.onended=()=>{o.disconnect();amp.disconnect();};
  }
  return { unlock, update, silence, dispose, footCue };
}
