const settingKey = "moonybaboon.micro.audio";
const song = new URL("./audio/the-great-experiment.mp3", import.meta.url).href;
const roomGain = .16; // The main Lab menu uses .30 of the same saved volume.

export function createSectionMenuMusic(page = document) {
  const view = page.defaultView;
  const track = page.createElement("audio");
  track.src = song;
  track.preload = "metadata";
  track.loop = true;
  track.hidden = true;
  track.setAttribute("aria-hidden", "true");
  page.body.append(track);
  let inMenu = false, navigatedAway = false, disposed = false;
  let muted = false, volume = .65;
  let attempted = false, pending = 0, ticket = 0;

  function wanted() {
    return inMenu && !disposed && !navigatedAway && !page.hidden && !muted && volume > 0;
  }
  function stop() {
    if (pending || !track.paused) track.pause();
    pending = 0;
    attempted = false;
  }
  function guard() {
    if (!wanted() && !track.paused) track.pause();
  }
  function reconcile(gesture = false) {
    if (!wanted()) { stop(); return; }
    if (!track.paused || (!gesture && (pending || attempted))) return;
    attempted = true;
    const run = ++ticket;
    pending = run;
    try {
      // Retry directly inside a trusted browser event, without a timer or
      // promise hop. Gamepad input alone does not grant audio permission.
      Promise.resolve(track.play()).then(
        () => { if (pending === run) pending = 0; guard(); },
        () => { if (pending === run) pending = 0; },
      );
    } catch { if (pending === run) pending = 0; }
  }
  function preferences() {
    let saved;
    try { saved = JSON.parse(view.localStorage.getItem(settingKey) || "null"); } catch {}
    volume = Number.isFinite(saved?.volume) ? Math.min(1, Math.max(0, saved.volume)) : .65;
    muted = Boolean(saved?.muted);
    track.volume = roomGain * volume;
    track.muted = muted;
    reconcile();
  }
  function storage(event) {
    if (event.key === settingKey || event.key === null) preferences();
  }
  function gesture(event) {
    if (event.isTrusted && !event.repeat) reconcile(true);
  }
  function visibility() { reconcile(); }
  function pagehide(event) {
    navigatedAway = true;
    stop();
    if (!event.persisted) dispose();
  }
  function pageshow() {
    navigatedAway = false;
    preferences();
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    stop();
    track.removeEventListener("play", guard);
    track.removeEventListener("playing", guard);
    page.removeEventListener("visibilitychange", visibility);
    view.removeEventListener("pagehide", pagehide);
    view.removeEventListener("pageshow", pageshow);
    view.removeEventListener("storage", storage);
    for (const type of ["pointerdown", "pointerup", "keydown"])
      view.removeEventListener(type, gesture, true);
    track.remove();
  }
  for (const type of ["pointerdown", "pointerup", "keydown"])
    view.addEventListener(type, gesture, {capture: true, passive: true});
  view.addEventListener("storage", storage);
  view.addEventListener("pagehide", pagehide);
  view.addEventListener("pageshow", pageshow);
  page.addEventListener("visibilitychange", visibility);
  track.addEventListener("play", guard);
  track.addEventListener("playing", guard);
  preferences();
  return {
    sync(showingMenu) { if (!disposed) { inMenu = Boolean(showingMenu); reconcile(); } },
    dispose,
  };
}
