import { clamp, type Cartridge, type Controls } from "../kit";
import type { Pixels } from "../pixels";
import { makeReflection, paintCloud, paintSunset, sunsetClouds, sunsetFrame } from "./flock-sunset";
import { createFlockWake } from "./flock-wake";

type Vec = { x: number; y: number; z: number };
type Bird = Vec & { vx: number; vy: number; vz: number; phase: number; trust: number; floating: boolean; waterAge: number; rest: number };
const N = 336, CELL = 30;
export const FLOCK_WATER_LEVEL = 120;
const palette = ["#17314d", "#506d92", "#acabc9", "#ffc9a6", "#fff1bd"] as const;
const hash = (x: number) => { const f = Math.sin(x * 127.1 + 11.7) * 43758.5453; return f - Math.floor(f); };
const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
const origin = { x: 0, y: 0 };
const smooth = (n: number) => n * n * (3 - 2 * n);
const noise = (seed: number, t: number) => {
  const section = Math.floor(t), a = hash(seed + section * 17.31);
  return (a + (hash(seed + (section + 1) * 17.31) - a) * smooth(t - section)) * 2 - 1;
};

export function projectFlock(p: Vec, camera = origin) {
  const scale = 132 / (112 + p.z);
  return { x: 160 + (p.x - camera.x) * scale, y: 89 + (p.y - camera.y) * scale, scale };
}

function settleOnSea(b: Bird) {
  b.y=FLOCK_WATER_LEVEL;
  b.vy=0;
  b.vx*=.45;
  b.vz*=.45;
  b.floating=true;
  b.waterAge=0;
}
function leaveSea(b: Bird) {
  b.floating=false;
  b.y=FLOCK_WATER_LEVEL-.1;
  b.vy=-24;
}

