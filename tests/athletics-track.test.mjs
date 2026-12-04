import { test } from "node:test";
import assert from "node:assert/strict";
import { track } from "../public/atletica/track.js";

const idle={x:0,y:0,rx:0,ry:0,l2:0,r2:0,a:false,b:false,ap:false,bp:false};
const byId=id=>track.find(event=>event.id===id);
const input=(game,patch)=>game.step(1/60,{...idle,...patch});
const run=(game,driver)=>{for(let k=0;k<1200&&!game.status();k++)input(game,driver(k,game.state));assert.ok(game.status());};
const cadence=k=>k%18===0?(k%36===0?{l2:1}:{r2:1}):{};

test("100 m needs alternating legs; the practice timer appears only at the finish",()=>{
  const game=byId("100m").create();
  for(let k=0;k<180;k++)input(game,{l2:1});
  assert.ok(game.state.x<36);
  assert.equal(game.status(),"");
  const sprint=byId("100m").create();
  run(sprint,cadence);
  assert.match(sprint.status(),/ s$/);
  input(sprint,{ap:true});
  assert.equal(sprint.status(),"");
  assert.equal(sprint.state.x,22);
});

test("clearing hurdles reduces contacts versus flat running",()=>{
  const flat=byId("ostacoli").create(), hurdles=byId("ostacoli").create();
  run(flat,cadence);
  run(hurdles,(k,s)=>{
    const h=s.hurdles.find(h=>h.x-4>s.x);
    return {...cadence(k),ry:h&&h.x-s.x<s.v*.3+4?-1:0};
  });
  assert.equal(flat.state.faults,flat.state.hurdles.length);
  assert.ok(hurdles.state.faults<flat.state.faults);
});

test("long jump measures an imprint and keeps it for the next attempt",()=>{
  const game=byId("salto-lungo").create();
  run(game,(k,s)=>({...cadence(k),ap:s.x>191&&s.takeoff===null,ry:s.x>191?-1:0}));
  assert.match(game.status(),/ m$/);
  assert.equal(game.state.imprints.length,1);
  input(game,{ap:true});
  assert.equal(game.state.imprints.length,1);
});

test("high jump turns approach and body control into a clear bar",()=>{
  const game=byId("salto-alto").create();
  run(game,(_,s)=>({x:1,y:s.x<133?-.6:0,ap:s.x>170&&!s.attempt,rx:.9,ry:-.9}));
  assert.equal(game.status(),"ASTICELLA SUPERATA");
  assert.ok(game.state.crossed&&!game.state.fell);
});

test("hammer rotates on circular input and lands after releasing the grip",()=>{
  const game=byId("martello").create();
  run(game,k=>({r2:k<105?1:0,rx:Math.cos(k/8),ry:Math.sin(k/8)}));
  assert.match(game.status(),/ m$/);
  assert.ok(game.state.flight.x>110);
  assert.equal(game.state.flight.z,0);
});

test("javelin flies on release after the virtual runway cadence",()=>{
  const game=byId("giavellotto").create();
  run(game,(k,s)=>({x:k%18<9?1:-1,r2:s.x<158?1:0,ry:-.4}));
  assert.match(game.status(),/ m$/);
  assert.ok(game.state.flight.x>177);
  assert.equal(game.state.flight.z,0);
});
