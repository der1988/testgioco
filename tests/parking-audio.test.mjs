import test from "node:test";
import assert from "node:assert/strict";
import { createParkingAudio } from "../public/circuito/audio.js";

function fake() {
  const oscillators = [], noises = [], gains = [], colors = [], filters = [];
  function param() {
    return {
      value: 0, steps: [],
      setTargetAtTime(value) { this.steps.push(value); this.value = value; },
      setValueAtTime(value) { this.steps.push(value); this.value = value; },
      exponentialRampToValueAtTime(value) { this.steps.push(value); this.value = value; },
    };
  }
  function base(obj = {}) {
    return { connected: [], ...obj,
      connect(next) { this.connected.push(next); return next; },
      disconnect() { this.detached = true; },
    };
  }
  function source(items) {
    const n = base({ frequency: param(),
      start() { this.starts = (this.starts ?? 0) + 1; },
      stop() { this.stops = (this.stops ?? 0) + 1; },
      setPeriodicWave(wave) { this.wave = wave; },
    });
    items.push(n);
    return n;
  }
  const a = {
    state:"suspended", currentTime:0, sampleRate:4800, destination:base(), gains, oscillators, noises, colors, filters,
    createGain() { const n=base({gain:param()}); gains.push(n); return n; },
    createBiquadFilter() { const n=base({frequency:param(),Q:param()}); filters.push(n);return n; },
    createBufferSource() { return source(noises); },
    createOscillator() { return source(oscillators); },
    createPeriodicWave(r,i) { colors.push({r,i}); return colors.at(-1); },
    createBuffer(_c,n) { const data=new Float32Array(n); return { data,getChannelData:()=>data }; },
    createStereoPanner() { return base({pan:param()}); },
    createDynamicsCompressor() { return base({threshold:param(),knee:param(),ratio:param(),attack:param(),release:param()}); },
    resume() { this.state="running"; return Promise.resolve(); },
    close() { this.state="closed"; return Promise.resolve(); },
  };
  return a;
}
const idle = { x:160, y:90, gear:1, rpm:850, speed:0, throttle:0, skid:0, scrape:0, condition:1 };
function fixture() {
  const a = fake();
  const audio = createParkingAudio(() => a);
  audio.unlock();
  return {a, audio};
}
const amplitude = (source) => source.connected[0].connected[0].gain.value;

test("no Web Audio creation before explicit unlock and it is created only once", () => {
  const a = fake();
  let created=0;
  const audio=createParkingAudio(() => {created++;return a;});
  audio.update({car:idle},1/60);
  audio.silence();
  assert.equal(created,0);
  audio.unlock();
  audio.unlock();
  assert.equal(created,1);
  assert.equal(a.state,"running");
  const [base] = a.colors;
  assert.ok(Math.hypot(base.r[4],base.i[4]) > Math.hypot(base.r[2],base.i[2]) * 6);
  assert.equal(a.oscillators.length,3);
  assert.equal(a.noises.length,4);
});

test("true RPM raises combustion cycle rate and accelerator adds load; gear changes duck combustion", () => {
  const {a,audio}=fixture(), engine=a.oscillators[0];
  audio.update({car:idle},1/60);
  const rest=engine.frequency.value, quiet=amplitude(engine);
  const accelerating={...idle,rpm:4200,throttle:.85,speed:90};
  audio.update({car:accelerating},1/60);
  assert.ok(engine.frequency.value > rest*4);
  const louder=amplitude(engine);
  assert.ok(louder > quiet*2);
  audio.update({car:{...accelerating,gear:2,rpm:3000}},1/60);
  assert.ok(amplitude(engine)<louder*.65);
  assert.ok(engine.frequency.value<30);
  for(let i=0;i<20;i++)audio.update({car:{...accelerating,gear:2,rpm:3000}},1/60);
  assert.ok(amplitude(engine)>louder*.80);
});

test("roll, handbrake squeal and wall scrape use separate voices and do not squeal whilst stationary", () => {
  const {a,audio}=fixture(), [,,squeal]=a.oscillators, [,roll,rubber,wall]=a.noises;
  audio.update({car:{...idle,skid:1,handbrake:true}},1/60);
  assert.equal(amplitude(squeal),0);
  assert.equal(amplitude(rubber),0);
  audio.update({car:{...idle,speed:100,skid:.8,scrape:.65,handbrake:true}},1/60);
  assert.ok(amplitude(roll)>.06);
  assert.ok(amplitude(squeal)>.02);
  assert.ok(amplitude(rubber)>.06);
  assert.ok(amplitude(wall)>.04);
  audio.update({car:{...idle,speed:100}},1/60);
  assert.equal(amplitude(squeal),0);
  assert.equal(amplitude(wall),0);
});

test("additional collisions, debris and scrapes have bounded rate, different modes and deduplicate events", () => {
  const {a,audio}=fixture();
  const a0=a.oscillators.length, n0=a.noises.length;
  const impact={kind:"impact",power:.8,x:171,y:90}, detach={kind:"detach",power:.7,x:181,y:90};
  const scrape={kind:"scrape",power:.35,x:149,y:94};
  audio.update({car:idle,events:[impact,detach,scrape]},1/60);
  assert.equal(a.oscillators.length,a0+4); // one low thud, three inharmonic metal overtones
  assert.equal(a.noises.length,n0+3);
  audio.update({car:idle,events:[impact,detach,scrape, {...impact}]},1/60);
  assert.equal(a.noises.length,n0+3);
});

test("silence ramps the master down, later active-room update restores it and dispose is final", () => {
  const {a,audio}=fixture();
  audio.update({car:idle},1/60);
  assert.equal(a.gains[0].gain.value,.68);
  audio.silence();
  assert.equal(a.gains[0].gain.value,0);
  audio.update({car:idle},1/60);
  assert.equal(a.gains[0].gain.value,.68);
  audio.dispose();
  audio.unlock();
  audio.update({car:idle},1/60);
  assert.equal(a.state,"closed");
  assert.ok([...a.noises,...a.oscillators].every(n=>n.stops===1));
});

test("the pedal that drives reverse also loads the motor instead of sounding like coasting", () => {
  const {a,audio}=fixture(), engine=a.oscillators[0];
  const reverse={...idle,gear:-1,speed:-24,rpm:2250,brake:0};
  audio.update({car:reverse},1/60);
  const coast=amplitude(engine);
  audio.update({car:{...reverse,brake:1}},1/60);
  assert.ok(amplitude(engine)>coast*2);
});

test("dirt and shallow water color the roll and tires fall silent off the ground", () => {
  const {a,audio}=fixture(), [,roll,rubber]=a.noises;
  const moving={...idle,speed:90,rpm:2600,skid:.7,grounded:true,surface:"asphalt"};
  audio.update({car:moving},1/60);
  const roadFrequency=roll.connected[0].frequency.value, roadSlip=amplitude(rubber);
  audio.update({car:{...moving,surface:"dirt"}},1/60);
  assert.notEqual(roll.connected[0].frequency.value,roadFrequency);
  assert.ok(amplitude(rubber)<roadSlip*.55);
  audio.update({car:{...moving,surface:"air",grounded:false,z:6,vz:-11}},1/60);
  assert.equal(amplitude(roll),0);
  assert.equal(amplitude(rubber),0);
  const n=a.noises.length;
  audio.update({car:{...moving,surface:"water"}},1/60);
  assert.equal(a.noises.length,n+1);
  assert.ok(roll.connected[0].frequency.value>roadFrequency+150);
});
