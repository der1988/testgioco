import { disk, line, rect } from "../art.js";

const W = 320, H = 180, TAU = Math.PI * 2;
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const mix = (a, b, q) => a + (b - a) * q;
const ease = (a, b, rate, dt) => mix(a, b, 1 - Math.exp(-rate * dt));
const mod = (a, b) => ((a % b) + b) % b;
const d2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function ellipse(g, x, y, rx, ry, ink) {
  if (ry <= 0 || rx <= 0) return;
  for (let i = -Math.floor(ry); i <= Math.floor(ry); i++) {
    const n = Math.floor(rx * Math.sqrt(1 - (i / ry) ** 2));
    rect(g, x - n, y + i, 1 + 2 * n, 1, ink);
  }
}
function specks(g, n, x, y, w, h, light, shade, t = 0) {
  for (let i = 0; i < n; i++)
    rect(g, x + mod(i * 73 + t * (i % 3 + 1), w), y + i * 41 % h, 1 + i % 4, 1, i % 4 ? shade : light);
}
function reed(g, x, y, t, ink, light, h = 16) {
  for (let i = -2; i < 3; i++) {
    const tall = h - Math.abs(i * 2);
    const sway = Math.sin(t * (1.3 + i * 0.1) + x * 0.06 + i) * 2.4;
    line(g, x + i, y, x + i * 2 + sway * 0.4, y - tall * 0.45, ink);
    line(g, x + i * 2 + sway * 0.4, y - tall * 0.45, x + i * 3 + sway, y - tall, light);
  }
}
function trim(g, ink, edge) {
  rect(g, 0, 0, W, 5, ink); rect(g, 0, H - 5, W, 5, ink);
  rect(g, 0, 0, 5, H, ink); rect(g, W - 5, 0, 5, H, ink);
  rect(g, 5, 5, W - 10, 1, edge);
}
function softGlint(g, x, y, reach, color) {
  rect(g, x - reach, y, 2 * reach + 1, 1, color);
  rect(g, x, y - reach, 1, 2 * reach + 1, color);
}
function actor(state, move, paint) {
  let prev = false, prevFix = false, time = 0;
  return { state, step(dt, input = {}) {
    dt = clamp(dt, 0, 0.05);
    if (!dt) return;
    time += dt;
    const strength = clamp(input.pressure ?? Number(Boolean(input.action)), 0, 1);
    const press = strength > 0.035;
    const fix = Boolean(input.fix);
    move(state, dt, {
      x: input.x ?? 0, y: input.y ?? 0, aim: input.aim,
      press, started: press && !prev, released: !press && prev, strength,
      secondary: clamp(input.secondary ?? 0, 0, 1), fix: fix && !prevFix,
    }, time);
    prev = press; prevFix = fix;
  }, draw(g, t = time) { paint(g, t, state); } };
}
function entry(id, specimen, create, paint, sample, meta) {
  return {
    id, specimen,
    animal: { create, preview: (ctx, t = 0) => paint(ctx, t, sample(create().state, t)), ...meta },
  };
}

function relief(g, t, p) {
  rect(g,0,0,W,H,p.sky);
  for (let y=27;y<151;y++) {
    const crest = Math.round(69 + Math.sin(y / 11) * 11 + Math.sin(y / 29) * 24);
    rect(g, 0, y, crest, 1, p.far);
    const edge = Math.round(256 + Math.sin(y / 18 + .7) * 29);
    rect(g, edge, y, W - edge, 1, p.far);
  }
  specks(g, 36, 8, 10, 304, 135, p.light, p.far);
  for (const [x, y, r] of [[22,41,20],[283,36,25],[45,128,20],[278,115,23]]) {
    ellipse(g,x,y,r,Math.round(r*.4),p.far);
    line(g,x-r*.57,y+2,x+r*.59,y-4,p.light);
  }
}
function terrain(g, t, floor, p) {
  for (let x=5;x<315;x++) {
    const y=floor(x);
    rect(g,x,y,1,H-y,p.floor);
    rect(g,x,y,1,1,p.light);
    const k=x%13;
    if(k>3) rect(g,x,Math.min(171,y+5+k),1,1,p.detail);
  }
  for(const x of [19,40,89,214,287,302])
    reed(g,x,floor(x),t,p.detail,p.light,10+x%7);
}
function profile(g, x, y, f, stride, p, k = "mouse", crouch = 0) {
  const scale = p.size ?? 1, by = y - (5 - 2 * crouch) * scale;
  const X = u => x + u * f * scale, Y = v => by + v * scale;
  ellipse(g, x, y + 1, (p.width + 2) * scale, Math.max(2, 2 * scale), p.shadow);
  if(k!=="hare" && k!=="pika") {
    line(g,X(-p.width*.55),Y(1),X(-p.width-3),Y(-1+Math.sin(stride)*2),p.edge);
    if(k==="mouse" || k==="fox") line(g,X(-p.width-3),Y(-1+Math.sin(stride)*2),X(-p.width-7),Y(1+Math.sin(stride)*3),p.skin);
  }
  for(const a of [-1,1]){
    const beat = Math.sin(stride+a*1.6)*2;
    line(g,X(a*(p.width-3)),Y(2),X(a*(p.width-3)+beat),y,p.edge);
    rect(g,X(a*(p.width-3)+beat),y-1,2*scale,1,p.light);
  }
  ellipse(g,x,by,p.width*scale,(5-crouch)*scale,p.edge);
  ellipse(g,X(-1),Y(-1),(p.width-1)*scale,(4-crouch)*scale,p.skin);
  ellipse(g,X(-2),Y(-2),Math.max(1,p.width*.62)*scale,2*scale,p.light);
  disk(g,X(p.width-1),Y(-3),3*scale,p.edge);
  disk(g,X(p.width-1),Y(-3.7),2*scale,p.skin);
  rect(g,X(p.width+1),Y(-3),2*scale,1,p.edge);
  rect(g,X(p.width-1),Y(-4),1,1,p.eye??"#ecd1a3");
  if(k==="hare") {
    line(g,X(p.width-2),Y(-5),X(p.width-5),Y(-12),p.edge);
    line(g,X(p.width-1),Y(-5),X(p.width-2),Y(-13),p.skin);
  } else if(k!=="mole" && k!=="seal") disk(g,X(p.width-2),Y(-6),2*scale,p.skin);
}