export function createFlockSimulation(seed = Math.random() * 10000) {
  const leader: Bird = { x: -51, y: 18, z: 43, vx: 0, vy: 0, vz: 0, phase: 0, trust: 1, floating:false, waterAge:0, rest:0 };
  const tracks = Array.from({ length: N }, (_, i) => {
    const k = seed + i * 19.913;
    return { k, speed: .18 + hash(k) * .32, phase: hash(k + 12) * 22, affinity: .72 + hash(k + 19) * .95 };
  });
  const birds: Bird[] = tracks.map(({k}, i) => {
    const x = (hash(k + 13.1) - .5) * 169, depth = hash(k + 51.6);
    return { x: 17 + x, y: -3 + Math.sin(x * .042) * 16 + (hash(k + 11.6) - .5) * 65,
      z: 73 + (depth - .5) * 90,
      vx: -14 + hash(k + 8) * 13, vy: Math.sin(i * 2.4) * 3, vz: Math.cos(i * 2.4) * 5, phase: hash(k + 90) * 7, trust: 0, floating:false, waterAge:0, rest:0 };
  });
  const camera = { ...origin }, wanderingCenter = { ...origin };
  const state = { leader, birds, camera, follow: false, time: 0 };
  const grid = new Map<number, number>();
  const links = new Int32Array(N);
  const cells = new Int32Array(3 * N);
  const forces = new Float64Array(3 * N);
  // Hashed cell collisions are harmless: candidates still go through the radius check.
  const key = (x: number, y: number, z: number) => (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) >>> 0;
  let previousZSpeed=0;
  function step(dt: number, input: Pick<Controls, "x" | "y" | "ry" | "pressed">) {
    dt = clamp(dt, 0, .05);
    if (input.pressed("a")) state.follow = !state.follow;
    state.time += dt;
    const t = state.time;
    const oldVX=leader.vx,oldVY=leader.vy;
    if(leader.floating&&input.y<-.23)leaveSea(leader);
    if(leader.floating){
      leader.waterAge+=dt;
      leader.vx+=(input.x*7-leader.vx)*ease(4.5,dt);
      leader.vz+=((input.ry??0)*-7-leader.vz)*ease(4.5,dt);
    }else{
      leader.vx += (input.x * 64 - leader.vx) * ease(5, dt);
      leader.vy += (input.y * 53 - leader.vy) * ease(5, dt);
      leader.vz += ((input.ry ?? 0) * -65 - leader.vz) * ease(4.1, dt);
      leader.y += leader.vy * dt;
      if(leader.y>=FLOCK_WATER_LEVEL)settleOnSea(leader);
    }
    leader.z = clamp(leader.z + leader.vz * dt, 3, 184);
    leader.x += leader.vx * dt;
    leader.rest+=((leader.floating?1:0)-leader.rest)*ease(7.5,dt);
    camera.x += (leader.x + 51 + leader.vx * .16 - camera.x) * ease(1.7, dt);
    camera.y += (leader.y - 18 + leader.vy * .16 - camera.y) * ease(1.7, dt);
    wanderingCenter.x += (leader.x + 51 - wanderingCenter.x) * ease(.68, dt);
    wanderingCenter.y += (leader.y - 18 - wanderingCenter.y) * ease(.68, dt);

    grid.clear();
    for (let i = 0; i < N; i++) {
      const b = birds[i], m = i * 3;
      const k = key(cells[m] = Math.floor(b.x / CELL), cells[m + 1] = Math.floor(b.y / CELL), cells[m + 2] = Math.floor(b.z / CELL));
      links[i] = grid.get(k) ?? -1;
      grid.set(k, i);
    }
    const groupX = leader.x;
    const groupY = leader.floating ? FLOCK_WATER_LEVEL + 16 : leader.y;
    const groupZ = leader.z;
    // Keep the player embedded in the gathered flock, compensating for
    // average drift without assigning any bird a position in the formation.
    let centerX=0,centerY=0,centerZ=0,centerWeight=0;
    for(const b of birds){
      if(b.floating&&!leader.floating)continue;
      const weight=b.trust*b.trust;
      centerX+=(groupX-b.x)*weight;
      centerY+=(groupY-b.y)*weight;
      centerZ+=(groupZ-b.z)*weight;
      centerWeight+=weight;
    }
    const balance=(error:number)=>clamp(error/Math.max(1,centerWeight),-34,34)*1.65;
    const balanceX=balance(centerX), balanceY=balance(centerY), balanceZ=balance(centerZ);
    const leaderVZ = leader.z <= 3 || leader.z >= 184 ? 0 : leader.vz;
    // A turn is shared as a gentle change in drift, so the pilot stays in
    // the moving flock, without snapping the neighbors to the pilot.
    const leadTurn=(v:number,last:number)=>clamp((v-last)/Math.max(dt,1/120),-100,100)*.70;
    const turnX=leadTurn(leader.vx,oldVX),turnY=leadTurn(leader.vy,oldVY),turnZ=leadTurn(leaderVZ,previousZSpeed);
    previousZSpeed=leaderVZ;
    const driftPhase = seed * .11 + t * .43;
    for (let i = 0; i < N; i++) {
      const b = birds[i], m = i * 3;
      const cx = cells[m], cy = cells[m + 1], cz = cells[m + 2];
      let nx = 0, ny = 0, nz = 0, ax = 0, ay = 0, az = 0, sx = 0, sy = 0, sz = 0, weight = 0;
      for (let zz = -1; zz <= 1; zz++) for (let yy = -1; yy <= 1; yy++) for (let xx = -1; xx <= 1; xx++) {
        for (let j = grid.get(key(cx + xx, cy + yy, cz + zz)) ?? -1; j !== -1; j = links[j]) {
          if (j === i || cells[j * 3] !== cx + xx || cells[j * 3 + 1] !== cy + yy || cells[j * 3 + 2] !== cz + zz) continue;
          const q = birds[j], x = q.x - b.x, y = q.y - b.y, z = q.z - b.z, r2 = x * x + y * y + z * z;
          if (r2 >= CELL * CELL) continue;
          // Smooth the edge of each bird's perception radius. Closer neighbors
          // influence motion more than those about to leave the neighborhood.
          const w = 1 - r2 / (CELL * CELL);
          nx += x * w; ny += y * w; nz += z * w;
          ax += q.vx * w; ay += q.vy * w; az += q.vz * w; weight += w;
          if (r2 < 64) {
            const r = Math.sqrt(r2);
            const push = (8 - r) / Math.max(1, r) * 2.5;
            sx -= x * push; sy -= y * push; sz -= z * push;
            if (r2 < 1e-8) sx += i > j ? 16 : -16;
          }
        }
      }
      // Same personal space around the bird controlled by the player.
      const lx=leader.x-b.x, ly=leader.y-b.y, lz=leader.z-b.z;
      const lr2=lx*lx+ly*ly+lz*lz;
      if(lr2<64){
        const r=Math.sqrt(lr2), push=(8-r)/Math.max(1,r)*2.5;
        sx-=lx*push;sy-=ly*push;sz-=lz*push;
      }
      const { k, speed, phase, affinity } = tracks[i];
      b.trust += ((state.follow ? 1 : 0) - b.trust) * ease(state.follow ? affinity : 1.05, dt);
      const trust = b.trust, loose = 1 - trust;
      const a = t * speed + phase;
      const tx = wanderingCenter.x + noise(k + 1, a) * 166;
      const ty = wanderingCenter.y + noise(k + 101, a * .91) * 98;
      const tz = 100 + noise(k + 251, a * 1.13) * 92;

      const dx = groupX - b.x, dy = groupY - b.y, dz = groupZ - b.z;
      const wide = .43 + Math.sin(driftPhase * .86) * .15;
      const distance = Math.hypot(dx * wide, dy * 1.14, dz * .92);
      // A soft shared leash, not a formation. The wings of the flock can sweep
      // outward; only stragglers receive a strong pull back toward the player.
      const leash = distance > 33 ? Math.min(2.15, (distance - 31) * .092) : .035;
      // Some starlings keep a tighter neighborhood while the outer birds
      // stretch into lobes; they still steer freely and trade places.
      const company=Math.max(0,1-(affinity-.72)/.29)*.87;
      const coherence = trust * (weight > 0 ? 1 / Math.max(weight, .75) : 0);
      // Broad, moving eddies change heading locally; alignment carries a turn
      // into neighboring patches. No bird is assigned a point on a wave/spiral.
      const gustA = (b.x - groupX) * .04 + (b.z - groupZ) * .035 + driftPhase;
      const gustB = (b.y - groupY) * .067 - (b.z - groupZ) * .044 - driftPhase * .71;
      const gustC = (b.x - groupX) * .031 - (b.y - groupY) * .047 + driftPhase * 1.21;
      const heading = b.phase + t * .7;
      const desiredX = Math.cos(heading) * 5 * loose + (tx - b.x) * .64 * loose;
      const desiredY = Math.sin(heading) * 5 * loose + (ty - b.y) * .64 * loose;
      const desiredZ = Math.sin(heading + 1) * 5 * loose + (tz - b.z) * .64 * loose;
      forces[m] = (desiredX - b.vx) * (.25 + loose * 1.8) + (leader.vx - b.vx) * trust * .73
        + (dx * leash * (.32 + wide * .63)+dx*company+balanceX+turnX) * trust + ((ax - b.vx * weight) * 2 + nx * .76) * coherence + sx * 9.0
        + (Math.sin(gustB) * 26 - Math.cos(gustC) * 13 + Math.tanh(-dx / 17) * (15 + Math.sin(driftPhase * .86 + 1.2) * 13)) * trust;
      forces[m + 1] = (desiredY - b.vy) * (.25 + loose * 1.8) + (leader.vy - b.vy) * trust * .73
        + (dy*(leash+company)+balanceY+turnY) * trust + ((ay - b.vy * weight) * 2 + ny * 1.45) * coherence + sy * 5
        + (Math.sin(gustC) * 22 - Math.cos(gustA) * 9) * trust;
      forces[m + 2] = (desiredZ - b.vz) * (.25 + loose * 1.8) + (leaderVZ - b.vz) * trust * .62
        + (dz*(leash+company)+balanceZ+turnZ) * trust + ((az - b.vz * weight) * 2 + nz * 1.45) * coherence + sz * 5
        + (Math.sin(gustA) * 19 - Math.cos(gustB) * 10) * trust;
    }
    for (let i = 0; i < N; i++) {
      const b = birds[i], m = i * 3;
      if(b.floating){
        b.waterAge+=dt;
        const linger=1.4+tracks[i].affinity*1.6;
        const leave=state.follow
          ? !leader.floating && (leader.y<FLOCK_WATER_LEVEL-18 || leader.vy< -12)
          : b.waterAge>linger;
        if(leave&&b.waterAge>.35)leaveSea(b);
      }
      b.rest+=((b.floating?1:0)-b.rest)*ease(7.5,dt);
      if(b.floating){
        b.vx*=Math.exp(-5*dt);
        b.vz*=Math.exp(-5*dt);
        b.x+=b.vx*dt;
        b.z=clamp(b.z+b.vz*dt,1,202);
        continue;
      }
      b.vx += clamp(forces[m], -110, 110) * dt;
      b.vy += clamp(forces[m + 1], -110, 110) * dt;
      b.vz += clamp(forces[m + 2], -110, 110) * dt;
      const speed2 = b.vx * b.vx + b.vy * b.vy + b.vz * b.vz;
      if (speed2 > 104 * 104) {
        const trim = 104 / Math.sqrt(speed2);
        b.vx *= trim; b.vy *= trim; b.vz *= trim;
      }
      b.x += b.vx * dt; b.y += b.vy * dt; b.z = clamp(b.z + b.vz * dt, 1, 202);
      if(b.y>=FLOCK_WATER_LEVEL)settleOnSea(b);
      if (b.z === 1 && b.vz < 0 || b.z === 202 && b.vz > 0) b.vz *= -.35;
    }
  }
  return { state, step };
}

