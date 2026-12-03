import { disk, line, rect } from "./art.js";

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const reach = 25;
const beds = [
  { x: 216, y: 58, rx: 66, ry: 23 },
  { x: 203, y: 131, rx: 59, ry: 22 },
];
const shells = [
  { x: 105, y: 90, type: "spirale" },
  { x: 204, y: 62, type: "ventaglio" },
  { x: 250, y: 123, type: "conchiglia" },
  { x: 124, y: 130, type: "ventaglio" },
  { x: 118, y: 62, type: "pietra" },
  { x: 269, y: 88, type: "pietra" },
  { x: 152, y: 116, type: "alga" },
  { x: 226, y: 150, type: "alga" },
];
const timbres = {
  spirale: { pitch: 310, ratio: 2.71, mass: 0.8, skin: "#bd9b86", shade: "#896f66", light: "#ddc19d" },
  ventaglio: { pitch: 510, ratio: 2.23, mass: 0.56, skin: "#bf8e83", shade: "#825f62", light: "#e5ae99" },
  conchiglia: { pitch: 230, ratio: 3.19, mass: 1.15, skin: "#8faaa0", shade: "#5e7d77", light: "#b2c4a8" },
  pietra: { pitch: 163, ratio: 2.92, mass: 2.1, skin: "#a2a094", shade: "#6d7369", light: "#c5ba9e" },
  alga: { pitch: 126, ratio: 1.73, mass: 0.18, skin: "#73956d", shade: "#496f5e", light: "#a3ad76" },
};
const channelEdge = y => 221 + Math.sin(y * .037) * 13;
const wetness = (x, y) => clamp((x - channelEdge(y)) / 47, 0, 1);
const substrate = (x, y) => beds.some((v) => ((x-v.x)/v.rx)**2+((y-v.y)/v.ry)**2<=1) ? "rock" : "sand";