const critter = {
  mouse:{width:8,shadow:"#8c795e",edge:"#594337",skin:"#aa8260",light:"#ceab7c"},
  mole:{width:9,shadow:"#534237",edge:"#3e302b",skin:"#70584e",light:"#927468"},
  hedgehog:{width:10,shadow:"#7d7750",edge:"#50422f",skin:"#907152",light:"#b39569"},
  dormouse:{width:8,shadow:"#626647",edge:"#574738",skin:"#9b7c61",light:"#c6a188"},
  squirrel:{width:8,shadow:"#5e6351",edge:"#483d37",skin:"#8f7562",light:"#b2a08a"},
  jerboa:{width:7,shadow:"#a48a61",edge:"#67523c",skin:"#ba9469",light:"#d9ba84"},
  pika:{width:8,shadow:"#899072",edge:"#61533a",skin:"#ab9470",light:"#c9b48d"},
  meerkat:{width:8,shadow:"#a49161",edge:"#66553e",skin:"#b19b69",light:"#d3be92"},
  rat:{width:9,shadow:"#647a65",edge:"#4b4135",skin:"#837260",light:"#a39177"},
  skunk:{width:10,shadow:"#7b7856",edge:"#343632",skin:"#4e4c40",light:"#ded2a6"},
};

const hamsterGate = { x: 139, end: 155, top: 84, bottom: 106 };
function hamsterFits(s,x,y) {
  const high = 6 + s.pouch[0]*1.7, low = 6 + s.pouch[1]*1.7;
  return x>=15 && x<=305 && y-high>=13 && y+low<=166 &&
    (x+7<=hamsterGate.x || x-7>=hamsterGate.end || (y-high>=hamsterGate.top && y+low<=hamsterGate.bottom));
}
function hamster() {
  let left = false;
  return actor({x:57,y:95, f:1,stride:0,pouch:[4,4],seeds:[],pile:[{x:49,y:66,n:5},{x:258,y:118,n:8}]},
    (s,dt,i) => {
      const flags=[i.secondary>.1,i.press], edges=[flags[0]&&!left,i.started];
      left=flags[0];
      if(i.x) s.f=Math.sign(i.x);
      for(let j=0;j<2;j++) if(edges[j]&&s.pouch[j]>0){
        const n=s.pouch[j]; s.pouch[j]=0;
        for(let q=0;q<n;q++) s.seeds.push({x:s.x+s.f*(6+q%2*4),y:s.y+(j?1:-1)*(8+q*2)});
      }
      const n=Math.max(1,Math.hypot(i.x,i.y)), rate=57-(s.pouch[0]+s.pouch[1])*1.9;
      const dx=i.x*rate/n*dt, dy=i.y*rate/n*dt;
      if(hamsterFits(s,s.x+dx,s.y)) s.x+=dx;
      if(hamsterFits(s,s.x,s.y+dy)) s.y+=dy;
      s.stride+=Math.hypot(dx,dy)*.26;
      // Z is optional: gather a small amount without auto-recollecting a fresh drop.
      if(i.fix){
        const pile=s.pile.find(v=>v.n&&d2(s,v)<16);
        const j=s.pouch[0]<=s.pouch[1]?0:1;
        if(pile && s.pouch[j]<4){ pile.n--;s.pouch[j]++; }
      }
    }, drawHamster);
}
function drawHamster(g,t,s) {
  rect(g,0,0,W,H,"#9e8a68");
  ellipse(g,75,92,68,73,"#c0a57b");ellipse(g,224,91,85,72,"#c8af85");
  ellipse(g,67,79,41,23,"#d1b48d");ellipse(g,232,133,52,21,"#d5bb94");
  specks(g,97,8,7,301,165,"#dfc59c","#af9370");
  for(const [x,y] of [[25,40],[62,131],[283,51],[303,132]]) reed(g,x,y,t,"#926d49","#b69c65",16);
  const a=hamsterGate;
  for(const [y,end] of [[5,a.top],[a.bottom,175]]) {
    rect(g,a.x,y,a.end-a.x,end-y,"#72634f");
    rect(g,a.x+2,y,9,end-y,"#8d7a60");
    for(let i=y+6;i<end-2;i+=8) line(g,a.x+2,i,a.end-2,i-3,"#a18c6c");
  }
  rect(g,a.x,a.top-2,a.end-a.x,2,"#bca182");rect(g,a.x,a.bottom,a.end-a.x,2,"#bca182");
  for(const v of s.pile) for(let j=0;j<v.n;j++)
    rect(g,v.x+((j*7)%12)-5,v.y+(j*4)%9-4,2,2,"#ead1a0");
  for(const v of s.seeds) rect(g,v.x,v.y,2,2,"#eacc97");
  const {x,y,f}=s;
  profile(g,x,y+5,f,s.stride,critter.mouse,"mouse");
  for(let i=0;i<2;i++) if(s.pouch[i]){
    const sign=i?1:-1, r=2+s.pouch[i]*.68;
    ellipse(g,x+f*5,y+sign*(r-.5),r+1,r,"#b98864");
    rect(g,x+f*5,y+sign*(r+.3),2,1,"#e0b48c");
  }
  trim(g,"#6e5945","#c0a482");
}

