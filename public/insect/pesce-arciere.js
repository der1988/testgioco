import { disk, line, rect } from "./art.js";

const clamp = (v, min, max) => Math.max(min, Math.min(v, max));
const water = 54, gravity = 220;
const templates = [{x: 91, y: 26}, {x: 161, y: 33}, {x: 240, y: 21}];
function sampleAim(aim, previous) {
  if (!aim || Math.hypot(aim.x, aim.y) < 0.19) return previous;
  const x = clamp(aim.x, -1, 1);
  const y = Math.min(-0.3, aim.y);
  const magnitude = Math.hypot(x, y);
  return { x: x / magnitude, y: y / magnitude };
}
function spawnShot(state, dose, spread = 0) {
  const x = state.aim.x + spread, y = state.aim.y;
  const magnitude = Math.hypot(x, y);
  const speed = 103 + dose * 140;
  return { x: state.x + 7 * state.aim.x, y: state.y + 7 * state.aim.y,
    vx: x / magnitude * speed, vy: y / magnitude * speed, age: 0, trail: [], active: spread === 0 };
}
export function createPesceArciere() {
  const leaves = templates.map((p) => ({...p, homeX:p.x, homeY:p.y, mode:"attached", age:0, vx:0, vy:0}));
  const state = {
    x: 90, y: 107, facing: 1, swim: 0, aim: {x:0, y:-1},
    dose: 0, charging: false, particles: [], leaves, rings: [],
  };
  let time = 0, hold = 0, peak = 0;
  function step(dt, { x = 0, y = 0, aim, action = false, pressure = +action } = {}) {
    dt = clamp(dt, 0, 0.05);
    if (!dt) return;
    time += dt;
    const scale = Math.max(1, Math.hypot(x, y));
    state.x = clamp(state.x + x / scale * dt * 62, 16, 304);
    state.y = clamp(state.y + y / scale * dt * 52, water + 8, 160);
    state.swim += Math.min(1, Math.hypot(x,y)) * 18 * dt;
    if (Math.abs(x) > 0.13) state.facing = Math.sign(x);
    state.aim = sampleAim(aim, state.aim);
    const inputPressure = clamp(pressure, 0, 1);
    const trigger = action || inputPressure > 0.09;
    if (trigger) {
      hold += dt;
      peak = Math.max(peak, inputPressure || +action);
      state.dose = Math.min(1, peak * (0.32 + Math.min(0.68, hold * 1.25)));
    } else if (state.charging) {
      state.particles.push(spawnShot(state,state.dose), spawnShot(state,state.dose*0.9,-0.05),
        spawnShot(state,state.dose*0.87,0.06));
      if (state.particles.length > 30) state.particles.splice(0, state.particles.length - 30);
      state.dose = 0; peak = 0; hold = 0;
    }
    state.charging = trigger;
    for (const drop of state.particles) {
      const oldX = drop.x, oldY = drop.y;
      drop.age += dt;
      drop.x += drop.vx * dt;
      drop.y += drop.vy * dt + gravity * dt * dt * 0.5;
      drop.vy += gravity * dt;
      if (!drop.trail.length || drop.age - drop.trail.at(-1).time >= 0.033) {
        drop.trail.push({x:oldX, y:oldY, time:drop.age});
        if (drop.trail.length > 5) drop.trail.shift();
      }
      if (oldY >= water && drop.y < water || oldY < water && drop.y >= water) {
        state.rings.push({x:drop.x, age:0});
        if (oldY < water && drop.y >= water) drop.age = 2;
      }
      if (drop.active && oldY < water + 4)
        for (const leaf of leaves) {
          if (leaf.mode !== "attached") continue;
          const vx = drop.x-oldX, vy = drop.y-oldY;
          const near = clamp(((leaf.x-oldX)*vx+(leaf.y-oldY)*vy)/(vx*vx+vy*vy || 1),0,1);
          if (Math.hypot(leaf.x-oldX-near*vx,leaf.y-oldY-near*vy) > 5.3) continue;
          leaf.mode = "fall"; leaf.age = 0;
          leaf.vx = drop.vx * 0.10;
          leaf.vy = -9;
          drop.active = false;
          break;
        }
    }
    state.particles = state.particles.filter((p) => p.age < 1.55 && p.x >= 4 && p.x <= 316 && p.y >= 4 && p.y <= 173);
    for (const leaf of leaves) {
      leaf.age += dt;
      if (leaf.mode === "fall") {
        leaf.vy += 93 * dt;
        leaf.x += (leaf.vx + Math.sin(time*5+leaf.homeX)*10) * dt;
        leaf.y += leaf.vy * dt;
        if (leaf.y >= water) {
          leaf.mode = "drift"; leaf.age = 0; leaf.y = water;
          state.rings.push({x:leaf.x,age:0});
        }
      } else if (leaf.mode === "drift") {
        leaf.x += (12 + Math.sin(time*1.7)*3) * dt;
        leaf.y = water + Math.sin(time*3+leaf.homeX);
        if (leaf.x > 310 || leaf.age > 12) {
          leaf.mode = "attached"; leaf.x = leaf.homeX; leaf.y = leaf.homeY; leaf.age = 0;
        }
      }
    }
    for (const ring of state.rings) ring.age += dt;
    state.rings = state.rings.filter((r) => r.age < 0.64);
  }
  return { state, step, draw:(ctx,t=0)=>drawRoom(ctx,t,state) };
}
function ellipse(g,x,y,rx,ry,c) {
  for(let j=-ry;j<=ry;j++){
    const a=Math.floor(rx*Math.sqrt(1-(j/ry)**2));
    rect(g,x-a,y+j,2*a+1,1,c);
  }
}
function drawFish(g, s, t) {
  const facing = s.charging && Math.abs(s.aim.x) > 0.14 ? Math.sign(s.aim.x) : s.facing;
  const fin = Math.sin(t*5+s.swim)*2;
  const {x,y}=s;
  line(g,x-facing*6,y,x-facing*14,y-4+fin,"#466169");
  line(g,x-facing*6,y,x-facing*14,y+3+fin,"#466169");
  line(g,x-facing*13,y-4+fin,x-facing*13,y+3+fin,"#729298");
  ellipse(g,x,y,9,5,"#334d58");
  ellipse(g,x,y-1,8,4,"#9ab5ad");
  ellipse(g,x+facing,y+2,7,2,"#c4c6a9");
  for (const dx of [-5,0,4]) {
    const xx=x+facing*dx;
    line(g,xx,y-4,xx-facing,y-1,"#495d60");
  }
  rect(g,x+facing*6,y-2,2,2,"#304650");
  rect(g,x+facing*6,y-2,1,1,"#e1dba9");
  if (s.charging) {
    const shot=spawnShot(s,s.dose);
    for (let i=1;i<=5;i++) {
      const u=i*.064;
      const dx=shot.x+shot.vx*u, dy=shot.y+shot.vy*u+gravity*u*u/2;
      if(dx>7 && dx<313 && dy>6 && dy<171) rect(g,dx,dy,i%3?1:2,1,"#c9ddca");
    }
  }
}
function drawRoom(g, t, s) {
  rect(g,0,0,320,180,"#3b5555");
  rect(g,6,6,308,48,"#a4a58c");
  rect(g,6,18,308,35,"#afb196");
  rect(g,6,54,308,120,"#668b87");
  rect(g,6,88,308,86,"#5a7f7d");
  rect(g,6,133,308,41,"#507571");
  for(let i=0;i<76;i++){
    const x=9+(i*49)%300,y=60+(i*43)%109;
    rect(g,x+Math.sin(t*.8+i)*2,y,2+i%4,1,i%4?"#688984":"#84a198");
  }
  for(let i=0;i<12;i++)
    line(g,12+i*25,water+Math.sin(t*2+i),24+i*25,water+Math.sin(t*2+i),"#a3c4b1");
  for(let i=0;i<9;i++){
    const x=19+i*34,y=168;
    for(let k=0;k<4;k++){
      const end=x+(k-1.5)*7+Math.sin(t*1.2+i+k)*4;
      line(g,x,y,end,y-9-((i*3+k*7)%29),i%2?"#789876":"#517f70");
      rect(g,end-1,y-9-((i*3+k*7)%29),3,1,"#95a587");
    }
    ellipse(g,x,y,8,2,"#486866");
  }
  for (const p of templates) {
    line(g,p.x-8,6,p.x-2,p.y-4,"#747a60");
    line(g,p.x-2,p.y-4,p.x+4,p.y-9,"#747a60");
  }
  for (const leaf of s.leaves) {
    const flip=leaf.mode==="fall"?Math.sin(leaf.age*17):0.7;
    const tilt=leaf.mode==="attached"?Math.sin(t*1.8+leaf.x)*1.5:flip*2.5;
    ellipse(g,leaf.x,leaf.y,5,Math.abs(flip)<0.3?1:2,"#5c7757");
    line(g,leaf.x-4,leaf.y-tilt,leaf.x+4,leaf.y+tilt,"#75894e");
    rect(g,leaf.x-2,leaf.y-1,3,1,"#a6ab6f");
  }
  for (const ring of s.rings) {
    const r=3+ring.age*18;
    line(g,ring.x-r,water+1,ring.x-2,water+1,ring.age<.25?"#d2dec2":"#8dae9f");
    line(g,ring.x+2,water,ring.x+r,water,"#a7c7af");
  }
  drawFish(g,s,t);
  for (const drop of s.particles) {
    for(let i=0;i<drop.trail.length;i++){
      const p=drop.trail[i];
      rect(g,p.x,p.y,i%2?1:2,1,"#a6c8b7");
    }
    rect(g,drop.x,drop.y,drop.active?2:1,2,"#e0e8cb");
  }
}
export function drawPesceArcierePreview(g,t=0) {
  drawRoom(g,t,{
    x:91, y:92, facing:1, swim:t*2, aim:{x:0,y:-1}, charging:false, dose:.8,
    particles:[{x:91,y:29+(Math.sin(t*3)*0.5+0.5)*31,active:true,trail:[{x:91,y:69},{x:91,y:64},{x:91,y:60}]}],
    leaves:templates.map(p=>({...p,mode:"attached"})),rings:[],
  });
}