function tapSound(shell, force) {
  const bed = substrate(shell.x, shell.y);
  const timbre = timbres[shell.type];
  return {
    type: "shell-tap", material: shell.type, bed, force,
    frequency: timbre.pitch * (bed === "rock" ? 1 : 0.83) * (1 + force * 0.08),
    ratio: timbre.ratio,
    decay: shell.type === "alga" ? 0.04 + force * 0.039 :
      (bed === "rock" ? 0.18 : 0.067) + force * (bed === "rock" ? 0.18 : 0.052),
  };
}
function nearest(state) {
  let index = -1, distance = reach;
  state.shells.forEach((v, i) => {
    if (i === state.carrying || state.load.includes(i)) return;
    const gap = Math.hypot(v.x - state.x, v.y - state.y);
    if (gap < distance) { index = i; distance = gap; }
  });
  return index;
}
export function createGranchioDecoratore() {
  const state = {
    x: 82, y: 90, angle: 0, stride: 0, charge: 0, carrying: -1,
    near: 0, shells: shells.map(v => ({...v, vx:0, vy:0, pulse:0})),
    ripples: [], lastTap: undefined, strike: 0, strikeAngle: 0, strikeReach: 0,
    load: [], mass: 0, water: 0, current: 0,
  };
  let grip = false, fastener = false, tapped = false, peak = 0, time = 0;
  function step(dt, { x = 0, y = 0, pressure, action = false, secondary = 0, fix = false } = {}, sound = () => {}) {
    dt = clamp(dt, 0, 0.05);
    if (!dt) return;
    const strength = clamp(pressure ?? Number(action), 0, 1);
    const press = strength > 0.015;
    const pinch = secondary > 0.072;
    time += dt;
    const scale = Math.max(1, Math.hypot(x, y));
    const wet = state.water = wetness(state.x, state.y);
    // On the floor weight costs stride; in the channel it acts as ballast.
    const ballast = state.load.reduce((n, i) => n + timbres[state.shells[i].type].mass, 0);
    const rate = (state.carrying >= 0 ? 44 : 65) * (1 - 0.12 * wet) /
      (1 + ballast * (0.18 - wet * 0.09));
    const current = state.current = wet * 24 * Math.sin(time * 0.72) / (1 + ballast * 0.86);
    state.x = clamp(state.x + x / scale * rate * dt, 20, 300);
    state.y = clamp(state.y + (y / scale * rate + current) * dt, 22, 158);
    state.stride += Math.hypot(x, y) / scale * rate * dt * 0.29;
    if (Math.hypot(x, y) > 0.12) state.angle = Math.atan2(y, x);
    state.strike = Math.max(0, state.strike - dt);
    state.near = nearest(state);
    if (pinch && !grip && state.near >= 0) state.carrying = state.near;
    if (fix && !fastener) {
      if (state.carrying >= 0 && state.load.length < 3) {
        state.load.push(state.carrying);
        state.carrying = -1;
      } else if (state.carrying < 0 && state.load.length) {
        const shed = state.shells[state.load.pop()];
        shed.x = clamp(state.x - Math.cos(state.angle) * 16, 12, 307);
        shed.y = clamp(state.y - Math.sin(state.angle) * 16, 16, 164);
        shed.vx = shed.vy = 0;
      }
    }
    fastener = fix;
    if (!pinch && grip && state.carrying >= 0) {
      const dropped = state.shells[state.carrying];
      dropped.vx = dropped.vy = 0;
      state.carrying = -1;
    }
    grip = pinch;
    if (state.carrying >= 0) {
      const carried = state.shells[state.carrying];
      carried.x = clamp(state.x + Math.cos(state.angle) * 17, 12, 307);
      carried.y = clamp(state.y + Math.sin(state.angle) * 17, 16, 164);
      carried.vx = carried.vy = 0;
    }
    state.mass = state.load.reduce((n, i) => n + timbres[state.shells[i].type].mass, 0);
    state.near = nearest(state);
    if (press) {
      peak = Math.max(peak, strength);
      state.charge = peak;
    } else if (tapped) {
      const shell = state.carrying < 0 && state.near >= 0 ? state.shells[state.near] : undefined;
      if (shell) {
        const force = Math.max(0.06, peak);
        const angle = Math.atan2(shell.y - state.y, shell.x - state.x);
        state.strikeAngle = angle;
        state.strike = 0.20;
        state.strikeReach = Math.hypot(shell.x - state.x, shell.y - state.y);
        const impetus = force * 47 / (1 + timbres[shell.type].mass * 0.4);
        shell.vx += Math.cos(angle) * impetus;
        shell.vy += Math.sin(angle) * impetus;
        shell.pulse = Math.max(0.19, force * 0.42);
        state.ripples.push({ x:shell.x, y:shell.y, age:0, force });
        if (state.ripples.length > 10) state.ripples.shift();
        state.lastTap = tapSound(shell, force);
        sound(state.lastTap);
      }
      state.charge = 0;
      peak = 0;
    }
    tapped = press;
    for (const [i, shell] of state.shells.entries()) {
      if (state.load.includes(i)) {
        shell.x = state.x;
        shell.y = state.y;
        shell.vx = shell.vy = shell.pulse = 0;
        continue;
      }
      const glide = substrate(shell.x, shell.y) === "rock" ? 5.2 : 8.8;
      shell.vx *= Math.exp(-dt * glide);
      shell.vy *= Math.exp(-dt * glide);
      shell.x = clamp(shell.x + shell.vx * dt, 12, 307);
      shell.y = clamp(shell.y + shell.vy * dt, 16, 164);
      shell.pulse = Math.max(0, shell.pulse - dt);
    }
    for (const ripple of state.ripples) ripple.age += dt;
    state.ripples = state.ripples.filter(ripple => ripple.age < 0.65);
    state.near = nearest(state);
  }
  return {state, step, draw: (ctx, t = 0) => scene(ctx, t, state)};
}

function ellipse(g, x, y, rx, ry, c) {
  for (let j = -ry; j <= ry; j++) {
    const span = Math.floor(rx * Math.sqrt(1 - (j / ry) ** 2));
    rect(g, x-span, y+j, span*2+1, 1, c);
  }
}
function algae(g, x, y, height, t) {
  for (const s of [-1,0,1]) {
    let a=x+s,b=y;
    for (let j=1; j<=6; j++) {
      const X=x+s*(1+j*1.5)+Math.sin(t*0.8+x+j*0.58)*j*0.66;
      const Y=y-j*(height-Math.abs(s)*5)/6;
      line(g,a,b,X,Y,s===0?"#81a18a":"#557f70");
      if (j%2===0) rect(g,X-1,Y,3,1,"#95a78c");
      a=X;b=Y;
    }
  }
}

function bed(g, v) {
  const {x,y,rx,ry}=v;
  ellipse(g,x+3,y+3,rx+1,ry+1,"#536e67");
  ellipse(g,x,y,rx,ry,"#597b77");
  ellipse(g,x-1,y-2,rx-2,ry-2,"#72938a");
  for (let i=0;i<30;i++) {
    const a=0.37+i*2.39, r=0.20+0.72*((i*11)%23)/23;
    const xx=x+Math.cos(a)*rx*r, yy=y+Math.sin(a)*ry*r;
    rect(g,xx,yy,2+i%8,1,i%3?"#68877f":"#8ca59a");
  }
  for (const s of [-1,1]) {
    line(g,x+s*rx*0.60,y-ry*0.63,x+s*rx*0.20,y-ry*0.89,"#8ba69a");
    line(g,x+s*rx*0.77,y+ry*0.48,x+s*rx*0.41,y+ry*0.79,"#63857a");
  }
}

