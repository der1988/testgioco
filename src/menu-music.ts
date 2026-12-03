type MusicPreferences = { volume?: number; muted?: boolean };

const menuGain = .3;

// The same element stays alive across scenes. Never seek on entry/exit: the
// transport pauses, so the next menu starts exactly where the last one ended.
export function createMenuMusic(track: HTMLAudioElement) {
  const page = track.ownerDocument;
  let inMenu = false, disposed = false;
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
    return inMenu && !disposed && !page.hidden && !muted && volume > 0;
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

  function reconcile(fromGesture = false) {
    if (!wanted()) { pause(); return; }
    if (!track.paused || (!fromGesture && (pending !== undefined || attempted))) return;

    attempted = true;
    const id = ++request;
    pending = id;
    try {
      // Attempt playback on entry. If the browser requires a gesture, retry
      // synchronously in that gesture without waiting for an earlier request.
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

  const onVisibilityChange = () => reconcile();
  page.addEventListener("visibilitychange", onVisibilityChange);
  track.addEventListener("play", onPlayback);
  track.addEventListener("playing", onPlayback);
  return {
    sync(showingMenu: boolean) {
      inMenu = showingMenu;
      reconcile();
    },
    unlock() {
      if (disposed) return;
      reconcile(true);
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
      page.removeEventListener("visibilitychange", onVisibilityChange);
      track.removeEventListener("play", onPlayback);
      track.removeEventListener("playing", onPlayback);
    },
  };
}
