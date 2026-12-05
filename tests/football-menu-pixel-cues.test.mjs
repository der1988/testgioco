import test from "node:test";
import assert from "node:assert/strict";
import {createFootballMenuAudio} from "../public/football/menu-audio.js";

function fixture(){
  const view=new EventTarget(), page=new EventTarget();
  let time=0, settings=null, plays=0;
  const samples=[];
  const track=Object.assign(new EventTarget(), {
    paused:true, ended:false, muted:false, setAttribute(){},
    play(){plays++;this.paused=false;return Promise.resolve();},
    pause(){this.paused=true;},remove(){},
  });
  page.defaultView=view;page.hidden=false;page.body={append(){}};
  page.createElement=()=>track;
  view.localStorage={getItem:()=>JSON.stringify(settings)};
  view.AudioContext=class {
    state="running";
    destination={};
    get currentTime(){return time;}
    createGain(){
      const envelope={level:0,gain:{
        setValueAtTime(){},
        exponentialRampToValueAtTime(n){envelope.level=Math.max(envelope.level,n);},
      },connect(){},disconnect(){}};
      return envelope;
    }
    createOscillator(){
      const oscillator={from:0,to:0,type:"sine",frequency:{
        setValueAtTime(n){oscillator.from=n;},
        exponentialRampToValueAtTime(n){oscillator.to=n;},
      },connect(envelope){oscillator.envelope=envelope;},disconnect(){},
      start(when){samples.push([oscillator.type,oscillator.from,oscillator.to,when,oscillator.envelope.level]);},
      stop(){}};
      return oscillator;
    }
    close(){return Promise.resolve();}
  };
  return {
    audio:createFootballMenuAudio(page),samples,track,
    advance(delta=1){time+=delta;},
    settings(value){
      settings=value;
      view.dispatchEvent(Object.assign(new Event("storage"),{key:"moonybaboon.micro.audio"}));
    },
    plays:()=>plays,
  };
}

test("navigation, apply, back, value, disabled and destructive actions have distinct gentle motifs",()=>{
  const rig=fixture(),{audio,samples}=rig;
  audio.setMenuActive(true);audio.unlock();
  const motifs=new Map();
  for(const name of ["select","confirm","back","adjust","disabled","destructive"]){
    rig.advance();
    const before=samples.length;
    audio.sound(name);
    motifs.set(name,samples.slice(before).map(([patch,from,to])=>[patch,from,to]));
  }
  assert.equal(new Set([...motifs.values()].map(x=>JSON.stringify(x))).size,6);
  assert(motifs.get("confirm").at(-1)[2]>motifs.get("confirm")[0][2]);
  assert(motifs.get("back")[0][2]<motifs.get("back")[0][1]);
  assert(motifs.get("adjust").some(([type])=>type==="square"));
  assert(motifs.get("disabled")[0][1]<motifs.get("back")[0][2]);
  assert(motifs.get("destructive").at(-1)[2]<motifs.get("destructive")[0][1]);
  assert(samples.every(sample=>sample[4]<.063));
  rig.advance();
  const length=samples.length;
  audio.sound("adjust");audio.sound("adjust");audio.sound("select");
  assert.equal(samples.length,length+2);
});

test("pause menus can play cues without playing the menu playlist",()=>{
  const rig=fixture(),{audio,track,samples}=rig;
  audio.setEffectsActive(true);audio.unlock();audio.sound("confirm");
  assert.equal(rig.plays(),0);
  assert(track.paused);assert.equal(samples.length,2);
  rig.advance();
  rig.settings({muted:true});audio.sound("back");
  assert.equal(samples.length,2);
  rig.settings({muted:false,volume:.34});audio.sound("back");
  assert.equal(samples.length,3);assert(samples.at(-1)[4]<.026);
  rig.advance();
  audio.setEffectsActive(false);audio.sound("confirm");
  assert.equal(samples.length,3);
  assert.equal(rig.plays(),0);
});