function shellArt(g, v, t, lifted = false) {
  const {x,type} = v, y=v.y-(lifted?3:0);
  const {skin,shade,light}=timbres[type];
  ellipse(g,x+1,y+3+(lifted?3:0),7,3,"#586f65");
  if (type==="pietra") {
    ellipse(g,x,y,6,4,shade);
    ellipse(g,x-1,y-1,5,3,skin);
    line(g,x-4,y-2,x+1,y-3,light);
    rect(g,x+3,y,2,1,shade);
  } else if(type==="alga") {
    for(const n of [-1,0,1]) {
      const hx=x+n*3+Math.sin(t*1.35+n)*1.5,hy=y-4-Math.abs(n);
      line(g,x,y+2,hx,hy,shade);
      line(g,hx,hy,hx+n,hy-2,n?skin:light);
    }
    rect(g,x-1,y+1,3,1,skin);
  } else if (type==="ventaglio") {
    ellipse(g,x,y,7,5,shade);
    ellipse(g,x,y-1,6,4,skin);
    for(let i=-1;i<=1;i++) line(g,x,y+3,x+i*4,y-3,light);
    rect(g,x-3,y+3,7,2,shade);
  } else if(type==="conchiglia") {
    ellipse(g,x,y,7,4,shade);
    ellipse(g,x-1,y-1,6,3,skin);
    line(g,x-5,y+1,x+1,y-3,light);
    line(g,x-3,y+2,x+4,y-1,light);
    rect(g,x+4,y,3,2,shade);
  } else {
    disk(g,x,y,6,shade);
    disk(g,x-1,y-1,5,skin);
    line(g,x-4,y,x-3,y-3,light);
    line(g,x-3,y-3,x+1,y-4,light);
    line(g,x+1,y-4,x+3,y-1,shade);
    line(g,x+3,y-1,x,y+2,shade);
    line(g,x,y+2,x-1,y,shade);
    rect(g,x,y-1,1,1,light);
  }
  if (v.pulse && Math.floor(t*22)%2) rect(g,x+4,y-4,2,1,light);
}
function gearOnBack(g, t, gear, x, y) {
  const {skin, shade, light} = timbres[gear.type];
  if (gear.type === "alga") {
    for (const i of [-1, 0, 1]) {
      const rx=x+i*2+Math.sin(t*1.5+i)*0.7;
      line(g,x,y+1,rx,y-2-Math.abs(i),i ? skin : light);
      rect(g,rx-1,y-2-Math.abs(i),2,1,shade);
    }
    return;
  }
  ellipse(g,x,y,3,2,shade);
  rect(g,x-2,y-1,4,2,skin);
  rect(g,x-2,y-1,3,1,light);
  if (gear.type === "spirale") rect(g,x+1,y,1,1,shade);
  if (gear.type === "ventaglio") line(g,x,y-1,x-1,y+1,light);
}
function decorativeCrab(g, t, s) {
  const active = s.strike > 0;
  const charge = s.charge;
  const angle = active ? s.strikeAngle : s.angle;
  const ca=Math.cos(angle), sa=Math.sin(angle);
  const {x,y}=s;
  const p=(u,v)=>[x+ca*u-sa*v,y+sa*u+ca*v];
  const pulse=active? 1-Math.abs(1-s.strike*10) : 0;
  const color = "#bd856c", shade = "#694e4b", light = "#e3ad8b", ink = "#493e3e";
  ellipse(g,x+1,y+3,10,6,"#536d61");
  for(const side of [-1,1]){
    for (let j=0;j<4;j++) {
      const u=3-j*2.35;
      const wave=Math.sin(s.stride+j*Math.PI+(side<0?Math.PI:0))*1.6;
      const knee=p(u-1,side*7);
      const toe=p(u-3+wave,side*(9+j%2));
      line(g,...p(u,side*3.2),...knee,ink);
      line(g,...knee,...toe,shade);
      line(g,knee[0],knee[1]-1,toe[0],toe[1]-1,color);
    }
    const shoulder=p(3,side*3);
    const elbow=p(7-charge*2,side*(6+charge*2));
    const more=side===1 ? Math.max(2,s.strikeReach-16) : 0;
    const claw=p((s.carrying>=0 ? 13 : 10)-charge*2 + pulse*more,side*(6-charge-Math.min(pulse*4,4)));
    line(g,...shoulder,...elbow,shade);
    line(g,...elbow,...claw,ink);
    disk(g,...elbow,2,color);
    disk(g,...claw,2,color);
    const px=claw[0], py=claw[1];
    const forward=3+(pulse*(side===1?2:0)), curl=s.carrying<0 ? 1 : 0;
    line(g,px,py,px+ca*forward-sa*curl*side,py+sa*forward+ca*curl*side,light);
    line(g,px,py,px+ca*(forward-0.8)+sa*1.75*side,py+sa*(forward-0.8)-ca*1.75*side,shade);
  }
  ellipse(g,x,y,7,5,ink);
  ellipse(g,x,y-1,6,4,color);
  line(g,...p(-4,-2),...p(3,-2),light);
  line(g,...p(-4,2),...p(3,2),shade);
  for (const side of [-1,1]) {
    const eye=p(5,side*2.6);
    line(g,...p(3,side*2),...eye,ink);
    rect(g,...eye,2,2,ink);
    rect(g,eye[0],eye[1],1,1,"#e2cb9b");
  }
  for(const [j,i] of s.load.entries()) {
    const [a,b]=p(j===2?-5:-2,j===0?-2:j===1?2:0);
    gearOnBack(g,t,s.shells[i],a,b-2);
  }
}

