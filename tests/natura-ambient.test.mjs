import test from "node:test";
import assert from "node:assert/strict";
import { habitatSoundProfiles, labSound } from "../public/insect/sound.js";
import { specimenKinds } from "../public/insect/specimens.js";

function fakeAudio() {
  const sources = [], filters = [], gains = [];
  function param(value = 0) {
    return {
      value, ramps: [], setValueAtTime(v,t) { this.ramps.push(["set",v,t]); },
      exponentialRampToValueAtTime(v,t) { this.ramps.push(["exp",v,t]); },
      setTargetAtTime(v,t) { this.ramps.push(["target",v,t]); },
      cancelScheduledValues(t) { this.ramps.push(["cancel",t]); },
    };
  }
  function node(data = {}) { return {...data, connect(n) {this.target = n; return n;}, disconnect(){this.detached=true;}}; }
  function source(type) {
    const n = node({type, frequency: param(),
      start(t) {this.started=t;}, stop(t) {this.stops.push(t);this.end=t;}, stops: [],
    });
    sources.push(n);
    return n;
  }
  const context = {
    state: "running", currentTime: 0, sampleRate: 300, destination: node(),
    createGain() {const n = node({gain:param(1)}); gains.push(n); return n;},
    createOscillator() {return source("osc");},
    createBiquadFilter() {const n=node({frequency:param(),Q:param()}); filters.push(n); return n;},
    createBufferSource() {return source("noise");},
    createBuffer(_n, len) {const data = new Float32Array(len);return { getChannelData: () => data };},
    resume() {this.state="running"; return Promise.resolve();},
    close() {this.state="closed"; return Promise.resolve();},
  };
  return {
    context,sources,filters,gains,
    advance(dt) {
      context.currentTime += dt;
      for(const src of sources)
        if (!src.ended && src.end <= context.currentTime) {src.ended = true;src.onended?.();}
    },
  };
}

function fixture() {
  const fake = fakeAudio();
  const audio = labSound(() => fake.context);
  audio.enable();
  return { audio, ...fake,
    inRoom(kind, seconds, info) {
      for(let j=0;j<Math.round(60*seconds);j++){
        fake.advance(1/60);
        audio.habitat(kind, 1/60, info);
      }
    },
  };
}

test("all visible Natura experiments have their own distinct low background profile", () => {
  const signatures = new Set();
  for (const kind of specimenKinds) {
    const f = fixture();
    f.inRoom(kind, 1.2);
    assert.ok(habitatSoundProfiles[kind], `missing profile for ${kind}`);
    assert.equal(f.filters.length,1, `one sparse bed for ${kind}`);
    signatures.add(f.filters[0].frequency.ramps[0][1].toFixed(3));
    const peak = f.gains[1].gain.ramps[1][1];
    assert.ok(peak * f.gains[0].gain.value < .020);
  }
  assert.equal(signatures.size,specimenKinds.length);
});

test("reactions are edge-triggered and the fly has sparse movement sound, not a persistent buzz", () => {
  const f = fixture();
  f.inRoom(10,.20,{action:true});
  assert.equal(f.filters.length,1);
  f.inRoom(10,.20,{action:true});
  assert.equal(f.filters.length,1);
  f.inRoom(10,.11);
  assert.equal(f.filters.length,2); // first room bed
  f.inRoom(10,.16,{action:true});
  assert.equal(f.filters.length,3); // second, separate action
  const a=f.filters.length;
  f.inRoom(10,4,{moving:1});
  assert.ok(f.filters.length-a<=4);
});

test("room changes cut the previous room's tail and paused rooms schedule nothing", () => {
  const f = fixture();
  f.inRoom(11,.65);
  const old = f.sources[0];
  assert.ok(old && !old.ended);
  f.inRoom(12,.1);
  assert.ok(old.ended);
  assert.ok(old.stops.length > 1);
  const total = f.sources.length;
  f.inRoom(12,2,{paused:true,moving:1,action:true,fix:true});
  assert.equal(f.sources.length,total);
  f.inRoom(12,1.3);
  assert.ok(f.sources.length>total);
  f.audio.habitat(-1,0);
  assert.ok(f.sources.at(-1).stops.length>1);
});

test("mute, volume zero and suspension gate habitat, one-shots, shell and chase; preferences persist across suspension", () => {
  const f = fixture();
  f.audio.setPreferences({volume:.5});
  assert.equal(f.gains[0].gain.value,.21);
  f.audio.chase(true);
  assert.ok(f.sources.length);
  const before = f.sources.length;
  const trigger = ()=> {
    f.audio.play(1,"land");
    f.audio.shellTap({type:"shell-tap",frequency:600,force:.6,bed:"rock"});
    f.audio.chase(true);
    f.inRoom(1,1,{moving:true});
  };
  f.audio.setPreferences({muted:true});
  trigger();
  assert.equal(f.sources.length,before);
  assert.equal(f.gains[0].gain.value,0);
  f.audio.setPreferences({muted:false,volume:0});
  trigger();
  assert.equal(f.sources.length,before);
  f.audio.setPreferences({volume:.5});
  f.audio.suspend(true);
  trigger();
  assert.equal(f.sources.length,before);
  f.audio.suspend(false);
  assert.equal(f.gains[0].gain.value,.21);
  trigger();
  assert.ok(f.sources.length>before);
  f.audio.dispose();
  assert.equal(f.context.state,"closed");
});

test("returning from an embedded habitat never closes the arcade's borrowed audio context", () => {
  const parent = fixture();
  const child = labSound(() => { throw new Error("expected the shared context"); }, parent.context);
  child.enable();
  child.play(1, "land");
  assert.ok(parent.sources.length);
  child.dispose();
  assert.equal(parent.context.state, "running");
  parent.audio.dispose();
});
