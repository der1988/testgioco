import { ball, clamp, type Ball, type Cartridge, type Controls, type Point, type Services } from "../kit";
import type { Pixels } from "../pixels";
import { drawMarineGlowHabitat, drawMarineGlowSurface, type MarineGlowSplash } from "../../public/insect/marine-glow-art.js";

const p = ["#182f39", "#335764", "#579795", "#97d1ac", "#dcf3c7"] as const;
const F = { left: 13, right: 307, surface: 43, bottom: 170 };
const airGravity = 438;
const noServices: Services = { effect() {}, sound() {} };
const palette = [
  ["#56888e", "#8dbbb0", "#ceebc5", "#365760"],
  ["#5b9290", "#99c3a9", "#d8efc5", "#3c676a"],
  ["#62918d", "#92b8af", "#bde3ce", "#416b73"],
  ["#798a95", "#a5bba8", "#dfebc2", "#445f71"],
] as const;
type Matter = Ball & {
  species: number; response: number; mass: number; drift: number; a: number; tint: number;
  flare: number; glow: number; launch: number; airborne: boolean;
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
  const y = F.surface + 8 + random() * 108;
  return {
    ...ball(x,y,r), species, response: .78 + random() * .36,
    mass: .55 + r * r * .26, drift: random() * TAU, a: random() * TAU, tint: j % palette.length, flare: 0, glow: 0, launch: 0, airborne: false,
  };
}
function turn(a: number, b: number) { return Math.atan2(Math.sin(b-a), Math.cos(b-a)); }
function sideWall(b: Matter) {
  const left = F.left + b.r, right = F.right - b.r;
  if (b.x < left || b.x > right) {
    b.x = clamp(b.x,left,right);
    b.vx *= b.airborne ? -.76 : -.58;
  }
}
function splashStep(b: Matter, dt: number): MarineGlowSplash | undefined {
  const wasX = b.x, wasY = b.y;
  if (b.airborne) {
    b.vx *= Math.exp(-dt*.1);
    b.vy += airGravity * dt;
  }
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  sideWall(b);
  if (b.airborne) {
    if (b.y < F.surface || b.vy <= 0) return;
    const crossing = clamp((F.surface - wasY)/(b.y - wasY),0,1);
    const x = blend(wasX,b.x,crossing);
    const power = clamp(.15 + b.vy/275 + b.r*.026,.22,1);
    b.airborne = false;
    b.launch = 0;
    b.y = F.surface + Math.max(.5,b.r*.6) + (b.y-F.surface)*.42;
    b.vy *= .37;
    b.vx *= .55;
    b.flare = Math.max(.37,b.flare);
    b.glow = Math.max(.7,b.glow);
    return {x,age:0,power};
  }
  if (b.launch > 0 && b.y < F.surface && b.vy < 0) {
    b.airborne = true;
    return;
  }
  const ceiling = F.surface + (b.launch > 0 ? 0 : b.r*.6);
  if (b.y < ceiling && b.launch <= 0) {
    b.y = ceiling;
    if (b.vy < 0) b.vy *= -.44;
  } else if (b.y > F.bottom - b.r) {
    b.y = F.bottom - b.r;
    if (b.vy > 0) b.vy *= -.60;
  }
}
function orbit(b: Matter, dx: number, dy: number, radius: number, field: number,
               coreVx: number, coreVy: number, dt: number) {
  const ux = radius > .01 ? dx/radius : Math.cos(b.drift);
  const uy = radius > .01 ? dy/radius : Math.sin(b.drift);
  // A spring pulls toward a loose ring while a steady tangential current
  // keeps turning the actual velocity, rather than just rotating the sprite.
  const orbitRadius = 11 + b.r*1.65 + b.tint*2.35 + (1-field)*5;
  const near = clamp(1 - (radius-46)/106,.16,1);
  const mass = Math.max(.6,b.mass);
  const response = b.response/(.65+mass*.39);
  const gain = 1 - Math.exp(-dt*(.9+field*9.5)*response*near);
  const radial = clamp((orbitRadius-radius)*(3 + field*2.65),-117,60);
  const tangent = Math.min(115,Math.max(3,radius)*(.30+field*3.65))*near;
  b.vx = blend(b.vx,ux*radial - uy*tangent + coreVx*.66,gain);
  b.vy = blend(b.vy,uy*radial + ux*tangent + coreVy*.66,gain);
  b.glow = Math.max(b.glow, Math.max(.14,1-radius/78)*field);
}

