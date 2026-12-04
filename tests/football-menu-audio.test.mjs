import test from "node:test";
import assert from "node:assert/strict";
import { createFootballMenuAudio } from "../public/football/menu-audio.js";

function fixture(blocked = false) {
  class Track extends EventTarget {
    paused = true;
    ended = false;
    currentTime = 0;
    plays = 0;
    set src(value) {
      this.source = value;
      this.ended = false;
      this.paused = true;
      this.currentTime = 0;
    }
    get src() { return this.source; }
    play() {
      this.plays++;
      if (blocked) return Promise.reject(new Error("autoplay blocked"));
      this.ended = false;
      this.paused = false;
      this.dispatchEvent(new Event("play"));
      return Promise.resolve();
    }
    pause() { this.paused = true; }
    setAttribute() {}
    finish() {
      this.paused = true;
      this.ended = true;
      this.dispatchEvent(new Event("ended"));
    }
    remove() { this.removed = true; }
  }
  const track = new Track();
  const tones = [];
  const page = new EventTarget();
  page.hidden = false;
  page.createElement = () => track;
  page.body = { append() {} };
  const pageWindow = new EventTarget();
  page.defaultView = pageWindow;
  let setting = null;
  let now = 0;
  pageWindow.localStorage = { getItem: () => JSON.stringify(setting) };
  const ramp = { setValueAtTime() {}, exponentialRampToValueAtTime() {} };
  pageWindow.AudioContext = class {
    state = "running";
    get currentTime() { return now; }
    get destination() { return {}; }
    createGain() { return { gain: ramp, connect() {}, disconnect() {} }; }
    createOscillator() {
      return {
        frequency: ramp,
        connect() {}, disconnect() {},
        start(at) { tones.push(at); },
        stop() {},
      };
    }
    close() { return Promise.resolve(); }
  };
  return {
    track, page, tones, audio: createFootballMenuAudio(page),
    progressTime(seconds) { now += seconds; },
    allowMedia() { blocked = false; },
    settings(value) {
      setting = value;
      pageWindow.dispatchEvent(Object.assign(new Event("storage"), { key: "moonybaboon.micro.audio" }));
    },
  };
}

test("menu playlist reuses one element and wraps both tracks without restarting across menus", () => {
  const { audio, track } = fixture();
  assert.match(track.src, /kickoff-selection-1\.mp3$/);
  assert.equal(track.paused, true);
  audio.setMenuActive(true);
  assert.equal(track.paused, false);
  track.currentTime = 20;
  audio.setMenuActive(true);
  assert.equal(track.currentTime, 20);
  assert.equal(track.plays, 1);
  audio.setMenuActive(false);
  assert.equal(track.paused, true);
  audio.setMenuActive(true);
  assert.equal(track.currentTime, 20);
  track.finish();
  assert.match(track.src, /kickoff-selection-2\.mp3$/);
  assert.equal(track.paused, false);
  track.finish();
  assert.match(track.src, /kickoff-selection-1\.mp3$/);
  assert.equal(track.paused, false);
});

test("gesture can unlock playback; visibility and Lab preferences remain honored", async () => {
  const { audio, track, page, allowMedia, settings } = fixture(true);
  audio.setMenuActive(true);
  await Promise.resolve();
  assert.equal(track.paused, true);
  allowMedia();
  audio.unlock();
  assert.equal(track.paused, false);
  page.hidden = true;
  page.dispatchEvent(new Event("visibilitychange"));
  assert.equal(track.paused, true);
  page.hidden = false;
  page.dispatchEvent(new Event("visibilitychange"));
  assert.equal(track.paused, false);
  settings({muted: true, volume: .6});
  assert.equal(track.paused, true);
  settings({muted: false, volume: .6});
  assert.equal(track.paused, false);
  audio.dispose();
  audio.setMenuActive(true);
  assert.equal(track.paused, true);
  assert.equal(track.removed, true);
});

test("selection, confirm and back cues are distinct and never triggered during play", () => {
  const { audio, tones, progressTime } = fixture();
  audio.setMenuActive(true);
  audio.unlock();
  audio.sound("select");
  audio.sound("select"); // adjacent navigation events do not stack clicks
  assert.deepEqual(tones, [0]);
  progressTime(1);
  audio.sound("confirm");
  audio.sound("back");
  assert.deepEqual(tones, [0, 1, 1.055, 1]);
  audio.setMenuActive(false);
  audio.sound("select");
  assert.equal(tones.length, 4);
});