const digCols=32, digRows=15, digUnit=9, digOffY=28, digOffX=16;
function dugIndex(x,y){return Math.floor((y-digOffY)/digUnit)*digCols+Math.floor((x-digOffX)/digUnit);}
function mole() {
  const map=new Uint8Array(digCols*digRows);
  for(let c=1;c<6;c++) for(let y=5;y<9;y++) map[y*digCols+c]=1;
  return actor({x:48,y:91,angle:0,stride:0,map,dug:0,turn:0,swipes:[0,0]},
    (s,dt,i,time) => {
      const l=i.secondary,r=i.strength;
      if(l+r>.05) {
        s.angle+=(l-r)*2.1*dt;
        if(Math.hypot(i.x,i.y)>.2){
          const desired=Math.atan2(i.y,i.x);
          s.angle+=clamp(Math.atan2(Math.sin(desired-s.angle),Math.cos(desired-s.angle)),-.5,.5)*dt*.7;
        }
        const advance=(l+r)*22*dt;
        s.x=clamp(s.x+Math.cos(s.angle)*advance,22,300);
        s.y=clamp(s.y+Math.sin(s.angle)*advance,36,154);
        s.stride+=advance*.27;
        for(const [u,v] of [[0,0],[5,4],[5,-4],[9,0]]){
          const x=s.x+Math.cos(s.angle)*u-Math.sin(s.angle)*v;
          const y=s.y+Math.sin(s.angle)*u+Math.cos(s.angle)*v, j=dugIndex(x,y);
          if(!s.map[j] && j>=0 && j<s.map.length) {s.map[j]=1;s.dug++;}
        }
      }
      s.swipes=[l,r]; s.turn=l-r;
    },drawMole);
}
function drawMole(g,t,s) {
  rect(g,0,0,W,H,"#765a42");rect(g,0,0,W,29,"#6c7951");
  for(let i=0;i<150;i++){
    const x=8+i*73%303,y=27+i*47%146;
    rect(g,x,y,1+i%5,1,i%4?"#85694d":"#a17a54");
  }
  for(let y=0;y<digRows;y++)for(let x=0;x<digCols;x++)if(s.map[y*digCols+x]){
    const px=digOffX+x*digUnit,py=digOffY+y*digUnit;
    rect(g,px,py,digUnit,digUnit,"#443930");
    if(!s.map[(y+1)*digCols+x]) rect(g,px,py+8,digUnit,1,"#977b59");
    if(iRoot(x,y)) rect(g,px+2,py+3,3,1,"#504034");
  }
  for(const [x,y] of [[32,72],[123,68],[205,75],[271,65]]){
    line(g,x,23,x+9,y-20,"#9b7952");line(g,x+9,y-20,x+17,y,"#997752");
    line(g,x+6,y-29,x+20,y-25,"#b08a5a");reed(g,x,24,t,"#516b49","#91a061",12);
  }
  const ca=Math.cos(s.angle),sa=Math.sin(s.angle);
  const P=(u,v)=>[s.x+ca*u-sa*v,s.y+sa*u+ca*v];
  disk(g,...P(-3,0),7,"#3d312d");disk(g,...P(-2,-1),6,"#756054");disk(g,...P(4,0),4,"#5d4945");
  disk(g,...P(8,0),2,"#bc8f82");
  for(let j=0;j<2;j++){
    const dir=j?1:-1, swing=Math.sin(t*18+j*2)*s.swipes[j]*4;
    line(g,...P(2,dir*3),...P(8+swing,dir*6),"#a5806c");
    disk(g,...P(7+swing,dir*6),2,"#c39b81");
    if(s.swipes[j]>.1) for(let h=0;h<4;h++) rect(g,...P(8+h+swing,dir*(7+h*1.7+Math.sin(t*10+h))),1,1,"#c19164");
  }
  trim(g,"#544338","#8a8356");
}
const iRoot=(x,y)=>(x*9+y*7)%13===0;

const hill=x=>115+Math.sin((x-19)/37)*21+Math.sin(x/17)*6;
function hedgehog(){
  return actor({x:45,y:hill(45),v:0,spin:0,f:1,curl:0,stride:0,grade:0},
    (s,dt,i)=>{
      s.curl=ease(s.curl,i.press?1:0,10,dt);
      const grade=(hill(s.x+1)-hill(s.x-1))/2;
      s.grade=grade;
      // Rolling trades strong steering and fast braking for a downhill boost.
      if(s.curl>.65){
        s.v+= (grade*153+i.x*24)*dt; s.v*=Math.exp(-dt*.44);
      }else s.v=ease(s.v,i.x*44,10,dt);
      s.v=clamp(s.v,-94,94);
      const nx=clamp(s.x+s.v*dt,13,306);
      if(nx===13||nx===306)s.v*=-.23;
      s.stride+=Math.abs(nx-s.x)*.21;s.spin+=(nx-s.x)*.14;
      s.x=nx;s.y=hill(nx);
      if(Math.abs(s.v)>2)s.f=Math.sign(s.v);
    },drawHedgehog);
}
function drawHedgehog(g,t,s){
  const p={sky:"#7c8b65",far:"#6b7b55",light:"#a1a06b",floor:"#74704d",detail:"#575e44"};
  relief(g,t,p);terrain(g,t,hill,p);
  for(let i=0;i<12;i++){
    const x=10+i*27,y=hill(x)+3;
    ellipse(g,x,y,7,2,"#6b6749");
    rect(g,x-4,y-1,4,1,"#9b8c5c");
  }
  if(s.curl<.54)profile(g,s.x,s.y,s.f,s.stride,critter.hedgehog,"mole",s.curl);
  const r=s.curl>.54?9:7, x=s.x-(s.curl>.54?0:s.f*3),y=s.y-r;
  disk(g,x,y,r,"#594c37");disk(g,x-1,y-1,r-2,"#8d7550");
  for(let i=0;i<13;i++){
    const a=TAU*i/13+(s.curl>.54?s.spin:0);
    if(s.curl<.54&&Math.sin(a)>.42)continue;
    line(g,x+Math.cos(a)*(r-3),y+Math.sin(a)*(r-3),x+Math.cos(a)*(r+1),y+Math.sin(a)*(r+1),i%3?"#a58a61":"#d5b17d");
  }
  trim(g,"#5c6349","#b3a87a");
}

