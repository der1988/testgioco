import { disk, line, rect } from "../art.js";

const clamp = (n, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
const follow = (old, n, rate, dt) => old + (n - old) * (1 - Math.exp(-rate * dt));
const px = (g, x, y, ink) => rect(g, x, y, 1, 1, ink);
function oval(g, x, y, a, b, ink) {
  for (let j = -b; j <= b; j++) {
    const w = Math.floor(a * Math.sqrt(1 - (j / b) ** 2));
    rect(g, x - w, y + j, 2 * w + 1, 1, ink);
  }
}
function stamp(g, x, y, radius, ink) {
  disk(g, x, y, Math.max(1, Math.round(radius)), ink);
}
function texture(g, region, inks, n, salt = 0) {
  const [x, y, w, h] = region;
  for (let i = 0; i < n; i++)
    rect(g, x + (i * 43 + (i >> 3) * 11 + salt * 19) % w, y + (i * 37 + (i >> 4) * 7) % h, 1 + i % 4, 1, inks[i % inks.length]);
}
function underside(g, x, y, a, b, skin, brim, rib) {
  oval(g, x, y + 2, a, b, brim);
  oval(g, x, y - 2, a, b, skin);
  for (let i = 1; i < 10; i++) {
    const x2 = x - a + 2 * a * i / 10;
    line(g, x + (x2 - x) * .32, y + 2, x2, y + 3 + b * .7, rib);
  }
}
function border(g, ink) {
  rect(g, 0, 0, 320, 5, ink); rect(g, 0, 175, 320, 5, ink);
  rect(g, 0, 0, 5, 180, ink); rect(g, 315, 0, 5, 180, ink);
}
function vignette(g, t, outer, inner, floor, glint) {
  rect(g, 0, 0, 320, 180, outer);
  rect(g, 5, 22, 310, 120, inner);
  rect(g, 5, 149, 310, 26, floor);
  texture(g, [12, 12, 295, 154], [outer, floor], 93);
  for (let i = 0; i < 13; i++) {
    const x = 14 + (i * 37 + t * (2 + i % 3)) % 287;
    const y = 16 + (i * 29) % 119;
    if (Math.cos(t + i) > -.3) px(g, x, y, glint);
  }
}
function movingPoint(x, y) { return { x, y, path: [{x, y}], progress: 0 }; }
function trail(point) {
  if (Math.hypot(point.path.at(-1).x - point.x, point.path.at(-1).y - point.y) > 2.4) {
    point.path.push({ x: point.x, y: point.y });
    if (point.path.length > 65) point.path.shift();
  }
}
function drawTrail(g, path, ink) {
  for (let j = 1; j < path.length; j++) line(g, path[j-1].x, path[j-1].y, path[j].x, path[j].y, ink);
}
function fixed(dt, f) {
  let remain = clamp(dt, 0, .1);
  while (remain > 0) { const d = Math.min(1 / 120, remain); remain -= d; f(d); }
}
function room(make, step, paint, show) {
  return {
    create() {
      const state = { time: 0, ...make() };
      return {state, step(dt, i = {}) { fixed(dt, (d) => { state.time += d; step(state, d, i); }); }, draw(g, t = 0) { paint(g, state, t); }};
    },
    preview(g, t = 0) { paint(g, { time: t, ...make(), ...show(t) }, t); },
  };
}

const grainPockets = [[115, 59], [172, 115], [232, 65], [262, 121]];
const pleurotus = room(
  () => ({ tips: [movingPoint(53, 78), movingPoint(54, 105)], reserve: 1, pockets: grainPockets.map(() => false) }),
  (s, dt, i) => {
    const commands = [{x: i.x ?? 0, y: i.y ?? 0}, i.aim ?? {x: 0, y: 0}];
    s.tips.forEach((tip, n) => {
      const m = commands[n], across = Math.abs(m.y);
      const scaling = across ? .28 + .72 * clamp(s.reserve * 1.8) : 1;
      tip.x = clamp(tip.x + m.x * dt * 48, 34, 287);
      tip.y = clamp(tip.y + m.y * scaling * dt * 39, 43, 138);
      s.reserve = clamp(s.reserve + dt * (Math.abs(m.x) * .034 - across * .22));
      trail(tip);
      grainPockets.forEach(([x, y], p) => {
        if (!s.pockets[p] && Math.hypot(tip.x - x, tip.y - y) < 9) {
          s.pockets[p] = true; s.reserve = clamp(s.reserve + .34);
        }
      });
    });
  },
  (g, s, t) => {
    vignette(g, t, "#302d25", "#3c392c", "#474132", "#766c52");
    for (let y = 34; y < 150; y++) {
      const v = (y - 91) / 58, w = Math.floor(142 * Math.sqrt(Math.max(0, 1 - v * v)));
      rect(g, 160 - w, y, 2 * w, 1, y % 11 < 2 ? "#765b3e" : "#866849");
      for (let d = 0; d < 3; d++) {
        const x = 160 - w + ((y * (13 + d * 6) + d * 83) % Math.max(1, 2 * w - 12));
        rect(g, x, y, 5 + d * 2, 1, "#644f38");
      }
    }
    grainPockets.forEach(([x, y], j) => {
      oval(g, x, y, 10, 4, s.pockets[j] ? "#a99364" : "#5c4d39");
      px(g, x, y, s.pockets[j] ? "#f2df9e" : "#968466");
    });
    s.tips.forEach((tip, j) => {
      const ink = j ? "#dbba95" : "#d4d7a1";
      drawTrail(g, tip.path, ink);
      stamp(g, tip.x, tip.y, 2 + s.reserve * 2, ink);
      px(g, tip.x + 1, tip.y - 1, "#ffebbe");
    });
    underside(g, 40, 118, 16, 5, "#b6ac8a", "#827b61", "#cfc1a0");
    underside(g, 51, 128, 12, 4, "#a4997d", "#8e795d", "#cfc1a0");
    border(g, "#332a22");
  },
  (t) => ({ tips: [movingPoint(123 + Math.sin(t) * 19, 62), movingPoint(175 + Math.cos(t) * 23, 116)].map((p, i) => ({ ...p, path: [{x: 52,y:78+i*25},{x:p.x-30,y:p.y+9},p]})), reserve: .7, pockets:[true,true,false,false] })
);

const shiitake = room(
  () => ({ caps: [.28, .34], water: [.03, .03], runoff: [0, 0] }),
  (s, d, i) => {
    const a = clamp(i.secondary ?? 0), b = clamp(i.pressure ?? 0), share = Math.max(1, a + b);
    [a / share, b / share].forEach((value, j) => {
      const absorb = j ? 0.63 : 1.12, drain = j ? .09 : .16;
      s.water[j] = clamp(s.water[j] + d * (value * absorb - drain - s.water[j] * .18));
      s.caps[j] = follow(s.caps[j], .21 + s.water[j] * (j ? .65 : .69), j ? 1.1 : 1.7, d);
      s.runoff[j] = follow(s.runoff[j], s.water[j] > .75 ? value : 0, 4, d);
    });
  },
  (g, s, t) => {
    vignette(g, t, "#424139", "#4c5043", "#5a5443", "#737d5f");
    oval(g, 160, 139, 131, 17, "#3d382f");
    rect(g, 43, 126, 234, 17, "#755339");
    oval(g, 159, 126, 117, 12, "#927451");
    texture(g, [53, 127, 211, 13], ["#584437", "#ad8a59"], 65);
    s.caps.forEach((cap, j) => {
      const x = j ? 217 : 101, h = 22 + Math.round(cap * 39), y = 126 - h;
      rect(g, x - 4, y, 9, h, "#a9997c");
      rect(g, x - 3, y, 2, h, "#cfbb95");
      const r = Math.round(14 + cap * (j ? 24 : 30));
      underside(g, x, y, r, Math.round(5 + cap * 7), j ? "#9e7049" : "#a2835a", "#705942", "#cfaf82");
      for (let n = 0; n < 13; n++) {
        const u = x - r * .8 + n * r * .128, v = y - 2 - Math.floor(n * 7 % Math.max(3, r / 6));
        rect(g, u, v, 2 + n % 3, 1, n % 2 ? "#ba9d71" : "#947555");
      }
      const m = s.water[j];
      for (let n = 0; n < Math.floor(m * 12); n++)
        px(g, x - 12 + n * 2, 124 + n % 4, "#78a6a0");
      for (let i = 0; i < Math.round(s.runoff[j] * 5); i++)
        rect(g, x + r + i % 2, y + (t * 29 + i * 7) % h, 1, 2, "#84b3a5");
      disk(g, x, 25, 2, "#8da9a1");
      line(g, 160, 14, x, 25, "#637774");
    });
    border(g, "#37352c");
  },
  (t) => ({caps:[.55+Math.sin(t)*.18,.54+Math.cos(t*.8)*.16], water:[.57,.62], runoff:[.4,0]})
);

const prataiolo = room(
  () => ({ cap: 0, shift: 0, wedge: 0, loose: false }),
  (s, d, i) => {
    s.cap = follow(s.cap, clamp(i.pressure ?? 0), 4, d);
    s.shift = follow(s.shift, (i.x ?? 0) * 22, 6, d);
    const leverage = Math.max(0, s.shift / 22) * s.cap;
    s.wedge = clamp(s.wedge + d * (leverage > .43 ? leverage * .95 : s.loose ? .0 : -.12), 0, 1.3);
    if (s.wedge >= .83) s.loose = true;
  },
  (g, s, t) => {
    vignette(g, t, "#65534a", "#775e4c", "#92734f", "#9d8060");
    rect(g, 5, 63, 310, 112, "#71553e");
    texture(g, [11, 64, 297, 103], ["#8b6a48", "#604733", "#987959"], 133);
    oval(g, 150, 131, 81, 31, "#544133");
    const cx = 139 + s.shift * .63, cy = 105 - 28 * s.cap;
    rect(g, cx - 5, cy, 10, 53 - (cy - 77), "#bfa187");
    rect(g, cx - 2, cy, 5, 53 - (cy - 77), "#d8c6ad");
    underside(g, cx, cy, Math.round(16 + s.cap * 22), Math.round(6 + s.cap * 3), "#e8d8ba", "#ab8e77", "#c3a086");
    const wx = 182 + s.wedge * 51, wy = 72 - Math.sin(Math.min(1, s.wedge) * Math.PI * .7) * 29;
    for (let i = 0; i < 23; i++) {
      rect(g, wx + i * 2, wy + i * s.wedge * .41, 2, 20 - i % 4, "#936b45");
      rect(g, wx + i * 2, wy + i * s.wedge * .41, 2, 2, "#aa835b");
    }
    for (let k = 0; k < Math.floor(s.wedge * 28); k++) px(g, 160 + k * 11 % 76, 80 + (k * 17 + t * 38) % 45, "#ae8c67");
    border(g, "#473a32");
  },
  (t) => ({cap:.8+.15*Math.sin(t), shift:17, wedge:.5+.24*Math.sin(t*.7)})
);

const wetDrop = (x, y, large = false) => ({x, y, vx: 0, vy: 0, large, onLeaf: false});
const leafY = (x, tilt) => 76 + (x - 160) * tilt;
const vescia = room(
  () => ({ tilt: .32, drops: [wetDrop(167, 27, false)], puffs: [], rain: 1.65 }),
  (s, dt, io) => {
    s.tilt = follow(s.tilt, (io.x ?? 0) * .55, 6, dt);
    s.rain -= dt;
    if (s.rain <= 0) {
      s.rain += 1.65;
      const n = Math.round(s.time / 1.65);
      s.drops.push(wetDrop(160 + (n % 3 - 1) * 13, 9, n % 2 === 1));
    }
    for (const p of s.drops) {
      const by = p.y;
      if (p.onLeaf) {
        p.vx = (p.vx + s.tilt * dt * 244) * Math.exp(-1.3 * dt);
        p.x += p.vx * dt;
        p.y = leafY(p.x, s.tilt) - 2;
        if (p.x < 99 || p.x > 221) {p.onLeaf = false; p.rolled = true; p.vx *= .31; p.vy = 16;}
      } else {
        p.vy += 191 * dt; p.y += p.vy * dt; p.x += p.vx * dt;
        if (!p.rolled && p.x >= 99 && p.x <= 221 && by <= leafY(p.x, s.tilt) && p.y >= leafY(p.x, s.tilt)) {
          p.onLeaf = true; p.vy = 0; p.y = leafY(p.x, s.tilt) - 2;
        }
        if (p.y >= 128 && by < 128 && (Math.abs(p.x - 87) < 23 || Math.abs(p.x - 233) < 23)) {
          s.puffs.push({x:p.x,y:127,age:0,large:p.large});
          p.y = 191;
        }
      }
    }
    s.drops = s.drops.filter((p) => p.y < 187).slice(-12);
    s.puffs = s.puffs.filter((p) => (p.age += dt) < 1.6);
  },
  (g, s, t) => {
    vignette(g, t, "#506659", "#657b66", "#68724d", "#949c78");
    for (const x of [51, 273]) {
      line(g, x, 141, x + Math.sin(t) * 4, 37, "#5b7251");
      for (let j = 0; j < 5; j++) {
        const y = 44 + j * 16;
        oval(g, x - 5 + j % 3 * 5, y, 10, 4, "#6f8b5a");
      }
    }
    for (const x of [87,233]) {
      oval(g, x, 144, 18, 8, "#726649");
      oval(g, x, 136, 15, 11, "#ada076");
      oval(g, x - 1, 132, 11, 6, "#c5b88a");
      oval(g, x, 127, 3, 1, "#8c7d60");
    }
    for (let j = 99; j <= 221; j++) {
      const depth = 1 + Math.round(7 * Math.sin((j-99)*Math.PI/122));
      rect(g, j, leafY(j, s.tilt), 1, depth, "#53794c");
      px(g, j, leafY(j, s.tilt), "#a5b475");
    }
    line(g, 160, 79, 169, 147, "#6b7953");
    for (const p of s.drops) {
      rect(g, p.x, p.y - 2, p.large ? 3 : 1, p.large ? 5 : 3, "#b2ddd0");
      px(g, p.x + 1, p.y, "#e1e4bb");
    }
    for (const p of s.puffs) {
      const n = p.large ? 39 : 15;
      for (let j = 0; j < n; j++) {
        const a = j * 2.4, r = (p.large ? 34 : 19) * p.age * (j % 7 + 4) / 10;
        px(g, p.x + Math.cos(a) * r, p.y - 6 - p.age * 20 + Math.sin(a) * r, p.age < .6 ? "#d4c191" : "#b0a177");
      }
    }
    border(g, "#435349");
  },
  (t) => ({tilt:.5*Math.sin(t),drops:[wetDrop(158, 33+25*Math.sin(t), true)],puffs:[{x:233,y:129,age:.5+Math.sin(t)*.24,large:true}]})
);

const cupX = 160, cupY = 111, cupRadius = 24;
const nestMoss = [[32, 90, 146], [213, 280, 145]];
const nestRain = [160, 143, 171, 151, 177, 154, 165, 162];
function cupCoordinates(tilt, x, y) {
  return [cupX + x * Math.cos(tilt) - y * Math.sin(tilt),
    cupY + x * Math.sin(tilt) + y * Math.cos(tilt)];
}
function nestDrop(x, large) { return { ...wetDrop(x, 16, large), hit: false }; }
function nestGround(x) {
  return nestMoss.find(([a, b]) => x >= a && x <= b)?.[2] ?? 167;
}

const nido = room(
  () => ({ tilt: 0, drops: [nestDrop(160, true)], eggs: [], rain: 1.14, sequence: 0,
    resting: 4, returning: 0, splash: [], knock: 0 }),
  (s, dt, io) => {
    s.tilt = follow(s.tilt, clamp(io.x ?? 0, -1, 1) * 1.04, 8, dt);
    s.rain -= dt;
    if (s.rain <= 0) {
      s.rain += 1.14;
      s.sequence = (s.sequence + 1) % nestRain.length;
      s.drops.push(nestDrop(nestRain[s.sequence], s.sequence % 3 !== 2));
    }
    const cs = Math.cos(s.tilt), sn = Math.sin(s.tilt);
    const [rimX, rimY] = cupCoordinates(s.tilt, 0, -8);
    for (const p of s.drops) {
      const by = p.y;
      p.vy += 234 * dt; p.y += p.vy * dt;
      const mouthY = rimY + (p.x - rimX) * sn / cs;
      const localX = (p.x - rimX) / cs;
      if (!p.hit && Math.abs(localX) <= cupRadius && by <= mouthY && p.y >= mouthY) {
        p.hit = true;
        s.knock = 1;
        s.splash.push({x:p.x, y:mouthY, age:0, cup:true, large:p.large});
        if (s.resting > 0) {
          s.resting--; s.returning = 1.4;
          const angle = clamp(s.tilt * 1.0 + localX / 72, -1.32, 1.32);
          const speed = p.large ? 144 : 106;
          s.eggs.push({
            x:p.x, y:mouthY - 2, vx:Math.sin(angle)*speed, vy:-Math.cos(angle)*speed,
            trail:[], phase:"flight", bounce:0, age:0, record:0,
          });
        }
      } else if (!p.hit && p.y >= nestGround(p.x)) {
        p.hit = true;
        s.splash.push({x:p.x,y:nestGround(p.x),age:0,cup:false,large:p.large});
      }
    }
    s.drops = s.drops.filter((p) => !p.hit);
    for (const e of s.eggs) {
      const oldX = e.x, oldGround = nestGround(oldX) - 2;
      e.age += dt;
      if (e.phase === "rest") continue;
      e.vy += 188 * dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (e.x < 9 || e.x > 311) {
        e.x = clamp(e.x,9,311); e.vx *= -.36;
      }
      const nextGround = nestGround(e.x) - 2;
      if (nextGround < oldGround && e.y > nextGround) {
        // A pellet below the lip hits the moss bank's side, not its top.
        e.x = oldX; e.vx *= -.34;
      }
      const ground = nestGround(e.x) - 2;
      if (e.vy > 0 && e.y >= ground) {
        e.y = ground;
        if (e.bounce === 0 && e.vy > 28) {
          s.splash.push({x:e.x,y:ground,age:0,cup:false,large:false});
          e.bounce++;
          e.phase = "bounce";
          e.vy *= -.17;
          e.vx *= .46;
        } else {
          e.phase = "rest"; e.vx = 0; e.vy = 0; e.trail = []; e.age = 0;
        }
      }
      if (e.phase !== "rest" && (e.record += dt) >= .055) {
        e.trail.push({x:e.x,y:e.y});
        if (e.trail.length > 7) e.trail.shift();
        e.record = 0;
      }
    }
    s.eggs = s.eggs.filter((e) => e.phase !== "rest" || e.age < 10).slice(-12);
    s.knock = Math.max(0, s.knock - dt * 5);
    s.splash = s.splash.filter((p) => (p.age += dt) < .44);
    s.returning -= dt;
    if (s.returning < 0 && s.resting < 4) { s.resting++; s.returning = .8; }
  },
  (g, s, t) => {
    rect(g,0,0,320,180,"#3d564d");
    rect(g,5,17,310,149,"#526659");
    for (const [x,y,a,b] of [[37,82,44,55],[92,71,22,48],[266,75,31,57],[311,74,25,48]]) {
      oval(g,x,y,a,b,"#455c50"); oval(g,x+3,y+1,a-7,b-9,"#496253");
    }
    texture(g,[5,60,307,98],["#5d7260","#546857","#627764"],110,4);
    for (const [x, sign] of [[32,1],[289,-1],[83,-1],[246,1]]) {
      line(g,x,139,x+sign*16,58,"#627850");
      for (let j=0;j<4;j++) {
        const y=70+j*14, d=Math.sin(t*.7+j+x)*2.1;
        line(g,x+sign*(14-j*2),y+5,x+sign*(22-j*2)+d,y,"#6e8959");
        rect(g,x+sign*(21-j*2)+d,y-1,4,2,"#829366");
      }
    }
    rect(g,5,166,310,10,"#766653");
    for (const [a,b,y] of nestMoss) {
      oval(g,(a+b)/2,y+8,Math.round((b-a)/2),10,"#635b4b");
      oval(g,(a+b)/2,y+4,Math.round((b-a)/2)-2,5,"#7f8261");
      texture(g,[a+4,y,b-a-8,6],["#a0a478","#6b7955","#8b9368"],23,a);
    }
    texture(g,[12,166,286,9],["#978466","#685a48"],76,4);
    for (let i=0;i<38;i++) {
      const x=8+(i*53)%304,y=10+(i*29+t*(19+i%3*9))%149;
      rect(g,x,y,1,1+i%3,"#6c8a7f");
    }
    // A wet leaf suggests where the next playable drop comes from.
    for(let x=112;x<=183;x++) {
      const f=(x-112)/71, y=12+6*Math.sin(f*Math.PI);
      rect(g,x,y,1,1+Math.round(7*Math.sin(f*Math.PI)),"#537654");
      px(g,x,y,"#7b9b66");
    }
    px(g,166,22,"#bdd8bc");
    oval(g,160,169,35,6,"#5e5546");
    for(let j=0;j<5;j++) line(g,152+j*4,165,155+j*2,cupY+7,"#937a55");
    rect(g,157,cupY+6,3,47,"#baa077");
    const quake = s.knock ? Math.sin(t*35)*s.knock*.036 : 0;
    const at = (u,v)=>cupCoordinates(s.tilt+quake,u,v);
    for(let u=-24;u<=24;u++) {
      const b=13*Math.sqrt(1-(u/24)**2);
      line(g,...at(u,-8),...at(u,b),"#73583e");
      line(g,...at(u,-6),...at(u,b-2),u%5<2?"#a28255":"#94744f");
      px(g,...at(u,-8),"#e0c895");
      if(u%4===0) px(g,...at(u,b-2),"#c1a477");
    }
    for(let j=0;j<s.resting;j++){
      const ink=j%2?"#c5aa78":"#d6bd89";
      oval(g,...at(j*8-12,-6+(j%2)*2),3,2,ink);
      px(g,...at(j*8-13,-8+(j%2)*2),"#eee0ab");
    }
    for(const p of s.drops) {
      const length = clamp(p.vy * (p.large ? .061 : .043),2,8);
      rect(g,p.x,p.y-length,1,length,p.large?"#b0d1bf":"#90b7a9");
      px(g,p.x,p.y,"#dbe6ca");
      if(p.large) px(g,p.x+1,p.y-1,"#add3ba");
    }
    for(const e of s.eggs){
      (e.trail??[]).forEach((p,i)=>{if(i%2===0)px(g,p.x,p.y,i<3?"#8b8b68":"#aba37c");});
      if(e.phase==="rest") oval(g,e.x+1,e.y+2,4,1,"#655c4a");
      oval(g,e.x,e.y,3,2,"#b79a6a");px(g,e.x-1,e.y-1,"#ead1a0");
    }
    for(const p of s.splash){
      for(let j=0;j<(p.large?9:5);j++){
        const a=j*2.39,r=p.age*(p.cup?43:24);
        px(g,p.x+Math.cos(a)*r,p.y-3-Math.abs(Math.sin(a))*r+p.age*p.age*29,
           p.age<.20?"#dce4bc":"#91a88e");
      }
    }
    border(g,"#35483d");
  },
  (t) => {
    const tilt=.66*Math.sin(t*.87), a=((t+.32)%1.3+1.3)%1.3, sign=tilt<0?-1:1;
    return {tilt,drops:[{...nestDrop(162,true),y:24+60*((t*.9)%1),vy:95}],
      eggs:[{x:160+sign*100*a,y:106-116*a+88*a*a,phase:"flight",trail:Array.from({length:6},(_,j)=>{
        const u=Math.max(0,a-(6-j)*.056);return{x:160+sign*100*u,y:106-116*u+88*u*u};
      })},{x:229,y:143,phase:"rest"},{x:77,y:144,phase:"rest"}],resting:3,
      splash:a<.35?[{x:160,y:104,age:a,cup:true,large:true}]:[]};
  }
);

const breadGrid = [18, 10, 55, 35, 12];
const initialCrumbs = [[92, 82], [228, 86]];
function crumbCell(x,y) {
  const [w,h,l,t,d] = breadGrid;
  return clamp(Math.floor((x-l)/d),0,w-1) + clamp(Math.floor((y-t)/d),0,h-1)*w;
}
const muffa = room(
  () => {
    const edges = initialCrumbs.map(([x,y])=>movingPoint(x,y)), growth=new Array(180).fill(0);
    edges.forEach((p,i)=>{growth[crumbCell(p.x,p.y)]=i+1;});
    return {edges,growth,linked:false,flux:0,stored:[.55,.18]};
  },
  (s,d,i)=>{
    const moves=[{x:i.x??0,y:i.y??0},i.aim??{x:0,y:0}];
    s.edges.forEach((p,j)=>{
      const m=moves[j];
      p.x=clamp(p.x+m.x*d*36,58,265);p.y=clamp(p.y+m.y*d*33,38,151);
      const n=crumbCell(p.x,p.y), k=n%18;
      const neighbors=[n,k?n-1:-1,k<17?n+1:-1,n+18,n-18];
      if(neighbors.some(id=>s.growth[id]===2-j))s.linked=true;
      if(!s.growth[n]){s.growth[n]=j+1;s.stored[j]=clamp(s.stored[j]+.025);}
      trail(p);
    });
    if(s.linked){
      const diff=s.stored[0]-s.stored[1];
      s.flux=follow(s.flux,diff,3,d);
      s.stored[0]-=d*diff*.41;s.stored[1]+=d*diff*.41;
    }
  },
  (g,s,t)=>{
    vignette(g,t,"#554838","#615745","#74624b","#a99674");
    oval(g,160,102,126,69,"#5b402d");
    oval(g,160,96,120,67,"#af8052");
    oval(g,158,92,111,60,"#d0ac72");
    texture(g,[56,41,207,101],["#b18c5a","#d6b77d","#b89865"],160);
    for(let i=0;i<38;i++){
      const x=67+i*47%188,y=43+i*37%100;
      oval(g,x,y,2+i%4,2,"#af8957");
    }
    s.growth.forEach((owner,i)=>{
      if(!owner)return;
      const x=61+i%18*12,y=41+Math.floor(i/18)*12;
      oval(g,x,y,7,5,owner===1?"#7a966f":"#8e8073");
      oval(g,x-1,y-1,4,3,owner===1?"#9bab83":"#b3a289");
      px(g,x+3,y-1,"#e1d3a6");
    });
    s.edges.forEach((p,i)=>{
      drawTrail(g,p.path,i===0?"#95ae82":"#b7a99a");
      disk(g,p.x,p.y,3,i===0?"#d0d5a5":"#e7caaa");
    });
    if(s.linked) for(let j=0;j<7;j++){
      const f=(t*.24+j*.16)%1,k=Math.round(4+Math.abs(s.flux)*12);
      const cat=s.edges[0].path;
      const p=cat[Math.min(cat.length-1,Math.floor(f*cat.length))];
      stamp(g,p.x,p.y-Math.sin(f*Math.PI)*k,1,"#ddd9a3");
    }
    border(g,"#473a2d");
  },
  (t)=>({linked:true,flux:.3,growth:Array.from({length:180},(_,i)=>Math.abs(i%18-8)+Math.abs(Math.floor(i/18)-5)<6?(i%18<8?1:2):0),edges:[movingPoint(138+Math.sin(t)*10,99),movingPoint(191+Math.cos(t)*12,87)]})
);

const lievito = room(
  () => ({ gas:.22, hold:0, burst:0, strain:.22 }),
  (s,d,i)=>{
    const l=clamp(i.secondary??0), r=clamp(i.pressure??0);
    s.hold=follow(s.hold,l,4,d);
    s.gas=clamp(s.gas+d*(r*.40-(1-s.hold)*.075),.14,1.18);
    s.strain=s.gas/(.67+s.hold*.48);
    s.burst=Math.max(0,s.burst-d);
    if(s.strain>1.17){s.burst=.85;s.gas=.23;}
  },
  (g,s,t)=>{
    vignette(g,t,"#685646","#927259","#a4845d","#c79870");
    oval(g,160,119,135,49,"#746048");
    oval(g,160,113,128,45,"#b2916c");
    oval(g,159,108,117,43,"#cfa17b");
    texture(g,[63,73,198,62],["#cc9d76","#b98e64","#d3ab82"],115);
    for(let i=0;i<19;i++){const x=65+i*47%192,y=81+i*29%46;oval(g,x,y,2+i%4,2,"#b88d65");}
    const rad=Math.round(17+s.gas*62), rise=Math.round(12+s.gas*(34+s.hold*9));
    const wobble=Math.round(Math.sin(t*5)*Math.max(1,s.strain*2.7));
    oval(g,160,104,rad,rise,"#e1ba91");
    oval(g,158,104,Math.max(3,rad-4),Math.max(4,rise-4),"#c89c78");
    oval(g,154-wobble,100,Math.max(3,rad-12),Math.max(4,rise-9),"#d5a77f");
    line(g,160-rad*.56,104-rise*.58,160-rad*.15,104-rise*.75,"#ecd2a2");
    if(s.burst)for(let j=0;j<20;j++){
      const a=j*2.4,r=(1-s.burst)*65;
      px(g,160+Math.cos(a)*r,87+Math.sin(a)*r*.7,"#efd1a5");
    }
    border(g,"#564538");
  },
  (t)=>({gas:.63+Math.sin(t*1.5)*.24,hold:.55,burst:0,strain:.9})
);

const veins = [
  [[70,97],[104,66],[152,54],[202,60],[250,95]],
  [[70,97],[108,100],[155,96],[200,100],[250,95]],
  [[70,97],[111,128],[148,142],[197,130],[250,95]],
];
function curve(nodes, f) {
  const scale=clamp(f,0,.99997)*(nodes.length-1),j=Math.floor(scale),a=nodes[j],b=nodes[j+1];
  return {x:a[0]+(b[0]-a[0])*(scale-j),y:a[1]+(b[1]-a[1])*(scale-j)};
}
const micorriza = room(
  () => ({route:[1,1], amount:[.02,.04,.02], flow:[0,0], fromRoot:.54, fromFungus:.61, arrivals:[0,0]}),
  (s,d,i)=>{
    s.route[0]=(i.y??0)<-.36?0:(i.y??0)>.36?2:1;
    const ry=i.aim?.y??0;s.route[1]=ry<-.36?0:ry>.36?2:1;
    const a=clamp(i.pressure??0),b=clamp(i.secondary??0);
    const pump=[a,b];
    for(let j=0;j<2;j++){
      s.flow[j]+=d*pump[j]*(.53+s.amount[s.route[j]]*.48);
      if(s.flow[j]>=1){
        s.flow[j]-=1;s.arrivals[j]++;
        if(j===0){s.fromRoot=clamp(s.fromRoot-.08);s.fromFungus=clamp(s.fromFungus+.13);}
        else{s.fromFungus=clamp(s.fromFungus-.08);s.fromRoot=clamp(s.fromRoot+.13);}
      }
    }
    for(let k=0;k<3;k++){
      const load=(s.route[0]===k?a:0)+(s.route[1]===k?b:0);
      s.amount[k]=clamp(s.amount[k]+d*(load*.22-(load?0:.05)),.02,1);
    }
  },
  (g,s,t)=>{
    vignette(g,t,"#614e3d","#72583e","#674e38","#9f825a");
    texture(g,[11,8,296,156],["#624934","#8b6a48","#9e7750"],154);
    for(const dir of [-1,1]){
      const root=160+dir*94,ink=dir<0?"#ae8753":"#b3a17a";
      for(let j=0;j<10;j++){
        const xx=root+dir*(j*17%48),yy=26+j*17%109;
        line(g,root,94,xx,yy,ink);line(g,xx,yy,xx+dir*10,yy-9,"#a18561");
      }
    }
    veins.forEach((v,j)=>{
      const r=1+Math.round(s.amount[j]*4);
      for(let i=0;i<43;i++){
        const p=curve(v,i/42);
        stamp(g,p.x,p.y,r,s.amount[j]>.45?"#a69470":"#917657");
        if(i%3===0) px(g,p.x,p.y-1,"#b19b76");
      }
    });
    for(let j=0;j<2;j++){
      const f=j ? 1-s.flow[j] : s.flow[j],v=veins[s.route[j]],p=curve(v,f);
      disk(g,p.x,p.y,3,j?"#a0c9ad":"#dbba73");
      px(g,p.x,p.y-1,"#f0d7a2");
    }
    oval(g,66,95,11,7,"#a48659");oval(g,253,95,13,8,"#9d8764");
    disk(g,66,94,2+s.fromRoot*4,"#d1ad71");disk(g,253,94,2+s.fromFungus*4,"#a6b28b");
    border(g,"#544134");
  },
  (t)=>({route:[0,2],amount:[.75,.26,.56],flow:[(t*.4)%1,(t*.42+.3)%1],fromRoot:.61,fromFungus:.72})
);

const spugnola = room(
  () => ({rim:[0,0],water:[0,0],drops:[wetDrop(135,18),wetDrop(185,13)],rain:1.04,drains:[0,0]}),
  (s,d,i)=>{
    const m=[i.y??0,i.aim?.y??0];
    m.forEach((y,j)=>{
      s.rim[j]=follow(s.rim[j],-y,7,d);
      s.drains[j]=follow(s.drains[j],s.rim[j]<-.22?s.water[j]:0,7,d);
      s.water[j]=clamp(s.water[j]-d*(s.rim[j]<-.22?.67:.04));
    });
    s.rain-=d;
    if(s.rain<=0){s.rain+=1.04;s.drops.push(wetDrop(135,11),wetDrop(185,11));}
    for(const p of s.drops){
      p.vy+=203*d;p.y+=p.vy*d;
      if(p.y>92&&!p.hit){
        p.hit=true;
        const j=p.x<160?0:1;
        if(s.rim[j]>.20){s.water[j]=clamp(s.water[j]+.23);p.y=190;}
      }
    }
    s.drops=s.drops.filter(p=>p.y<172);
  },
  (g,s,t)=>{
    vignette(g,t,"#4c6057","#607361","#5f644c","#849477");
    rect(g,149,123,22,32,"#bda985");rect(g,153,124,5,29,"#d5bf98");
    oval(g,160,106,65,41,"#72694f");oval(g,160,104,60,37,"#9d805a");
    for(let j=0;j<4;j++)for(let k=0;k<5;k++){
      const x=112+k*24+(j%2?7:0),y=81+j*13+(k%2?3:0);
      oval(g,x,y,7,3,"#6e5945");rect(g,x-4,y-4,9,1,"#b99b6f");
    }
    for(let j=0;j<2;j++){
      const x=j?185:135,y=95-s.rim[j]*19;
      line(g,160,110,x+(j?-13:13),y+9,"#ccb081");
      oval(g,x,y,18,6,"#d2b88a");
      oval(g,x,y+1,15,4,s.water[j]>.05?"#76a89b":"#6c634e");
      rect(g,x-6,y+1,Math.max(1,s.water[j]*24),1,"#b2d0ae");
      if(s.drains[j]>.05)for(let i=0;i<7;i++)
        rect(g,x+(j?1:-1)*i, y+7+(i*8+t*28)%38,1,2,"#a3c7b1");
    }
    for(const p of s.drops) rect(g,p.x,p.y-2,1,4,"#a9caba");
    border(g,"#405348");
  },
  (t)=>({rim:[Math.sin(t),Math.cos(t*1.2)],water:[.5,.23],drains:[0,.3],drops:[wetDrop(135,33+t%1*38)]})
);

const mensola = room(
  () => ({ extent:.22, base:.38, way:0, sag:0, pebble:0, connected:false }),
  (s,d,i)=>{
    const grow = clamp(i.pressure??0), brace=clamp(i.secondary??0);
    s.extent=clamp(s.extent+d*(grow*.40-Math.max(0,-(i.x??0))*.54),.16,1);
    s.base=clamp(s.base+d*(brace*.39-grow*.115),.16,1);
    s.sag=follow(s.sag,(8+s.pebble*15)*s.extent**1.8/(s.base+.24),5,d);
    s.pebble=follow(s.pebble,clamp(((i.x??0)+1)*.5),4,d);
    s.connected=56+190*s.extent>=235&&s.sag<23;
    s.way=follow(s.way,s.connected?1:0,3,d);
  },
  (g,s,t)=>{
    vignette(g,t,"#4d4a3c","#535747","#65644e","#979076");
    for(const x of [25,259]){
      rect(g,x,7,36,167,"#5a4737");rect(g,x+3,7,11,167,"#775941");
      for(let j=0;j<28;j++)rect(g,x+3+j*13%27,9+j*53%156,2,7+j%11,"#927153");
    }
    const root=56,span=190*s.extent,end=root+span,tip=95+s.sag;
    for(let x=root;x<=end;x++){
      const f=(x-root)/span,y=95+s.sag*f*f,h=Math.round(2+(1-f)*(5+9*s.base));
      rect(g,x,y,1,h,"#9e7f56");
      px(g,x,y,"#cfb37e");
      if(x%4!==0)px(g,x,y+h-1,"#b59868");
    }
    const dx=root+span*(.32+s.pebble*.61),f=(dx-root)/span,dy=93+s.sag*f*f;
    oval(g,dx,dy-1,7,4,"#757665");oval(g,dx-1,dy-3,5,2,"#aeaa8a");
    rect(g,235,118,28,5,s.connected?"#b6b989":"#9d956e");
    if(s.way>.05){
      const x=root+span*(.22+(t*.35)% .77),p=(x-root)/span;
      disk(g,x,92+s.sag*p*p,2,"#d7c58c");
    }else if(s.extent<.7)px(g,end,tip,"#e2cb92");
    border(g,"#454338");
  },
  (t)=>({extent:.76+.17*Math.sin(t*.85),base:.66,sag:14+Math.sin(t)*6,pebble:.56,way:.44,connected:true})
);

const move = "Levetta sinistra / frecce / touch";
const second = "levetta destra / WASD / secondo pad touch";
const right = "R2 / X / comando destro touch";
const left = "L2 / C / comando sinistro touch";
const entry = (id,name,bio,what,controls,engine,meta) => ({
  id, specimen:[name,bio,what,controls],
  animal:{...engine,view:"Vista in sezione",...meta},
});
export const entries = [
  entry(140,"Pleurotus","Un fungo che cresce sul legno.","Dirigi due punte di crescita tra le fibre. Attraversare la venatura costa risorse simulate; le tasche già collegate alimentano entrambe le punte.",`${move}: prima punta; ${second}: seconda punta. Muoviti lungo vena per conservare le risorse, poi attraversala verso le tasche scure.`,pleurotus,{shade:"#b3a17a",dual:true,aim:"PUNTA DX",movePad:"PUNTA SX",noAction:true}),
  entry(141,"Shiitake","Un fungo che forma cappelli su legno.","Dividi l’acqua simulata tra due cappelli. Uno reagisce rapidamente, l’altro con gradualità; l’acqua in eccesso scivola via.",`${left}: irriga a sinistra. ${right}: irriga a destra. Se premi entrambi dividi la stessa corrente.`,shiitake,{shade:"#a08265",pressure:"IRRIGA DX",secondary:"IRRIGA SX",stationary:true}),
  entry(142,"Prataiolo","Il cappello e il gambo si sviluppano sopra il terreno.","Apri il cappello e sposta il peso sotto il cuneo di terra. Sollevare e spostare il bordo insieme fa la differenza.",`${right}: apri il cappello. ${move}: sposta il peso a destra verso il cuneo, oppure indietro per osservare la differenza.`,prataiolo,{shade:"#b8977c",horizontal:true,pressure:"APRI",movePad:"PESO"}),
  entry(143,"Vescia","Le gocce di pioggia possono favorire il rilascio delle spore.","Inclina la foglia e guida le gocce a sinistra o a destra. Gocce grandi e piccole fanno sbuffi diversi, senza raccolta né punti.",`${move}: inclina la foglia a sinistra o a destra. Aspetta che una goccia rotoli oltre il bordo.`,vescia,{shade:"#8d9d77",horizontal:true,movePad:"INCLINA",noAction:true}),
  entry(144,"Fungo a nido d’uccello","Nelle specie a coppa, una goccia può far schizzare via i peridioli.","Orienta la coppa sotto la pioggia e osserva lo schizzo, la parabola e il rimbalzo dei peridioli sul muschio.",`${move}: inclina la coppa. Una goccia che entra lancia uno dei granuli; inclinandola troppo puoi far mancare il colpo.`,nido,{shade:"#a48a62",horizontal:true,movePad:"COPPA",noAction:true}),
  entry(145,"Muffa del pane","Le muffe formano colonie sulla superficie.","Guida due bordi stilizzati in due direzioni indipendenti. Quando entrano in contatto la rete ridistribuisce risorse immaginarie.",`${move}: bordo verde; ${second}: bordo grigio. Fai incontrare le colonie per vedere il flusso.`,muffa,{shade:"#9da586",dual:true,aim:"BORDO DX",movePad:"BORDO SX",noAction:true}),
  entry(146,"Lievito del pane","Il gas prodotto durante la lievitazione può gonfiare l’impasto.","Gonfia e sostieni una vescica di impasto. Se la tensione supera quello che il bordo sostiene, scoppia e la membrana riparte.",`${right}: gonfia. ${left}: sostieni la membrana. Modula entrambi per allungarla senza farla scoppiare.`,lievito,{shade:"#cb9c77",stationary:true,pressure:"GONFIA",secondary:"SOSTIENI"}),
  entry(147,"Fungo micorrizico","Nella simbiosi micorrizica radici e funghi scambiano risorse.","Invia due flussi opposti sulla stessa rete. I percorsi tenuti attivi più a lungo si allargano e trasportano più rapidamente.",`${move}: su/centro/giù sceglie la via del primo flusso, ${second} quella del secondo. ${right} e ${left}: avvia i flussi opposti.`,micorriza,{shade:"#b0a078",dual:true,aim:"VIA DX",movePad:"VIA SX",pressure:"FLUSSO SX",secondary:"FLUSSO DX"}),
  entry(148,"Spugnola","Il cappello ha cavità e creste dalla forma inconfondibile.","Deforma due bordi indipendenti in una spugnola giocattolo. Le pieghe profonde trattengono gocce, quelle abbassate le fanno scolare.",`${move} e ${second}: usa su per formare una tasca, giù per svuotarla. Ogni levetta muove un proprio bordo.`,spugnola,{shade:"#ac9775",dual:true,aim:"PIEGA DX",movePad:"PIEGA SX",noAction:true}),
  entry(149,"Fungo a mensola","I funghi a mensola sporgono spesso dal legno.","Estendi una mensola, rinforzane la base e prova a raggiungere l’appoggio opposto. Il detrito fa incurvare la parte sporgente sotto il suo peso.",`${right}: allunga. ${left}: rinforza la base. ${move}: sposta il detrito (a sinistra accorci anche la mensola).`,mensola,{shade:"#ada47f",horizontal:true,movePad:"DETRITO",pressure:"ALLUNGA",secondary:"RINFORZA"}),
];
