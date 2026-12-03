type MusicPreferences = { volume?: number; muted?: boolean };

const menuGain = .3;

// The same element stays alive across scenes. Never seek on entry/exit: the
// transport pauses, so the next menu starts exactly where the last one ended.
export function createMenuMusic(track: HTMLAudioElement) {
  const page = track.ownerDocument;
  let inMenu = false, unlocked = false, disposed = false;
  let volume = .65, muted = false;
  let attempted = false, request = 0, pending: number | undefined;

  track.loop = true;
  track.preload = "metadata";

  function applyPreferences() {
    track.volume = menuGain * volume;
    track.muted = muted;
  }
  applyPreferences();

  function wanted() {
    return inMenu && unlocked && !disposed && !page.hidden && !muted && volume > 0;
  }

  function pause() {
    if (pending !== undefined || !track.paused) track.pause();
    pending = undefined;
    attempted = false;
  }

  function onPlayback() {
    // A user agent may start a previous play request after a scene change.
    if (!wanted() && !track.paused) track.pause();
  }

  function reconcile() {
    if (!wanted()) { pause(); return; }
    if (pending !== undefined || attempted || !track.paused) return;

    attempted = true;
    const id = ++request;
    pending = id;
    try {
      // Keep this call in the same JavaScript stack as the trusted gesture.
      // Resuming later is allowed only if the browser now accepts playback.
      Promise.resolve(track.play()).then(
        () => {
          if (pending === id) pending = undefined;
          onPlayback();
        },
        () => {
          if (pending === id) pending = undefined;
          // No busy retry loop if the browser declined playback.
        },
      );
    } catch {
      if (pending === id) pending = undefined;
    }
  }

  page.addEventListener("visibilitychange", reconcile);
  track.addEventListener("play", onPlayback);
  track.addEventListener("playing", onPlayback);
  return {
    sync(showingMenu: boolean) {
      inMenu = showingMenu;
      reconcile();
    },
    unlock() {
      if (disposed) return;
      unlocked = true;
      // A new interaction can recover from an earlier autoplay refusal.
      if (pending === undefined) attempted = false;
      reconcile();
    },
    setPreferences(preferences: MusicPreferences) {
      if (disposed) return;
      if (typeof preferences.volume === "number" && Number.isFinite(preferences.volume))
        volume = Math.min(1, Math.max(0, preferences.volume));
      if (typeof preferences.muted === "boolean") muted = preferences.muted;
      applyPreferences();
      reconcile();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      pause();
      page.removeEventListener("visibilitychange", reconcile);
      track.removeEventListener("play", onPlayback);
      track.removeEventListener("playing", onPlayback);
    },
  };
}