const twigs=[{a:19,b:108,y:133},{a:115,b:216,y:103},{a:223,b:301,y:72}];
function twigY(k,x,bend){
  const twig=twigs[k], q=clamp((x-twig.a)/(twig.b-twig.a),0,1);
  return twig.y+Math.sin(Math.PI*q)*3+bend*q;
}
function dormouse(){
  return actor({x:58,y:133,f:1,twig:0,bend:[0,0,0],vx:0,vy:0,stride:0,grip:false,launch:0},
    (s,dt,i)=>{
      if(i.x)s.f=Math.sign(i.x);
      for(let j=0;j<3;j++){
        const w=twigs[j], reach=clamp((s.x-w.a)/(w.b-w.a),0,1);
        s.bend[j]=ease(s.bend[j],s.twig===j&&i.press?(14+14*Math.abs(i.x))*reach:0,8,dt);
      }
      s.grip=i.press&&s.twig>=0&&s.twig<3;
      if(s.twig>=0&&s.twig<3){
        const w=twigs[s.twig];
        if(i.released&&s.bend[s.twig]>3){
          s.vx=s.f*(30+s.bend[s.twig]*.92);
          s.vy=-65-s.bend[s.twig]*4.9;
          s.twig=-1;s.launch++;
        }else{
          s.x=clamp(s.x+i.x*(s.grip?28:40)*dt,w.a+3,w.b-3);
          s.y=twigY(s.twig,s.x,s.bend[s.twig]);s.stride+=Math.abs(i.x)*dt*6;return;
        }
      }
      if(s.twig===3) {
        s.x=clamp(s.x+i.x*42*dt,12,308);
        if(s.x<48){s.twig=0;s.x=25;s.y=133;}
        return;
      }
      const last=s.y;
      s.vx+=i.x*38*dt;s.vy+=180*dt;
      s.x=clamp(s.x+s.vx*dt,10,310);s.y+=s.vy*dt;
      if(s.vy>0){
        for(let j=2;j>=0;j--){
          const w=twigs[j],yy=twigY(j,s.x,s.bend[j]);
          if(s.x>=w.a&&s.x<=w.b&&last<=yy&&s.y>=yy){s.y=yy;s.twig=j;return;}
        }
        if(s.y>=157){s.y=157;s.twig=3;}
      }
    },drawDormouse);
}
function drawDormouse(g,t,s){
  const p={sky:"#70795c",far:"#5d6e53",light:"#a89f74"};
  relief(g,t,p);
  for(const [x,y,a] of [[43,7,26],[107,12,18],[198,11,27],[291,18,31]]){
    ellipse(g,x,y+18,a,18,"#45563f");ellipse(g,x-4,y+12,a-3,13,"#687952");
  }
  rect(g,0,156,W,24,"#615d49");
  for(let j=0;j<twigs.length;j++){
    const a=twigs[j];
    for(let x=a.a;x<=a.b;x++){
      const y=twigY(j,x,s.bend[j]);
      rect(g,x,y,1,3,"#69513a");rect(g,x,y,1,1,"#b09468");
    }
    for(let k=1;k<5;k++){
      const x=mix(a.a,a.b,k/5),y=twigY(j,x,s.bend[j]),q=Math.sin(t*1.03+k)*2;
      line(g,x,y,x-5,y+9,"#877451");
      ellipse(g,x-6+q,y+9,4,2,"#8e9b60");
    }
  }
  line(g,9,155,25,133,"#9d8760");
  profile(g,s.x,s.y,s.f,s.stride,critter.dormouse,"mouse",s.grip?.5:0);
  trim(g,"#515e49","#a5a17b");
}

function squirrel(){
  return actor({x:36,y:37,vx:23,vy:10,mem:[0,0],bank:0,f:1,stride:0,landed:false,travel:0},
    (s,dt,i)=>{
      if(i.fix){
        Object.assign(s,{x:36,y:37,vx:23,vy:10,mem:[0,0],bank:0,f:1,landed:false,travel:0});
      }
      s.mem[0]=ease(s.mem[0],i.secondary,8,dt);s.mem[1]=ease(s.mem[1],i.strength,8,dt);
      s.bank=s.mem[1]-s.mem[0];
      if(s.landed)return;
      const lift=(s.mem[0]+s.mem[1])*.5;
      s.vx=ease(s.vx,25+i.x*27+s.bank*30,2.4,dt);
      s.vy=ease(s.vy,58-lift*42+Math.abs(s.bank)*8,3.8,dt);
      s.x=clamp(s.x+s.vx*dt,12,309);s.y+=s.vy*dt;
      s.travel+=s.vx*dt;
      s.f=s.vx<0?-1:1;
      if(s.y>=151){s.y=151;s.landed=true;}
    },drawSquirrel);
}
function drawSquirrel(g,t,s){
  const p={sky:"#6e8a84",far:"#5b7d76",light:"#92a696"};
  relief(g,t,p);
  for(let i=0;i<7;i++){
    const x=18+i*47,w=8+i%4*3;
    rect(g,x,16+i%3*12,w,142-i%3*12,i%3?"#617465":"#586958");
    line(g,x+1,19+i%3*12,x+1,149,"#788671");
    if(i%2)line(g,x+2,74,x-23,65,"#738573");
  }
  for(const [x,y,n] of [[17,36,37],[267,53,22],[214,23,29],[25,146,26],[289,151,35]]){
    ellipse(g,x,y,n,12,"#617f66");ellipse(g,x-3,y-3,n-5,8,"#769271");
  }
  rect(g,0,153,W,27,"#697557");specks(g,28,8,155,300,18,"#91a078","#5f694c");
  const {x,y,f}=s;
  if(!s.landed) for(let j=0;j<2;j++){
    const side=j?1:-1,span=4+s.mem[j]*14;
    const dx=f*(7+3*s.mem[j]);
    line(g,x+dx,y+side*2,x+f*3,y+side*span,"#6b5550");
    line(g,x+f*3,y+side*span,x-f*11,y+side*4,"#82716a");
    for(let k=2;k<span;k++){
      const q=1-k/span;
      rect(g,x-10*q,y+side*k,1+Math.floor(20*q),1,"#a18c7c");
    }
    disk(g,x+f*3,y+side*span,2,"#bf9e83");
  }
  profile(g,x,y+4,f,t*7,critter.squirrel,"fox",s.landed?0:.8);
  trim(g,"#486758","#9bac94");
}

function jerboa(){
  let lHold=false,rHold=false;
  return actor({x:119,y:143,vx:0,vy:0,charge:[0,0],f:1,shots:0,air:false,stride:0},
    (s,dt,i)=>{
      const held=[i.secondary>.07,i.press], prev=[lHold,rHold];
      const strength=[i.secondary,i.strength], release=[0,0];
      for(let j=0;j<2;j++){
        if(held[j]&&!s.air)s.charge[j]=clamp(s.charge[j]+dt*(.65+strength[j]*.7),0,1);
        if(!held[j]&&prev[j]){
          release[j]=s.charge[j];s.charge[j]=0;
        }
      }
      lHold=held[0];rHold=held[1];
      if(release[0]+release[1]>.08){
        const force=release[0]+release[1];
        const diff=release[1]-release[0];
        if(!s.air){
          s.vy=-56-force*43;
          s.vx=(i.x*.5+s.f*.5)*29+diff*67;
        }else{
          s.vy-=force*18;
          s.vx+=diff*42;
        }
        s.shots++;s.air=true;
      }
      if(s.air){
        s.vy+=184*dt;s.vx+=i.x*31*dt;
        s.x=clamp(s.x+s.vx*dt,13,306);s.y+=s.vy*dt;
        if(s.y>=143){s.y=143;s.air=false;s.vx=s.vy=0;}
      }else if(!held[0]&&!held[1]){
        s.x=clamp(s.x+i.x*27*dt,13,306);s.stride+=Math.abs(i.x)*dt*7;
        if(i.x)s.f=Math.sign(i.x);
      }
    },drawJerboa);
}
function drawJerboa(g,t,s){
  rect(g,0,0,W,H,"#8f8277");
  ellipse(g,256,47,19,19,"#d4b68a");
  for(let x=0;x<W;x++){
    const far=100+9*Math.sin(x/34)+5*Math.cos(x/78);
    rect(g,x,far,1,H-far,"#9d8a6c");
    const near=119+9*Math.sin(x/46-1);
    rect(g,x,near,1,H-near,"#b5a078");
    rect(g,x,143,1,37,"#c4ab80");
  }
  specks(g,64,7,137,302,34,"#dac093","#b19a73",t);
  for(const x of [26,54,213,289])reed(g,x,144,t,"#927558","#b39865",10+x%5);
  ellipse(g,s.x+1,144,9+Math.max(0,143-s.y)*.04,3,"#a18a69");
  profile(g,s.x,s.y,s.f,s.stride,critter.jerboa,"hare",Math.max(...s.charge)*1.5);
  for(const j of [0,1]){
    const f=j?1:-1,q=s.charge[j];
    line(g,s.x+f*2,s.y-4,s.x+f*(3+q*3),s.y-2,"#8c6b4c");
    line(g,s.x+f*(3+q*3),s.y-2,s.x+f*(5+q*3),s.y,"#d7ad79");
  }
  trim(g,"#806f62","#bfa987");
}