function scene(g,t,s) {
  rect(g,0,0,320,180,"#3e5b57");
  rect(g,6,6,308,168,"#899b86");
  for(let y=7;y<174;y+=10) {
    const c=y<53?"#8b9b88":y<107?"#8fa28d":"#849985";
    rect(g,6,y,308,Math.min(10,174-y),c);
  }
  for (let y=6;y<174;y++) {
    const x=Math.round(channelEdge(y)+Math.sin(t*1.25+y*0.23)*2);
    rect(g,x-3,y,317-x,1,"#9bae91");
    rect(g,x,y,314-x,1,"#71958b");
    rect(g,x+15,y,299-x,1,"#658b84");
  }
  for(let i=0;i<94;i++){
    const x=8+(i*59)%302,y=8+(i*43)%162;
    const wet=wetness(x,y)>0.12;
    rect(g,x,y,1+i%4,1,wet?"#73968b":i%5?"#819682":"#a1a995");
    if(i%11===2) rect(g,x-1,y+1,2,1,"#8fa890");
  }
  for(const v of beds) bed(g,v);
  for(let i=0;i<24;i++){
    const x=9+(i*49)%300+Math.sin(t*.86+i)*5,y=8+(i*37)%160;
    rect(g,x,y,3+i%6,1,"#a7b49c");
    if(i%4===0) rect(g,x+2,y+2,4,1,"#9db39f");
  }
  algae(g,31,54,24,t); algae(g,47,146,34,t);
  algae(g,298,135,31,t); algae(g,271,52,24,t);
  algae(g,110,44,21,t);
  for (const rr of s.ripples) {
    const r=2 + rr.age*(15+rr.force*28);
    const c=rr.age<0.25?"#ccd2b3":"#a4b9a2";
    line(g,rr.x-r,rr.y,rr.x-r*0.62,rr.y-r*0.34,c);
    line(g,rr.x+r,rr.y,rr.x+r*0.62,rr.y-r*0.34,c);
    line(g,rr.x-r*0.54,rr.y+r*0.24,rr.x+r*0.51,rr.y+r*0.28,c);
  }
  s.shells.forEach((v,i)=> {
    if(i===s.carrying || s.load.includes(i)) return;
    if(i===s.near && s.charge>0) {
      rect(g,v.x-9,v.y-1,1,2,"#d8cbb2");
      rect(g,v.x+9,v.y-1,1,2,"#d8cbb2");
    }
    shellArt(g,v,t);
  });
  for(let i=0;i<13;i++) {
    const x=247+(i*19)%59,y=11+((i*37+160+Math.round(22*(1-Math.cos(t*0.72))))%154);
    rect(g,x,y,1,3+i%4,"#9ab5a5");
  }
  decorativeCrab(g,t,s);
  if(s.carrying>=0) shellArt(g,s.shells[s.carrying],t,true);
  for(const x of [3,314]) for(const y of [2,175]){
    rect(g,x,y,3,3,"#53766a");rect(g,x+1,y+1,1,1,"#90a68e");
  }
}

export function drawGranchioDecoratorePreview(g,t=0) {
  const {state}=createGranchioDecoratore();
  state.x=118; state.y=93;state.shells[0].x=140;
  state.charge=0.55;state.near=0;state.strikeAngle=0;
  state.load=[4,6];
  state.ripples.push({x:140,y:90,age:0.11+((t*.5)%0.42),force:0.73});
  scene(g,t,state);
}
