import test from "node:test";
import assert from "node:assert/strict";
import { createSectionMenuMusic } from "../public/section-menu-music.js";

function events() {
  const handlers = new Map();
  return {
    addEventListener(type, cb) {
      if (!handlers.has(type)) handlers.set(type, new Set());
      handlers.get(type).add(cb);
    },
    removeEventListener(type, cb) { handlers.get(type)?.delete(cb); },
    emit(type, e={}) { for (const run of [...(handlers.get(type) ?? [])]) run(e); },
  };
}

function fixture(saving={volume:.8,muted:false}) {
  const track = {...events(), paused:true, requests:[], position:11.05, attributes:{},
    setAttribute(key,v) { this.attributes[key]=v; },
    play() {
      return new Promise((ok,fail)=>this.requests.push({
        fail,
        start:()=>{this.paused=false;this.emit("play");ok();},
      }));
    },
    pause() { this.paused=true; },
    remove() { this.removed=true; },
  };
  const page = {
    ...events(), hidden:false,
    defaultView:{...events(),localStorage:{getItem:key=>{
      assert.equal(key,"moonybaboon.micro.audio");
      return JSON.stringify(saving);
    }}},
    body:{append: node=>assert.equal(node,track)},
    createElement: tag=>{assert.equal(tag,"audio");return track;},
  };
  return {page, track, music:createSectionMenuMusic(page), view:page.defaultView, saving};
}

test("room transport reuses the Lab theme at a lower fraction of saved audio volume",()=>{
  const {track,music,view}=fixture();
  assert.match(track.src,/audio\/the-great-experiment\.mp3$/);
  assert.equal(track.loop,true);
  assert.equal(track.hidden,true);
  assert.equal(track.attributes["aria-hidden"],"true");
  assert.ok(Math.abs(track.volume-.128)<.00001);
  assert.equal(track.requests.length,0);
  music.sync(true);
  assert.equal(track.requests.length,1);
  view.emit("keydown",{isTrusted:true,repeat:true});
  view.emit("pointerup",{isTrusted:false});
  assert.equal(track.requests.length,1);
});

test("exit and foreground restore preserve the playhead, not gameplay audio",async()=>{
  const {page,track,music}=fixture();
  music.sync(true);
  track.requests[0].start();
  await Promise.resolve();
  music.sync(false);
  assert.equal(track.paused,true);
  assert.equal(track.position,11.05);
  page.hidden=true;page.emit("visibilitychange");
  music.sync(true);
  assert.equal(track.requests.length,1);
  page.hidden=false;page.emit("visibilitychange");
  assert.equal(track.requests.length,2);
  assert.equal(track.position,11.05);
  track.requests[1].start();
  assert.equal(track.paused,false);
  page.hidden=true;page.emit("visibilitychange");
  assert.equal(track.paused,true);
});

test("browser policy refusal and stale starts cannot override current menu state",async()=>{
  const {track,music,view}=fixture();
  music.sync(true);
  track.requests[0].fail(new Error("autoplay policy"));
  await Promise.resolve();
  music.sync(true);
  assert.equal(track.requests.length,1);
  view.emit("pointerdown",{isTrusted:true});
  assert.equal(track.requests.length,2);
  music.sync(false);
  track.requests[1].start(); // browser resumes a prior request late
  await Promise.resolve();
  assert.equal(track.paused,true);
  assert.equal(track.requests.length,2);
});

test("storage mute and cached page navigation stop cleanly and disposal removes the element",async()=>{
  const {track,music,view,saving}=fixture({volume:.5,muted:true});
  music.sync(true);
  assert.equal(track.muted,true);
  assert.equal(track.requests.length,0);
  saving.muted=false;view.emit("storage",{key:"moonybaboon.micro.audio"});
  assert.equal(track.requests.length,1);
  track.requests[0].start();
  await Promise.resolve();
  view.emit("pagehide",{persisted:true});
  assert.equal(track.paused,true);
  assert.notEqual(track.removed,true);
  view.emit("pageshow",{persisted:true});
  assert.equal(track.requests.length,2);
  view.emit("pagehide",{persisted:false});
  assert.equal(track.removed,true);
  track.requests[1].start();
  await Promise.resolve();
  assert.equal(track.paused,true);
  view.emit("pageshow",{persisted:true});
  assert.equal(track.requests.length,2);
});