const pass={a:171,b:189,top:82,bottom:107};
function pikaFits(s,x,y){
  const half=7+Math.abs(Math.sin(s.angle))*13;
  return x>=14&&x<=306&&y>=16&&y<=164&&
    (x+8<=pass.a||x-8>=pass.b||(y-half>=pass.top&&y+half<=pass.bottom));
}
function pika(){
  return actor({x:47,y:95,angle:Math.PI/2,f:1,stride:0,wind:0},
    (s,dt,i,t)=>{
      if(i.aim&&Math.hypot(i.aim.x,i.aim.y)>.15){
        const d=Math.atan2(i.aim.y,i.aim.x)-s.angle;
        const next=s.angle+clamp(Math.atan2(Math.sin(d),Math.cos(d)),-dt*7,dt*7);
        const old=s.angle;s.angle=next;
        if(!pikaFits(s,s.x,s.y))s.angle=old;
      }
      const broad=Math.abs(Math.sin(s.angle));
      s.wind=s.x>80&&s.x<242?(22+Math.sin(t*1.6)*6)*(broad*.9+.1):0;
      const n=Math.max(1,Math.hypot(i.x,i.y)),speed=51-broad*13;
      const nx=s.x+(i.x*speed/n-s.wind)*dt,ny=s.y+i.y*speed/n*dt;
      if(pikaFits(s,nx,s.y)){s.stride+=Math.abs(nx-s.x)*.22;s.x=nx;}
      if(pikaFits(s,s.x,ny)){s.stride+=Math.abs(ny-s.y)*.22;s.y=ny;}
      if(i.x)s.f=Math.sign(i.x);
    },drawPika);
}
function alpineStone(g,x,y,w,h){
  ellipse(g,x+1,y+3,w*.55,h*.29,"#8a8b76");
  rect(g,x-w*.5+2,y-h*.5,w-4,h,"#7f8679");
  rect(g,x-w*.5,y-h*.5+2,w,h-4,"#7f8679");
  rect(g,x-w*.5+2,y-h*.5,w-5,3,"#a4a89a");
  for(let i=0;i<5;i++){
    const vx=x-w*.38+i*w*.14,vy=y-3+(i*4)%7;
    rect(g,vx,vy,4,1,i%3?"#8e9386":"#abae9f");
  }
}
function drawPika(g,t,s){
  rect(g,0,0,W,H,"#929b86");ellipse(g,68,96,60,61,"#a5a58b");
  ellipse(g,254,96,56,63,"#a5ac91");
  specks(g,90,8,7,301,165,"#b6b99b","#88957c");
  for(const [x,y,w,h] of [[43,38,27,22],[52,129,24,16],[246,74,20,16],[280,139,27,29],[264,34,19,21]])
    alpineStone(g,x,y,w,h);
  for(const [min,max] of [[6,pass.top],[pass.bottom,174]]){
    rect(g,pass.a,min,pass.b-pass.a,max-min,"#707d72");
    for(let y=min+6;y<max;y+=10){
      rect(g,pass.a+2,y,13,2,"#a5aa97");rect(g,pass.a+4,y+2,10,2,"#818d80");
    }
  }
  rect(g,pass.a,pass.top-1,pass.b-pass.a,1,"#b8bca7");rect(g,pass.a,pass.bottom,pass.b-pass.a,1,"#b8bca7");
  for(let i=0;i<23;i++){
    const x=83+mod(i*43-t*(24+i%5*7),157),y=13+i*37%155;
    rect(g,x,y,3+i%8,1,i%4?"#a5ae96":"#c3c4a8");
  }
  for(const [x,y] of [[21,79],[92,138],[235,45],[283,162]])reed(g,x,y,t,"#687e60","#9f9e6d",17);
  profile(g,s.x,s.y+5,s.f,s.stride,critter.pika,"pika");
  const c=Math.cos(s.angle),si=Math.sin(s.angle),P=(u,v)=>[s.x+c*u-si*v,s.y+si*u+c*v];
  for(let i=-3;i<=3;i++)
    line(g,...P(-12+i%3,i),...P(12+i%3,i+Math.sin(t*3+i)),i%2?"#af9f5d":"#d6c486");
  line(g,...P(-1,-4),...P(2,4),"#806a4a");
  line(g,...P(-3,-4),...P(0,4),"#947752");
  trim(g,"#6e7c6c","#b2b9a2");
}

