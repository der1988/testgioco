import test from "node:test";
import assert from "node:assert/strict";
import { createMenuMusic } from "../src/menu-music.ts";

class Page extends EventTarget {
  hidden = false;
  hide(value) {
    this.hidden = value;
    this.dispatchEvent(new Event("visibilitychange"));
  }
}

class Track extends EventTarget {
  ownerDocument = new Page();
  currentTime = 0;
  paused = true;
  plays = 0;
  pauses = 0;
  deferred = [];
  play() {
    this.plays++;
    return new Promise((resolve, reject) => this.deferred.push({
      reject,
      start: () => {
        this.paused = false;
        this.dispatchEvent(new Event("play"));
        resolve();
      },
    }));
  }
  pause() {
    this.pauses++;
    this.paused = true;
  }
}
function fixture() {
  const track = new Track(), music = createMenuMusic(track);
  return { track, music, page: track.ownerDocument };
}

test("visible menu starts the looping theme without a gesture", async () => {
  const { track, music } = fixture();
  assert.equal(track.loop, true);
  assert.equal(track.preload, "metadata");
  assert.ok(track.volume > 0 && track.volume <= .25);
  music.sync(true);
  music.sync(true);
  assert.equal(track.plays, 1);
  track.deferred[0].start();
  await Promise.resolve();
  music.unlock();
  music.sync(true);
  assert.equal(track.plays, 1);
});

test("in-game and hidden state pause the same media element without seeking", async () => {
  const { track, music, page } = fixture();
  music.sync(true);
  track.deferred[0].start();
  await Promise.resolve();
  track.currentTime = 17.42;
  music.sync(false);
  assert.equal(track.paused, true);
  assert.equal(track.currentTime, 17.42);
  music.unlock(); // a game interaction is not permission to play there
  page.hide(true);
  music.sync(true);
  assert.equal(track.plays, 1);
  page.hide(false);
  assert.equal(track.plays, 2);
  assert.equal(track.currentTime, 17.42);
  track.deferred[1].start();
  await Promise.resolve();
  page.hide(true);
  assert.equal(track.paused, true);
  music.sync(false);
  page.hide(false);
  assert.equal(track.plays, 2);
});

test("a stale delayed play is stopped after exit and cannot poison a valid re-entry", async () => {
  const { track, music } = fixture();
  music.sync(true);
  music.sync(false);
  assert.equal(track.pauses, 1);
  track.deferred[0].start();
  assert.equal(track.paused, true);
  await Promise.resolve();
  music.sync(true);
  assert.equal(track.plays, 2);
  music.sync(false);
  music.sync(true);
  assert.equal(track.plays, 3);
  track.deferred[1].reject(new DOMException("interrupted", "AbortError"));
  await Promise.resolve();
  music.sync(true);
  assert.equal(track.plays, 3);
  track.deferred[2].start();
  await Promise.resolve();
  assert.equal(track.paused, false);
});

test("an autoplay refusal is not polled; a later interaction can retry", async () => {
  const { track, music } = fixture();
  music.sync(true);
  track.deferred[0].reject(new DOMException("autoplay refused", "NotAllowedError"));
  await Promise.resolve();
  for(let i=0;i<60;i++) music.sync(true);
  assert.equal(track.plays, 1);
  music.unlock();
  assert.equal(track.plays, 2);
});

test("existing sound preferences and disposal silence transport without replaying on late completion", async () => {
  const { track, music, page } = fixture();
  music.setPreferences({ volume: .5, muted: true });
  assert.equal(track.volume, .15);
  assert.equal(track.muted, true);
  music.sync(true);
  music.unlock();
  assert.equal(track.plays, 0);
  music.setPreferences({ muted:false });
  assert.equal(track.plays, 1);
  music.dispose();
  track.deferred[0].start();
  await Promise.resolve();
  assert.equal(track.paused, true);
  page.hide(true);
  page.hide(false);
  music.unlock();
  music.sync(true);
  assert.equal(track.plays, 1);
});

test("the first gesture can retry while the initial attempt is still pending", async () => {
  const { track, music } = fixture();
  music.sync(true);
  music.unlock();
  assert.equal(track.plays, 2);
  track.deferred[0].reject(new DOMException("autoplay refused", "NotAllowedError"));
  await Promise.resolve();
  music.sync(true);
  assert.equal(track.plays, 2);
  track.deferred[1].start();
  await Promise.resolve();
  assert.equal(track.paused, false);
});