/** Use an expressive size curve independent of camera tracking and boid physics. */
export function flockBirdScale(z:number) {
  return 1.65/(1+Math.max(0,z)*.0145);
}

const waterLine = (horizon:number,z:number) => horizon+4+Math.round(22*flockBirdScale(z)/1.65);

function birdScreen(b: Bird, camera: typeof origin, horizon: number, t: number) {
  const {x,y:projectedY,scale}=projectFlock(b,camera);
  const fromSea=FLOCK_WATER_LEVEL-b.y;
  const near=smooth(clamp(1-fromSea/41,0,1));
  const plane=waterLine(horizon,b.z);
  const airborne=Math.min(projectedY-9,horizon-3);
  const shore=plane-2-fromSea*scale*.9;
  return {x,y:airborne+(shore-airborne)*near+(b.rest??0)*Math.sin(t*1.55+b.phase)*.38,plane,near};
}

export function paintFlockBird(d: Pick<Pixels,"rect">, b: Bird, t: number, camera: typeof origin, horizon: number) {
  const {x,y}=birdScreen(b,camera,horizon,t);
  const rest=b.rest??0;
  const flap=Math.sin(t*(6.6+Math.sin(b.phase)*1.8)+b.phase*3);
  if (x < -5 || x > 325 || y < -5 || y > 185) return;
  const scale=flockBirdScale(b.z);
  const c = b.z < 68 ? "#302940" : b.z < 140 ? "#40344d" : "#584359";
  const wing = 2.18 * scale;
  const roll = clamp(b.vy * .08, -1.2, 1.2);
  const reach = wing * (.54 + .46 * Math.abs(flap));
  const lift = flap * Math.min(2.4, wing * .72);
  // At distance a starling resolves to a moving dot; some flashes
  // briefly show wing tips when their wingbeat is at full extension.
  const pixels = scale<.60&&Math.abs(flap)<.90 ? 0
    : Math.max(0,Math.round(reach*(1-rest)));
  for (let i = 1; i <= pixels; i++) {
    const f = i / Math.max(1, wing);
    d.rect(x - i, y + (lift - roll) * f, 1, 1, c);
    d.rect(x + i, y + (lift + roll) * f, 1, 1, c);
  }
  const thick=scale>1.17;
  d.rect(x-(thick?.5:0),y,thick?2:1,1,c);
  if(thick)d.rect(x,y+1,1,1,c);
  if(rest>.55){
    const body=scale>.70?3:2, nose=Math.sign(b.vx)||1;
    d.rect(x-1,y,body,1,c);
    if(scale>.68)d.rect(x+nose,y-1,1,1,c);
  }
}