function meerkat(){
  return actor({x:62,y:106,f:1,stride:0,upright:0,near:0,far:0,
    skittish:[{x:91,y:116},{x:120,y:99},{x:195,y:123},{x:263,y:78}],
    watchers:[{x:189,y:41},{x:251,y:33},{x:286,y:64}]},
    (s,dt,i)=>{
      s.upright=ease(s.upright,i.press?1:0,7,dt);
      const n=Math.max(1,Math.hypot(i.x,i.y)),rate=56-s.upright*38;
      s.x=clamp(s.x+i.x/n*rate*dt,12,307);s.y=clamp(s.y+i.y/n*rate*dt,72,158);
      s.stride+=Math.hypot(i.x,i.y)*dt*rate*.2;
      if(i.x)s.f=Math.sign(i.x);
      s.near=s.upright<.35?s.skittish.filter(v=>d2(v,s)<58).length:0;
      s.far=s.upright>.64?s.watchers.filter(v=>d2(v,s)<226).length:0;
    },drawMeerkat);
}
function drawMeerkat(g,t,s){
  rect(g,0,0,W,H,"#ac9c73");
  rect(g,0,0,W,68,"#999c7b");
  for(let x=0;x<W;x++){
    const horizon=54+Math.sin(x/35)*8+Math.cos(x/23)*4;
    rect(g,x,horizon,1,77-horizon,"#a8a17b");
  }
  specks(g,70,7,75,305,96,"#bfaf7f","#9f916a");
  for(const [x,y] of [[22,94],[47,143],[121,114],[185,134],[243,92],[281,151],[303,102]])
    reed(g,x,y,t,"#827d53","#aaa769",18);
  if(s.upright>.64) for(const [j,v] of s.watchers.entries())if(d2(s,v)<226){
    const x=v.x+Math.sin(t*.6+j)*13,y=v.y+Math.cos(t*1.4+j)*2;
    linkBird(g,x,y,t+j);
  }
  if(s.upright<.35)for(const [j,v] of s.skittish.entries())if(d2(s,v)<58){
    const x=v.x+Math.sin(t*2+j)*3,y=v.y+Math.sin(t*4+j)*.5;
    ellipse(g,x,y+1,4,2,"#8c7d52");rect(g,x-2,y-2,4,2,j%2?"#786c46":"#73674a");
    line(g,x+1,y-2,x+4,y-4,"#846f4e");
  }
  const up=s.upright,y=s.y;
  if(up<.38)profile(g,s.x,y,s.f,s.stride,critter.meerkat,"fox");
  else {
    ellipse(g,s.x,y+1,9-up*3,3,"#8c805b");
    line(g,s.x-2,y-5,s.x-9,y+1,"#715e45");
    ellipse(g,s.x,y-3-up*6,7-up*2,8+up*2,"#756349");
    ellipse(g,s.x-1,y-3-up*6,5-up,7+up*2,"#b49d70");
    disk(g,s.x+1,y-8-up*14,4,"#7c684b");disk(g,s.x,y-9-up*14,3,"#b8a47f");
    rect(g,s.x+s.f*3,y-9-up*14,2,1,"#4d4438");
  }
  trim(g,"#7a7759","#b8b48a");
}
function linkBird(g,x,y,t){
  const flap=Math.sin(t*6)*2;
  line(g,x-6,y+flap,x,y+2,"#666b58");
  line(g,x,y+2,x+6,y-flap,"#666b58");
  rect(g,x,y+2,2,1,"#858971");
}

const stems=[{x:112,y:81,h:13},{x:145,y:109,h:17},{x:183,y:75,h:22},{x:214,y:100,h:14}];
const fresh=(x,y)=>x<73||x>248||(x>213&&y<50);
function riceRat(){
  return actor({x:59,y:89,vx:0,vy:0,depth:0,f:1,stride:0,stem:-1,current:0,calm:true},
    (s,dt,i,t)=>{
      s.depth=ease(s.depth,i.strength,4.7,dt);
      s.calm=fresh(s.x,s.y);
      s.stem=s.depth>.48?stems.findIndex(v=>d2(v,s)<13):-1;
      const n=Math.max(1,Math.hypot(i.x,i.y)), swim=52-14*s.depth;
      s.current=s.calm?0:(25+Math.sin(t*1.3)*8)*(1-s.depth*.71);
      // A stem supplies a place to hold when there is no directional stroke.
      const holding=s.stem>=0&&Math.hypot(i.x,i.y)<.22;
      s.vx=ease(s.vx,i.x/n*swim+(holding?0:s.current),8,dt);
      s.vy=ease(s.vy,i.y/n*swim,8,dt);
      s.x=clamp(s.x+s.vx*dt,14,306);s.y=clamp(s.y+s.vy*dt,15,164);
      if(Math.abs(s.vx)>3)s.f=Math.sign(s.vx);
      s.stride+=Math.hypot(s.vx,s.vy)*dt*.22;
    },drawRiceRat);
}
function drawRiceRat(g,t,s){
  rect(g,0,0,W,H,"#557b71");
  ellipse(g,48,90,71,82,"#759c83");
  ellipse(g,289,89,61,73,"#7e9f83");ellipse(g,271,31,42,18,"#80a08a");
  for(let i=0;i<71;i++){
    const y=8+i*41%160,x=9+mod(i*61+t*(fresh(i*61%304,y)?4:19),302),calm=fresh(x,y);
    rect(g,x,y,(calm?2:5)+i%8,1,i%5===0?"#9fb5a0":"#81a391");
    if(i%13===0)rect(g,x+3,y+1,3,1,"#9eb39a");
  }
  for(const [x,y] of [[28,101],[46,46],[86,143],[239,142],[268,49],[285,126]])
    reed(g,x,y,t,"#557d5f","#829869",27-x%8);
  ellipse(g,s.x,s.y+5,10,4,"#496d61");
  if(s.depth>.38){
    profile(g,s.x,s.y+5,s.f,s.stride,{...critter.rat,skin:"#6e8171",light:"#849382",edge:"#4b655d",shadow:"#52766b"},"mouse");
    for(let i=0;i<5;i++){
      const drift=mod(t*12+i*4,15);
      rect(g,s.x+s.f*i+Math.sin(drift)*2,s.y-drift,1+i%2,1,"#a7c3ad");
    }
  }
  for(const stem of stems){
    const sway=Math.sin(t*1.8+stem.x*.14)*4;
    line(g,stem.x,stem.y+4,stem.x+sway,stem.y-stem.h,"#547f64");
    line(g,stem.x,stem.y+3,stem.x+sway-1,stem.y-stem.h,"#81a271");
    line(g,stem.x,stem.y-stem.h*.55,stem.x-5+sway,stem.y-stem.h*.7,"#a4b67f");
  }
  if(s.depth<=.38){
    profile(g,s.x,s.y+3,s.f,s.stride,critter.rat);
    for(let i=1;i<=3;i++){
      const r=4+i*4+Math.sin(t*4-i);
      line(g,s.x-r,s.y+4,s.x-r*.66,s.y+6,"#a4ba9e");
      line(g,s.x+r*.66,s.y+6,s.x+r,s.y+4,"#99b69e");
    }
  }
  if(s.stem>=0)rect(g,stems[s.stem].x-1,stems[s.stem].y,2,2,"#d4cda2");
  trim(g,"#466c5f","#a3b29a");
}

