const settingKey = "moonybaboon.micro.audio";
const playlist = [
  new URL("./audio/kickoff-selection-1.mp3", import.meta.url).href,
  new URL("./audio/kickoff-selection-2.mp3", import.meta.url).href,
];
const gestureTypes = ["pointerdown", "pointerup", "keydown", "click"];
// Short sequencer tones: only a few deliberate harmonics, no permanent
// sound bed or new audio settings. Patches are tuned below the menu music.
const cues = {
  select: [[523, 587, 0, .048, .050, "triangle"]],
  confirm: [[392, 523, 0, .080, .086, "triangle"],
    [660, 784, .055, .096, .075, "triangle"]],
  back: [[440, 294, 0, .087, .069, "triangle"]],
  adjust: [[688, 565, 0, .039, .026, "square"],
    [572, 650, .028, .047, .042, "triangle"]],
  disabled: [[196, 174, 0, .104, .058, "triangle"]],
  destructive: [[380, 284, 0, .069, .034, "square"],
    [245, 196, .066, .118, .068, "triangle"]],
};
const aliases = {error:"disabled", reset:"destructive"};

export function createFootballMenuAudio(page = document) {
  const view = page.defaultView;
  const track = page.createElement("audio");
  // Reuse one element across tracks to retain Safari's per-element activation.
  track.preload = "metadata";
  track.hidden = true;
  track.setAttribute("aria-hidden", "true");
  let index = 0, active = false, effectsActive = false, navigatedAway = false, disposed = false;
  let muted = false, volume = .65, attempted = false;
  let context, lastNavigation = -Infinity;
  const cueTimes = new Map();
  track.src = playlist[index];
  page.body.append(track);

  const audible = () => !navigatedAway && !disposed && !page.hidden && !muted && volume > 0;
  const wanted = () => active && audible();
  const effectsWanted = () => (active || effectsActive) && audible();
  function guard() {
    if (!wanted() && !track.paused) track.pause();
  }
  function reconcile(gesture = false) {
    if (!wanted()) {
      // Cancel pending playback too (e.g. loading when the user starts a match).
      if (attempted || !track.paused) track.pause();
      attempted = false;
      return;
    }
    if (!track.paused || (!gesture && attempted)) return;
    attempted = true;
    try { Promise.resolve(track.play()).then(guard, () => {}); } catch {}
  }
  function next() {
    if (disposed || !track.ended) return;
    index = (index + 1) % playlist.length;
    track.src = playlist[index];
    attempted = false;
    reconcile();
  }
  function preferences() {
    let saved;
    try { saved = JSON.parse(view.localStorage.getItem(settingKey) || "null"); } catch {}
    volume = Number.isFinite(saved?.volume) ? Math.min(1, Math.max(0, saved.volume)) : .65;
    muted = Boolean(saved?.muted);
    track.volume = .32 * volume;
    track.muted = muted;
    reconcile();
  }
  function unlock() {
    if (!effectsWanted()) return;
    if (wanted()) reconcile(true);
    try {
      const Context = view.AudioContext || view.webkitAudioContext;
      if (!context && Context) context = new Context();
      if (context?.state === "suspended") context.resume()?.catch(() => {});
    } catch {}
  }
  function sound(name) {
    if (Object.hasOwn(aliases, name)) name = aliases[name];
    if (!effectsWanted() || !Object.hasOwn(cues, name)) return;
    if (!context || context.state !== "running") return;
    const now = context.currentTime;
    const navigation = name === "select" || name === "adjust";
    if (navigation && now - lastNavigation < (name === "select" ? .052 : .064)) return;
    if (now - (cueTimes.get(name) ?? -Infinity) < (navigation ? .052 : .13)) return;
    // Confirmation and back should suppress an immediately following focus
    // click, but are never suppressed by having navigated to the control.
    lastNavigation = now;
    cueTimes.set(name, now);
    for (const [from, to, delay, length, level, wave] of cues[name]) {
      const time = now + delay;
      const oscillator = context.createOscillator(), envelope = context.createGain();
      oscillator.type = wave;
      oscillator.frequency.setValueAtTime(from, time);
      oscillator.frequency.exponentialRampToValueAtTime(to, time + length * .53);
      envelope.gain.setValueAtTime(.0001, time);
      envelope.gain.exponentialRampToValueAtTime(Math.max(.0001, level * volume), time + (wave === "square" ? .009 : .007));
      envelope.gain.exponentialRampToValueAtTime(.0001, time + length);
      oscillator.connect(envelope);
      envelope.connect(context.destination);
      oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); };
      oscillator.start(time);
      oscillator.stop(time + length + .005);
    }
  }
  function gesture(event) {
    if (event.isTrusted && !event.repeat) unlock();
  }
  function storage(event) {
    if (event.key === settingKey || event.key === null) preferences();
  }
  function visibility() { reconcile(); }
  function pagehide(event) {
    navigatedAway = true;
    reconcile();
    if (!event.persisted) dispose();
  }
  function pageshow() {
    navigatedAway = false;
    preferences();
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    reconcile();
    for (const type of gestureTypes) view.removeEventListener(type, gesture, true);
    for (const [type, handler] of [["storage", storage], ["pagehide", pagehide], ["pageshow", pageshow]])
      view.removeEventListener(type, handler);
    page.removeEventListener("visibilitychange", visibility);
    for (const type of ["play", "playing"]) track.removeEventListener(type, guard);
    track.removeEventListener("ended", next);
    track.remove();
    try { context?.close()?.catch(() => {}); } catch {}
  }
  for (const type of gestureTypes) view.addEventListener(type, gesture, {capture: true, passive: true});
  for (const [type, handler] of [["storage", storage], ["pagehide", pagehide], ["pageshow", pageshow]])
    view.addEventListener(type, handler);
  page.addEventListener("visibilitychange", visibility);
  for (const type of ["play", "playing"]) track.addEventListener(type, guard);
  track.addEventListener("ended", next);
  preferences();
  return {
    setMenuActive(value) {
      if (disposed) return;
      active = Boolean(value);
      reconcile();
    },
    // Pausing a match can play menu cues without starting the playlist.
    setEffectsActive(value) {
      if (!disposed) effectsActive = Boolean(value);
    },
    unlock,
    sound,
    dispose,
  };
}