type FlightState = ReturnType<typeof createFlockSimulation>["state"];
function surfaceClearance(state: FlightState) {
  return state.leader.floating ? Infinity : FLOCK_WATER_LEVEL-state.leader.y;
}
function draw(d: Pixels, state: FlightState, wake: ReturnType<typeof createFlockWake>) {
  const { time: t, camera } = state;
  const {horizon}=sunsetFrame(camera);
  paintSunset(d,t,camera);
  const cloudMirror=makeReflection(d,horizon,.39), birdMirror=makeReflection(d,horizon,.46);
  const mirroredCloud={rect(x:number,y:number,w:number,h:number,c:string){
    d.rect(x,y,w,h,c);cloudMirror.rect(x,y,w,h,c);
  }};
  const drawBird=(b:Bird)=>{
    const {x,plane,near}=birdScreen(b,camera,horizon,t);
    if(b.floating&&plane<179&&b.waterAge<.8&&x>=-5&&x<325){
      const size=1+b.waterAge*5.2;
      const ink=b.waterAge<.35?"#d4aaa2":"#bd969e";
      d.rect(x-size,plane,size*2+1,1,ink);
      if(b.waterAge>.22)d.rect(x-size*.68,plane+2,size*1.35+1,1,"#b58ea2");
    }
    const mirror=near>.025&&horizon<179
      ? makeReflection(d,horizon,.46,horizon+(plane-horizon)*near)
      : birdMirror;
    const mirroredBird={rect(x:number,y:number,w:number,h:number,c:string){
      d.rect(x,y,w,h,c);mirror.rect(x,y,w,h,c);
    }};
    paintFlockBird(mirroredBird,b,t,camera,horizon);
  };
  const order = [...state.birds,state.leader].sort((a, b) => b.z - a.z);
  let i = 0;
  for (const layer of sunsetClouds) {
    while (i < order.length && order[i].z >= layer.z) {
      drawBird(order[i++]);
    }
    paintCloud(mirroredCloud,layer,t,camera,state.leader.z);
  }
  while (i < order.length) drawBird(order[i++]);
  wake.draw(d,camera,horizon,waterLine);
}