function skunk(){
  return actor({x:63,y:91,f:1,angle:0,stride:0,charge:0,puffs:[],
    neighbors:[{x:151,y:88,homeX:151,homeY:88},{x:169,y:115,homeX:169,homeY:115},{x:213,y:69,homeX:213,homeY:69}],
    shy:0,wind:0},
    (s,dt,i,t)=>{
      const aim=i.aim&&Math.hypot(i.aim.x,i.aim.y)>.15?i.aim:i;
      if(Math.hypot(aim.x,aim.y)>.12)s.angle=Math.atan2(aim.y,aim.x);
      const n=Math.max(1,Math.hypot(i.x,i.y)),speed=43;
      s.x=clamp(s.x+i.x/n*speed*dt,13,306);s.y=clamp(s.y+i.y/n*speed*dt,14,164);
      if(Math.abs(Math.cos(s.angle))>.14)s.f=Math.sign(Math.cos(s.angle));
      s.stride+=Math.hypot(i.x,i.y)*dt*speed*.21;
      if(i.press)s.charge=Math.max(s.charge,i.strength);
      if(i.released){
        const vx=Math.cos(s.angle),vy=Math.sin(s.angle);
        if(s.charge>.04)s.puffs.push({x:s.x+vx*9,y:s.y+vy*9,vx:vx*(12+s.charge*44),
          vy:vy*(12+s.charge*44),power:s.charge,age:0,r:3+s.charge*3.5});
        s.charge=0;
      }
      s.wind=19+Math.sin(t*.8)*7;
      for(const puff of s.puffs){
        puff.x+=(puff.vx+s.wind)*dt;puff.y+=puff.vy*dt;
        puff.vx*=Math.exp(-dt*1.1);puff.vy*=Math.exp(-dt*1.1);
        puff.age+=dt;puff.r+=dt*(2.5+puff.power*5.7);
      }
      s.puffs=s.puffs.filter(p=>p.age<1.6+p.power*1.75&&p.x>-26&&p.x<346);
      s.shy=0;
      for(const v of s.neighbors){
        const puff=s.puffs.find(p=>d2(v,p)<p.r+7);
        if(puff){
          s.shy++;
          const dx=v.x-puff.x,dy=v.y-puff.y,L=Math.hypot(dx,dy)||1;
          v.x=clamp(v.x+((Math.abs(dx)<2&&Math.abs(dy)<2)?0.65:dx/L)*dt*49,12,307);
          v.y=clamp(v.y+((Math.abs(dx)<2&&Math.abs(dy)<2)?0.75:dy/L)*dt*49,15,164);
        }else{
          v.x=ease(v.x,v.homeX,.64,dt);v.y=ease(v.y,v.homeY,.64,dt);
        }
      }
    },drawSkunk);
}
function drawSkunk(g,t,s){
  rect(g,0,0,W,H,"#888a62");ellipse(g,164,92,139,72,"#999c6e");ellipse(g,164,94,105,51,"#a4a378");
  for(const [x,y,w] of [[17,36,26],[28,140,31],[282,29,34],[288,148,36],[183,142,24]]){
    ellipse(g,x,y,w,12,"#777e56");ellipse(g,x-1,y-3,w-4,9,"#8a9364");
    line(g,x-w*.45,y+3,x+w*.4,y-4,"#9d9f71");
  }
  specks(g,89,8,7,303,165,"#bab58a","#90936a");
  for(let i=0;i<22;i++){
    const x=9+mod(i*43+t*(8+i%6*2),299),y=8+i*41%161;
    if(Math.sin(t+i)>.2)rect(g,x,y,2+i%4,1,"#b4b685");
  }
  for(const [x,y] of [[23,68],[52,112],[146,36],[238,130],[300,86]])reed(g,x,y,t,"#707d56","#a2a170",17);
  for(const v of s.neighbors){
    const shift=Math.sin(v.y*.2+t*.9)*1.6;
    ellipse(g,v.x,v.y+3,7,3,"#858564");
    disk(g,v.x,v.y,4,"#756552");disk(g,v.x-1,v.y-1,3,"#b19576");
    rect(g,v.x+2,v.y-2,2,1,"#5b5249");line(g,v.x-2,v.y,v.x-7,v.y-2+shift,"#8b7158");
  }
  const ca=Math.cos(s.angle),sa=Math.sin(s.angle),x=s.x,y=s.y;
  profile(g,x,y+5,s.f,s.stride,critter.skunk,"fox");
  line(g,x-s.f*5,y-3,x-s.f*(15+s.charge*5),y-13-s.charge*4,"#474a39");
  ellipse(g,x-s.f*(14+s.charge*5),y-13-s.charge*4,5+s.charge,5,"#4f4e3e");
  line(g,x-s.f*15,y-14-s.charge*4,x+s.f*3,y-3,"#d1c9a9");
  line(g,x,y-4,x+s.f*7,y-3,"#d8d1b3");
  if(s.charge>.04) softGlint(g,x+ca*14,y+sa*14,1+Math.round(s.charge*2),"#cec39a");
  for(const p of s.puffs){
    for(let i=0;i<7;i++){
      const a=i/7*TAU+p.age*.5, rad=p.r*(i?0.57:0), px=p.x+Math.cos(a)*rad,py=p.y+Math.sin(a)*rad*.67;
      const r=Math.max(1,p.r*(i%3*.065+.235)-p.age*.5);
      ellipse(g,px,py,r+1,r*.78,i%4?"#b2ae77":"#c2bb80");
      rect(g,px-r*.4,py-r*.3,Math.max(1,r*.88),1,"#c9bf89");
    }
  }
  trim(g,"#717454","#a8a679");
}

