import { ball, clamp, type Ball, type Cartridge, type Controls, type Point, type Services } from "../kit";
import type { Pixels } from "../pixels";

const p = ["#183038", "#304f51", "#77978a", "#d0b38b", "#e7d7a8"] as const;
const F = { left: 13, right: 307, top: 30, bottom: 166 };
const noServices: Services = { effect() {}, sound() {} };
const palette = [
  ["#688681", "#9eb19b", "#d2caaa", "#496d69"],
  ["#71827d", "#aba290", "#d4c3a9", "#526d70"],
  ["#78918a", "#a9b69a", "#d9d3ac", "#5a7872"],
  ["#897c87", "#b8a2a3", "#dcc6af", "#616b78"],
] as const;
type Matter = Ball & {
  species: number; response: number; mass: number; drift: number; a: number; tint: number; flare: number;
};
type Pulse = { x: number; y: number; age: number; power: number; kind: "pull"|"push"|"release" };
const blend = (from: number, to: number, factor: number) => from + (to - from) * factor;
const TAU = Math.PI * 2;

function randomGenerator(start: number) {
  let n = start >>> 0;
  return () => {
    n = (Math.imul(1664525, n) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}
function asMatter(random: () => number, j: number): Matter {
  const species = j < 37 ? 0 : j < 58 ? 1 : j < 73 ? 2 : 3;
  const r = species === 0 ? 0.65 + random() * 1.1 :
    species === 1 ? 1.5 + random() * 1.6 : species === 2 ? 2.4 + random() * 1.6 : 3.8 + random() * 1.8;
  const x = 20 + random() * 280;
  const y = 35 + random() * 125;
  return {
    ...ball(x,y,r), species, response: .78 + random() * .36,
    mass: .55 + r * r * .26, drift: random() * TAU, a: random() * TAU, tint: j % palette.length, flare: 0,
  };
}
function turn(a: number, b: number) { return Math.atan2(Math.sin(b-a), Math.cos(b-a)); }
function bodyStep(b: Matter, dt: number) {
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  const left = F.left + b.r, right = F.right - b.r;
  const top = F.top + b.r, bottom = F.bottom - b.r;
  if (b.x < left || b.x > right) {
    b.x = clamp(b.x,left,right);
    b.vx *= -.66;
  }
  if (b.y < top || b.y > bottom) {
    b.y = clamp(b.y,top,bottom);
    b.vy *= -.66;
  }
}

export function createGravity(fx: Services = noServices, seed = 937) {
  const random = randomGenerator(seed);
  const state = {
    core: ball(160,98,5), aim: {x: 1,y: 0}, focus: {x:170,y:98},
    bits: Array.from({length:89}, (_, j) => asMatter(random,j)),
    time: 0, pull: 0, push: 0, field: 0, charge: 0,
    gathered: 0, cues: [] as Pulse[],
  };
  let polarity = 0, audioWait = 0;

  function pulse(x: number, y: number, power: number, kind: Pulse["kind"]) {
    if (state.cues.length > 6) state.cues.shift();
    state.cues.push({x,y,age:0,power,kind});
  }

  function tick(dt: number, i: Controls) {
    state.time += dt;
    audioWait = Math.max(0, audioWait - dt);
    const {core, aim} = state;
    const movement = Math.max(1,Math.hypot(i.x,i.y));
    core.x = clamp(core.x + i.x * 85 * dt / movement,18,302);
    core.y = clamp(core.y + i.y * 85 * dt / movement,35,160);
    const ax = i.rx ?? 0, ay = i.ry ?? 0;
    const m = Math.hypot(ax,ay);
    if (m > .13) { aim.x = ax/m; aim.y = ay/m; }
    state.focus.x = clamp(core.x + aim.x * 10,16,304);
    state.focus.y = clamp(core.y + aim.y * 10,33,163);

    const previous = state.pull;
    const strength = state.pull = clamp(i.rightTrigger ?? Number(i.held("a")),0,1);
    const repel = state.push = clamp(i.leftTrigger ?? Number(i.held("s")),0,1);
    state.field = strength * strength - repel * repel;
    const onset = Math.abs(state.field) > .085 ? Math.sign(state.field) : 0;
    const release = state.charge > .055 && previous > .04 && strength <= .04 && repel <= .04;
    const releasedPower = state.charge;
    if (state.field > .018) state.charge = blend(state.charge,strength,Math.min(1,dt*11));
    else state.charge = 0;
    if (onset && onset !== polarity) {
      pulse(state.focus.x,state.focus.y,Math.abs(state.field),onset > 0 ? "pull" : "push");
      if (!audioWait) {
        fx.sound("micro",onset > 0 ? 2 : 5);
        audioWait = .32;
      }
    }
    polarity = onset;

    let count = 0, sent = 0;
    for (const b of state.bits) {
      const dx = state.focus.x - b.x, dy = state.focus.y - b.y;
      const d = Math.hypot(dx,dy), g = Math.max(1.7,d);
      const n = d > .002 ? {x:dx/g, y:dy/g} : {x:Math.cos(b.drift), y:Math.sin(b.drift)};
      const idle = 3.15 + b.species * .28;
      b.vx += Math.cos(state.time*.72+b.drift) * idle * dt;
      b.vy += Math.sin(state.time*.84+b.drift*1.17) * idle * dt;
      if (Math.abs(state.field) > .001) {
        const mass = Math.max(.65,b.mass);
        const shell = b.r + 4.3;
        const center = state.field > 0 ? clamp((d-shell)/9,-.35,1) : 1;
        const force = state.field * 405 * b.response * center / (mass * Math.max(1,d/47));
        b.vx += n.x * force * dt; b.vy += n.y * force * dt;
        // A little rotation keeps light particles from collapsing into a dot.
        const eddy = Math.abs(force) * .10 * Math.max(0,1-d/61);
        b.vx -= n.y * eddy * dt; b.vy += n.x * eddy * dt;
      }
      const damping = Math.exp(-dt * (.62 + Math.max(0,state.field)*3.1 + Math.max(0,-state.field)*.9));
      b.vx *= damping;
      b.vy *= damping;
      if (d < 44) count++;
      if (release && d < 48) {
        const speed = (105+171*releasedPower) / (.80+Math.sqrt(b.mass)*.34);
        const offAxis = (b.tint-1.5) * 2.1;
        b.vx = aim.x * speed - aim.y * offAxis;
        b.vy = aim.y * speed + aim.x * offAxis;
        b.flare = .6;
        sent++;
      }
      const speed = Math.hypot(b.vx,b.vy);
      if (speed > 1.75) {
        b.a += turn(b.a,Math.atan2(b.vy,b.vx)) * Math.min(1,dt*(3.8+speed*.04));
      } else {
        b.a += dt * Math.sin(b.drift + state.time*.65)*.22;
      }
      b.flare = Math.max(0,b.flare-dt);
      bodyStep(b,dt);
    }
    state.gathered = count;
    if (sent) {
      pulse(state.focus.x,state.focus.y,releasedPower,"release");
      fx.sound("micro",3+Math.round(releasedPower*7));
      audioWait = .29;
    }
    for (const v of state.cues) v.age += dt;
    state.cues = state.cues.filter(v => v.age < .77);
  }
  return {
    sandbox: true, state,
    step(dt: number,i: Controls) {
      let left = clamp(dt,0,.065);
      while (left > 1e-8) {
        const substep = Math.min(left,1/120);
        tick(substep,i); left -= substep;
      }
    },
    draw(d: Pixels) { drawSlide(d,state); },
    hud: () => "ATTIRA " + Math.round(state.pull*100) + "% / RESPINGI " + Math.round(state.push*100) + "%",
    score: () => 0,
    outcome: () => undefined,
  };
}
type Scene = ReturnType<typeof createGravity>["state"];
function dot(d: Pixels,x: number,y: number,s: number,c: string) { d.rect(x,y,s,1,c); }
function line(d: Pixels,a: Point,b: Point,c: string) {
  const n = Math.max(1,Math.ceil(Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))));
  for(let j=0;j<=n;j++)dot(d,blend(a.x,b.x,j/n),blend(a.y,b.y,j/n),1,c);
}
function ring(d: Pixels,x: number,y: number,r: number,c: string,half = false,t = 0) {
  const n=Math.max(16,Math.round(r*4.9));
  for(let j=0;j<n;j++){
    if(half && j%9>4)continue;
    const a=TAU*j/n+t;
    dot(d,x+Math.cos(a)*r,y+Math.sin(a)*r,1,c);
  }
}
function oval(d: Pixels,x: number,y: number,rx: number,ry: number,c: string) {
  for(let j=-ry;j<=ry;j++){
    const span=Math.floor(rx*Math.sqrt(1-(j/ry)**2));
    dot(d,x-span,y+j,2*span+1,c);
  }
}
function pose(b: Matter,f: number,s: number,t: number): Point {
  const a=b.a+Math.sin(t*1.91+b.drift)*.16;
  const u=Math.cos(a),v=Math.sin(a);
  return {x:b.x+u*f-v*s,y:b.y+v*f+u*s};
}
function liveInk(d: Pixels,b: Matter,time: number) {
  const [outer,inner,light,shadow] = palette[b.tint];
  if (b.flare > .19 && b.r > 2) {
    const s = .095 + b.flare*.075;
    line(d,{x:b.x-b.vx*s,y:b.y-b.vy*s},b,"#74968c");
  }
  if (b.species === 0) {
    dot(d,b.x,b.y,b.r>1.35?2:1,Math.sin(time*2.7+b.drift)>.45 ? light : outer);
    return;
  }
  const flex = 1+Math.sin(time*(2.2+b.species*.32)+b.drift)*.15;
  if (b.species === 1) {
    const f = b.r*1.36, first = pose(b,-f,0,time), last = pose(b,f,0,time);
    line(d,{x:first.x,y:first.y+1},{x:last.x,y:last.y+1},shadow);
    line(d,first,last,outer);
    line(d,pose(b,-f*.48,-.6,time),pose(b,f*.46,-.6,time),inner);
    const end = pose(b,-f-3,Math.sin(time*8+b.drift)*1.3,time);
    line(d,first,end,"#69887d");
    dot(d,last.x,last.y,1,light);
    return;
  }
  if (b.species === 3 && b.tint % 2 === 0) {
    const first = pose(b,-b.r*.51,0,time), last = pose(b,b.r*.51,0,time);
    const r = Math.max(2,Math.round(b.r*.66*flex));
    oval(d,first.x,first.y,r,r,outer); oval(d,last.x,last.y,r,r,outer);
    oval(d,first.x-.5,first.y-1,r-1,Math.max(1,r-1),inner);
    oval(d,last.x-.5,last.y-1,r-1,Math.max(1,r-1),inner);
    dot(d,first.x,first.y,1,light);dot(d,last.x,last.y,1,light);
    return;
  }
  const length=Math.max(2,Math.round(b.r*1.12*flex));
  for(let j=-length;j<=length;j++){
    const s=Math.max(1,Math.round(b.r*Math.sqrt(1-(j/(length+1))**2)));
    for(let k=-s;k<=s;k++){
      const v=pose(b,j,k,time);
      dot(d,v.x,v.y,1,Math.abs(k)===s?outer:k<0?inner:shadow);
    }
  }
  const granule=pose(b,b.r*.33,-1,time);dot(d,granule.x,granule.y,b.r>4?2:1,light);
  if (b.species === 3) {
    for(let j=0;j<7;j++){
      const a=TAU*j/7 + b.a;
      const t=1+Math.sin(time*9 + j + b.drift)*.8;
      line(d,{x:b.x+Math.cos(a)*b.r,y:b.y+Math.sin(a)*b.r},
        {x:b.x+Math.cos(a)*(b.r+t),y:b.y+Math.sin(a)*(b.r+t)},"#879c93");
    }
  }
}
function drawSlide(d: Pixels,s: Scene) {
  d.rect(0,0,320,180,p[0]);
  d.rect(7,29,306,138,"#405f5f");
  d.rect(10,31,300,133,"#3e5e5d");
  d.rect(11,33,298,28,"#496b68");
  d.rect(11,61,298,51,"#436462");
  d.rect(11,114,298,47,"#365656");
  for(let j=0;j<63;j++){
    const x=16+(j*47+j*j*7)%286,y=35+(j*53)%123;
    dot(d,x+Math.sin(s.time*.46+j)*2,y,1+j%4,j%7===0?"#69877c":"#56746f");
  }
  for(const [x,y,rx,ry] of [[37,42,12,5],[275,148,13,5],[286,54,10,4],[33,149,10,6]]) {
    oval(d,x,y,rx,ry,"#395b5e");
    oval(d,x-1,y-1,rx-2,ry-1,"#4b6967");
    line(d,{x:x-rx*.58,y:y-ry*.55},{x:x+2,y:y-ry},"#79968a");
  }
  const {core,aim,focus} = s;
  if (Math.abs(s.field) > .015) {
    const fill=s.field>0?"#8eac96":"#baa38b";
    for(let j=0;j<3;j++)
      ring(d,focus.x,focus.y,10+j*5+Math.sin(s.time*6+j)*1.1,fill,true,j+s.time*s.field);
  }
  for(const v of s.cues){
    const c=v.kind==="push"?"#a49580":v.kind==="release"?"#c5c6a2":"#829f8d";
    const r=v.kind==="pull"?Math.max(5,27-v.age*21):9+v.age*(30+v.power*13);
    ring(d,v.x,v.y,r,c,true,v.age*1.5);
  }
  for(const b of s.bits)liveInk(d,b,s.time);
  oval(d,core.x+1,core.y+2,8,6,"#254449");
  oval(d,core.x,core.y,7,5,"#325556");
  oval(d,core.x-1,core.y-1,6,4,"#9bab92");
  oval(d,core.x-1,core.y-1,4,3,"#bdc1a0");
  oval(d,core.x-1,core.y,2,2,s.field<-.035?"#c39687":"#688686");
  dot(d,core.x-3,core.y-3,3,"#e1d5ac");
  const x=clamp(core.x+aim.x*26,9,310),y=clamp(core.y+aim.y*26,29,168);
  for(let j=2;j<=4;j++)dot(d,clamp(core.x+aim.x*j*4,9,310),clamp(core.y+aim.y*j*4,29,168),1,"#adc3a6");
  ring(d,x,y,2.4,"#ece1bb");
  dot(d,x,y,1,s.field<-.04?"#dbb295":"#7d9d92");
  for(const x of [7,310]) for(const y of [29,165]){
    d.rect(x,y,3,2,p[2]);
    d.rect(x,y,1,1,p[4]);
  }
}
export const gravity: Cartridge = {
  name: "GRAVITY",
  controls: "LS / FRECCE MUOVI   RS / IJKO MIRA   R2 / A ATTIRA E RILASCIA   L2 / S RESPINGI",
  goal: "UN VETRINO IMMAGINARIO: RACCOGLI E RIDISTRIBUISCI LE CELLULE CON IL CAMPO",
  palette: p,
  preview(d,t) {
    d.rect(0,0,60,34,p[0]);d.rect(2,2,56,30,"#496b68");d.rect(2,21,56,11,"#3b5d5a");
    for(let j=0;j<14;j++){
      const x=5+(j*17)%49,y=4+(j*13)%26;
      dot(d,x+Math.sin(t+j),y,1,j%2?"#7a9887":"#9fae99");
    }
    oval(d,27,17,5,4,"#a4b097");oval(d,26,16,3,2,"#d4cba3");dot(d,27,18,2,"#587875");
    ring(d,30,17,8,"#9cb09a",true,t);
    ring(d,43,17,2,"#e2d5a9");
    oval(d,13+Math.sin(t*2)*2,20,3,2,"#a78d92");
    oval(d,43,9,3,2,"#9eb39a");dot(d,42,9,1,"#dad0a6");
  },
  create: createGravity,
};
