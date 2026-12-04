import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatchAudio } from '../public/football/match-audio.js';

test('the derby has no looped crowd bed, but keeps game cues and pauses new sounds', () => {
  const sources = [];
  const param = () => ({ value: 0, exponentialRampToValueAtTime() {}, setValueAtTime() {} });
  const node = () => ({
    connect(n) { return n; },
    gain: param(), frequency: param(), Q: param(),
    loop: false, start() {}, stop() {},
  });
  const saved = globalThis.AudioContext;
  globalThis.AudioContext = class {
    state = 'running';
    sampleRate = 100;
    currentTime = 1;
    destination = node();
    createGain() { return node(); }
    createBiquadFilter() { return node(); }
    createBuffer(_channels, len) { return {getChannelData: () => new Float32Array(len)}; }
    createBufferSource() { const n=node(); sources.push(n); return n; }
    createOscillator() { const n=node(); sources.push(n); return n; }
  };
  try {
    const audio=createMatchAudio();
    audio.init();
    assert.equal(sources.length,0);
    audio.step(.9);
    audio.event(1);
    audio.event(2);
    assert.equal(sources.length,6);
    assert(sources.every(n=>!n.loop));
    audio.stop();
    audio.event(1);
    assert.equal(sources.length,6);
    audio.init();
    audio.event(0);
    assert.equal(sources.length,9);
  } finally { globalThis.AudioContext=saved; }
});