export function createGravity(fx: Services = noServices, seed = 937) {
  const random = randomGenerator(seed);
  const state = {
    core: ball(160,98,5), aim: {x: 1,y: 0}, focus: {x:170,y:98},
    bits: Array.from({length:89}, (_, j) => asMatter(random,j)),
    time: 0, pull: 0, push: 0, field: 0, charge: 0,
    gathered: 0, cues: [] as Pulse[], splashes: [] as MarineGlowSplash[],
  };
  let polarity = 0, audioWait = 0, splashAudioWait = 0;

  function pulse(x: number, y: number, power: number, kind: Pulse["kind"]) {
    if (state.cues.length > 6) state.cues.shift();
    state.cues.push({x,y,age:0,power,kind});
  }

  function tick(dt: number, i: Controls) {
    state.time += dt;
    audioWait = Math.max(0, audioWait - dt);
    splashAudioWait = Math.max(0, splashAudioWait - dt);
    const {core, aim} = state;
    const movement = Math.max(1,Math.hypot(i.x,i.y));
    const oldX=core.x, oldY=core.y;
    core.x = clamp(core.x + i.x * 85 * dt / movement,21,299);
    core.y = clamp(core.y + i.y * 85 * dt / movement,F.surface+8,160);
    const coreVx=(core.x-oldX)/dt, coreVy=(core.y-oldY)/dt;
    const ax = i.rx ?? 0, ay = i.ry ?? 0;
    const m = Math.hypot(ax,ay);
    if (m > .13) { aim.x = ax/m; aim.y = ay/m; }
    state.focus.x = clamp(core.x + aim.x * 10,16,304);
    state.focus.y = clamp(core.y + aim.y * 10,F.surface+1,163);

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
      const p=onset>0?core:state.focus;
      pulse(p.x,p.y,Math.abs(state.field),onset > 0 ? "pull" : "push");
      if (!audioWait) {
        fx.sound("micro",onset > 0 ? 2 : 5);
        audioWait = .32;
      }
    }
    polarity = onset;

    let count = 0, sent = 0;
    for (const b of state.bits) {
      const dx = b.x - core.x, dy = b.y - core.y;
      const d = Math.hypot(dx,dy);
      b.glow *= Math.exp(-dt*1.45);
      if (!b.airborne) {
        const idle = 3.15 + b.species * .28;
        b.vx += Math.cos(state.time*.72+b.drift) * idle * dt;
        b.vy += Math.sin(state.time*.84+b.drift*1.17) * idle * dt;
        if (state.field > .001 && b.launch < .63) {
          orbit(b,dx,dy,d,state.field,coreVx,coreVy,dt);
        } else if (state.field < -.001) {
          const x = b.x - state.focus.x, y = b.y - state.focus.y;
          const arm = Math.hypot(x,y);
          const ux = arm > .01 ? x/arm : Math.cos(b.drift);
          const uy = arm > .01 ? y/arm : Math.sin(b.drift);
          const force = -state.field * 405 * b.response / (Math.max(.65,b.mass) * Math.max(1,arm/47));
          b.vx += ux * force * dt; b.vy += uy * force * dt;
        }
        const damping = Math.exp(-dt*(b.launch>0 ? .43 : .62+Math.max(0,-state.field)*.9));
        b.vx *= damping;
        b.vy *= damping;
        if (d < 46) count++;
        if (release && d < 48) {
          const speed = (105+171*releasedPower) / (.80+Math.sqrt(b.mass)*.34);
          const offAxis = (b.tint-1.5) * 2.1;
          b.vx = aim.x * speed - aim.y * offAxis;
          b.vy = aim.y * speed + aim.x * offAxis;
          b.flare = .6;
          b.glow = 1;
          b.launch = .85;
          sent++;
        }
      }
      const speed = Math.hypot(b.vx,b.vy);
      if (speed > 1.75) {
        b.a += turn(b.a,Math.atan2(b.vy,b.vx)) * Math.min(1,dt*(3.8+speed*.04));
      } else {
        b.a += dt * Math.sin(b.drift + state.time*.65)*.22;
      }
      b.flare = Math.max(0,b.flare-dt);
      const touch = splashStep(b,dt);
      b.launch = Math.max(0,b.launch-dt);
      if (touch) {
        const last=state.splashes.find(v=>Math.abs(v.x-touch.x)<7 && v.age<.09);
        if (last) last.power = Math.min(1,Math.max(last.power,touch.power)+.11);
        else {
          if (state.splashes.length >= 24) state.splashes.shift();
          state.splashes.push(touch);
        }
        if (!splashAudioWait) {
          fx.sound("water",4+Math.round(touch.power*5));
          splashAudioWait=.13;
        }
      }
    }
    state.gathered = count;
    if (sent) {
      pulse(state.focus.x,state.focus.y,releasedPower,"release");
      fx.sound("micro",3+Math.round(releasedPower*7));
      audioWait = .29;
    }
    for (const v of state.cues) v.age += dt;
    state.cues = state.cues.filter(v => v.age < .77);
    for (const v of state.splashes) v.age += dt;
    state.splashes = state.splashes.filter(v => v.age < .68);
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
    draw(d: Pixels) { drawSea(d,state); },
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
function ring(d: Pixels,x: number,y: number,r: number,c: string,half = false,t = 0, floor = -Infinity) {
  const n=Math.max(16,Math.round(r*4.9));
  for(let j=0;j<n;j++){
    if(half && j%9>4)continue;
    const a=TAU*j/n+t;
    const py=y+Math.sin(a)*r;
    if(py>=floor)dot(d,x+Math.cos(a)*r,py,1,c);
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
  const [base,rim,highlight,shadow] = palette[b.tint];
  const outer=b.glow>.48?"#75beab":base,inner=b.glow>.48?"#a8e1b4":rim;
  const light=b.glow>.33?"#e1f4b9":highlight;
  if (b.flare > .19 && b.r > 2) {
    const s = .095 + b.flare*.075;
    line(d,{x:b.x-b.vx*s,y:b.y-b.vy*s},b,"#74968c");
  }
  if (b.glow > .27 && !b.airborne) {
    const tail=Math.min(.09,.022+b.glow*.057);
    line(d,{x:b.x-b.vx*tail,y:Math.max(F.surface,b.y-b.vy*tail)},b,b.glow>.48?"#649f90":"#507e81");
  }
  if (b.species === 0) {
    dot(d,b.x,b.y,b.r>1.35?2:1,b.glow>.29 || Math.sin(time*2.7+b.drift)>.45 ? light : outer);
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
function drawSea(d: Pixels,s: Scene) {
  const paint=(x:number,y:number,w:number,h:number,c:string)=>d.rect(x,y,w,h,c);
  drawMarineGlowHabitat(paint,s.time,F.surface);
  const {core,aim,focus} = s;
  if (Math.abs(s.field) > .015) {
    const fill=s.field>0?"#60938a":"#9d9688";
    const p=s.field>0?core:focus;
    for(let j=0;j<3;j++)
      ring(d,p.x,p.y,13+j*7+Math.sin(s.time*6+j)*1.1,fill,true,j+s.time*s.field*2,F.surface);
  }
  for(const v of s.cues){
    const c=v.kind==="push"?"#a49580":v.kind==="release"?"#acc9a5":"#6c9c8b";
    const r=v.kind==="pull"?Math.max(5,27-v.age*21):9+v.age*(30+v.power*13);
    ring(d,v.x,v.y,r,c,true,v.age*1.5,F.surface);
  }
  for(const b of s.bits)liveInk(d,b,s.time);
  oval(d,core.x+1,core.y+2,8,6,"#264751");
  oval(d,core.x,core.y,7,5,"#5a8e87");
  oval(d,core.x-1,core.y-1,6,4,s.field>.014?"#a1ce9f":"#81ada0");
  oval(d,core.x-1,core.y-1,4,3,s.field>.014?"#d1e6af":"#aecaae");
  oval(d,core.x-1,core.y,2,2,s.field<-.035?"#c39687":"#579184");
  dot(d,core.x-3,core.y-3,3,"#edf1c0");
  const x=clamp(core.x+aim.x*26,9,310),y=clamp(core.y+aim.y*26,9,170);
  for(let j=2;j<=4;j++)dot(d,clamp(core.x+aim.x*j*4,9,310),clamp(core.y+aim.y*j*4,9,170),1,"#adc3a6");
  ring(d,x,y,2.4,"#e7ebc7");
  dot(d,x,y,1,s.field<-.04?"#dbb295":"#7d9d92");
  drawMarineGlowSurface(paint,s.time,F.surface,s.splashes);
}
export const gravity: Cartridge = {
  name: "GRAVITY",
  controls: "LS / FRECCE MUOVI   RS / IJKO MIRA   R2 / A ATTIRA E RILASCIA   L2 / S RESPINGI",
  goal: "FAI ORBITARE I FRAMMENTI LUMINOSI E LANCIALI SOPRA L’ACQUA",
  palette: p,
  preview(d,t) {
    d.rect(0,0,60,34,p[0]);d.rect(2,8,56,24,"#335764");d.rect(2,8,56,1,"#89bca9");d.rect(2,23,56,9,"#254654");
    for(let j=0;j<14;j++){
      const x=5+(j*17)%49,y=10+(j*13)%20;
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