const preview = createFlockSimulation();
const previewWake = createFlockWake();
const noPress = () => false;
let previewClock = 0;
export const flock: Cartridge = {
  name: "FLOCK",
  controls: "STICK SX / FRECCE GUIDA  ·  STICK DX ↑↓ / I K PROFONDITÀ  ·  ✕ / A RADUNA O LIBERA",
  goal: "Attraversa le nuvole sul mare, raduna lo stormo e lascialo tornare al vento.",
  palette,
  preview(d, time) {
    const dt = time >= previewClock ? time - previewClock : 0;
    previewClock = time;
    if (dt > 0) preview.step(Math.min(dt, .05), { x: Math.cos(time * .36) * .34, y: Math.sin(time * .27) * .23, ry: Math.sin(time * .21) * .12, pressed: noPress });
    draw(d, preview.state, previewWake);
  },
  create() {
    const sim = createFlockSimulation(), wake=createFlockWake();
    return {
      sandbox: true,
      step(dt,input) {
        sim.step(dt,input);
        wake.step(clamp(dt,0,.05),sim.state.leader,surfaceClearance(sim.state));
      },
      draw: d => draw(d, sim.state, wake),
      hud: () => sim.state.leader.floating ? "A GALLA · STICK SU PER RIPARTIRE" : sim.state.follow ? "STORMO IN RACCOLTA" : "VOLO LIBERO",
      score: () => 0,
      outcome: () => undefined,
    };
  },
};