const moveText = "WASD / stick sinistro / pad touch";
const rightText = "R2 / E / touch";
const leftText = "L2 / Q / touch";
export const entries = [
  entry(100,["Criceto","Trasporta il cibo nelle tasche guanciali.",
    "Deposita i semi dove vuoi: alleggerire una guancia può bastare per attraversare il varco se ti allinei.",
    `${moveText}: cammina. ${leftText}: svuota la guancia sinistra; ${rightText}: svuota la destra. R1 / C / Raccogli: prendi un seme da un mucchietto.`],
    hamster,drawHamster,(s,t)=>({...s,x:84+Math.sin(t)*16,seeds:[{x:78,y:108},{x:74,y:111}],pouch:[4,0],stride:t*3}),
    {shade:"#ae936a",movePad:true,pressure:"GUANCIA DX",secondary:"GUANCIA SX",fix:"RACCOGLI"}),
  entry(101,["Talpa","Usa le zampe anteriori per aprire gallerie.",
    "Lavora con entrambe le pale per scavare dritto. Azionane una più dell’altra per incidere un’ansa nel terreno.",
    `${leftText}: pala sinistra. ${rightText}: pala destra. ${moveText}: accompagna la direzione.`],
    mole,drawMole,(s,t)=>{
      for(let x=45;x<150;x+=6){const j=dugIndex(x,89+Math.sin(x/17)*10);s.map[j]=s.map[j+digCols]=1;}
      return {...s,x:133+Math.sin(t)*8,y:93,swipes:[.8,.85]};
    },{shade:"#886b4d",movePad:true,pressure:"PALA DX",secondary:"PALA SX"}),
  entry(102,["Riccio","Si chiude a palla quando si difende.",
    "Appallottolati per lasciarti portare dalla pendenza. Riapriti prima di una contropendenza per frenare e scegliere la direzione.",
    `${moveText}: cammina. Tieni ${rightText} per appallottolarti, rilascia per riaprire.`],
    hedgehog,drawHedgehog,(s,t)=>{const x=120+Math.sin(t*.87)*51;return {...s,x,y:hill(x),curl:.9,spin:t*6};},
    {shade:"#7d8860",horizontal:true,movePad:true,action:"APPALLOTTOLATI",view:"Vista laterale"}),
  entry(103,["Ghiro","Si muove su rami sottili fra le chiome.",
    "Piega un rametto spostando il peso mentre lo afferri. Lascialo scattare e usa il ritorno elastico per salire al successivo.",
    `${moveText}: spostati lungo il ramo. Tieni ${rightText} e spostati verso la punta; rilascia per saltare nella direzione del peso.`],
    dormouse,drawDormouse,(s,t)=>({...s,twig:1,x:169+Math.sin(t)*23,y:twigY(1,169+Math.sin(t)*23,12),bend:[0,12,0],grip:true,stride:t*3}),
    {shade:"#797c60",horizontal:true,movePad:true,action:"PRESA",view:"Vista laterale"}),
  entry(104,["Scoiattolo volante","La membrana tra le zampe sostiene la planata.",
    "Apri metà membrana per inclinare la traiettoria o entrambe per scendere più lentamente fra i tronchi.",
    `${leftText}: membrana sinistra. ${rightText}: destra. ${moveText}: accompagna la direzione. R1 / C / Riparti: torna al ramo.`],
    squirrel,drawSquirrel,(s,t)=>({...s,x:133+Math.sin(t)*40,y:91+Math.cos(t*1.2)*15,mem:[.4+Math.sin(t)*.33,.79]}),
    {shade:"#648177",horizontal:true,movePad:true,pressure:"ALA DX",secondary:"ALA SX",fix:"RIPARTI",view:"Vista laterale"}),
  entry(105,["Gerboa","Ha zampe posteriori lunghe adatte al balzo.",
    "Carica le due zampe separatamente: rilasciate insieme spingono dritte, una prima dell’altra cambia la traiettoria.",
    `Tieni ${leftText} o ${rightText} per caricare la zampa corrispondente; rilascia per il balzo. ${moveText}: piccoli passi e correzione in aria.`],
    jerboa,drawJerboa,(s,t)=>({...s,x:129+Math.sin(t*.65)*37,y:143-Math.abs(Math.sin(t*1.65))*46,charge:[.1,.7]}),
    {shade:"#b29979",horizontal:true,movePad:true,pressure:"ZAMPA DX",secondary:"ZAMPA SX",view:"Vista laterale"}),
  entry(106,["Ochotona","Trasporta fieno per accumularlo al riparo.",
    "Porta il fascio attraverso il valico: di taglio prende meno vento e passa tra le rocce.",
    `${moveText}: cammina. Stick destro / frecce / Orienta: ruota il fascio; in orizzontale passa nella fessura ed è meno esposto al vento.`],
    pika,drawPika,(s,t)=>({...s,x:124+Math.sin(t)*27,angle:Math.sin(t*1.05)*1.1,stride:t*4}),
    {shade:"#8a9b87",movePad:true,aim:"ORIENTA"}),
  entry(107,["Suricato","Si alza in vedetta per scrutare oltre il terreno.",
    "Alzati per vedere lontano; rimani basso per distinguere le piccole presenze che si nascondono vicino al suolo.",
    `${moveText}: muoviti. Tieni ${rightText} per alzarti; rilascia per abbassarti.`],
    meerkat,drawMeerkat,(s,t)=>({...s,x:105,y:112,upright:.5+Math.sin(t)*.5}),
    {shade:"#a79b73",movePad:true,action:"VEDI LONTANO"}),
  entry(108,["Ratto delle risaie","Attraversa canali e rive nella vegetazione di zone umide.",
    "In superficie senti la corrente. Immergiti e fermati presso uno stelo per aggrapparti; riemergi nelle anse dove l’acqua rallenta.",
    `${moveText}: nuota. ${rightText}: dosa la profondità. Smetti di nuotare vicino a uno stelo per fare presa mentre sei immerso.`],
    riceRat,drawRiceRat,(s,t)=>({...s,x:166+Math.sin(t)*32,y:90+Math.cos(t)*8,depth:.57+Math.sin(t*1.5)*.4,stride:t*4}),
    {shade:"#6d8d78",movePad:true,pressure:"IMMERGI"}),
  entry(109,["Puzzola","Ha una difesa odorosa; qui il getto è una nuvoletta da cartone animato.",
    "Dosa uno sbuffo e osserva il vento: le piccole presenze si scostano solo quando la nuvola le raggiunge.",
    `${moveText}: cammina e orienta. Stick destro / frecce / Mira: orienta senza muoverti. Tieni ${rightText} e rilascia per uno sbuffo nella direzione scelta.`],
    skunk,drawSkunk,(s,t)=>({...s,x:105,y:95,charge:.27,puffs:[
      {x:142+Math.sin(t)*12,y:94,age:.74,r:14},{x:174+Math.sin(t)*8,y:87,age:1.75,r:20},
    ]}),{shade:"#959a70",movePad:true,aim:"MIRA",pressure:"SBUFFA"}),
];
