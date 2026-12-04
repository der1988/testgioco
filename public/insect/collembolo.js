import { disk, line, rect } from "./art.js";
import { drawCollemboloRides, nearestRide, rideContact, ridesAt } from "./collembolo-creatures.js";

const W = 320, H = 180;
const gravity = 238;
const worldMin = -465, worldMax = 787;
const terrain = [
  [8, 156], [45, 154], [74, 158], [105, 158], [116, 153],
  [126, 132], [137, 108], [153, 100], [180, 103],
  [192, 119], [207, 151], [230, 156], [262, 155], [312, 158],
];

// The contact ridge is shared by collision, footsteps and the soil cutaway.
const west = [
  [worldMin,156],[-431,153],[-416,134],[-401,149],[-371,153],[-353,154],[-342,147],[-326,151],
  [-306,158],[-285,164],[-256,162],[-240,154],[-229,119],[-212,101],[-191,102],[-177,126],
  [-152,148],[-130,150],[-109,145],[-96,153],[-73,159],[-48,158],[-32,151],[-12,153],terrain[0],
];
const east = [
  terrain.at(-1),[345,159],[366,147],[382,154],[402,161],[428,160],[451,151],[479,153],
  [493,135],[504,112],[520,94],[540,91],[564,110],[580,143],[604,155],[622,162],
  [649,162],[676,155],[701,147],[714,129],[732,129],[749,151],[worldMax,158],
];
// Separate, solid silhouettes allow two paths: underneath the bark or up
// onto the branch. Their lower faces use the same contact/jump rules as rock.
const overhangs = [
  {points:[[-396,88],[-369,76],[-329,78],[-301,96],[-314,119],[-361,120],[-389,109]], ink:"#64544f", edge:"#988474", groove:"#746059"},
  {points:[[353,91],[377,78],[420,74],[453,89],[467,102],[453,113],[410,110],[391,118],[362,110]], ink:"#695243", edge:"#a28b67", groove:"#7c654b"},
  {points:[[615,114],[644,94],[675,102],[689,117],[673,132],[632,132]], ink:"#707267", edge:"#a2a691", groove:"#818474"},
];

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const mod=(a,b)=>((a%b)+b)%b;
function facet([ax,ay],[bx,by]){
  const length=Math.hypot(bx-ax,by-ay),tx=(bx-ax)/length,ty=(by-ay)/length;
  return {ax,ay,bx,by,tx,ty,nx:ty,ny:-tx,length,next:null,prev:null};
}
const faces=[];
function register(points, ring=false) {
  const offset=faces.length;
  const list=points.slice(1).map((b,i)=>facet(points[i],b));
  if(ring)list.push(facet(points.at(-1),points[0]));
  for(let i=0;i<list.length;i++){
    list[i].prev=i>0?offset+i-1:ring?offset+list.length-1:null;
    list[i].next=i<list.length-1?offset+i+1:ring?offset:null;
  }
  faces.push(...list);
  return list;
}
const centralFaces=register(terrain), easternFaces=register(east), westernOffset=faces.length;
const westernFaces=register(west);
centralFaces[0].prev=westernOffset+westernFaces.length-1;
westernFaces.at(-1).next=0;
centralFaces.at(-1).next=centralFaces.length;
easternFaces[0].prev=centralFaces.length-1;
const floorFaces=[...westernFaces,...centralFaces,...easternFaces];
for(const o of overhangs)register(o.points,true);

function sit(state, index, walk) {
  const face = faces[index];
  state.contact = index;
  state.stepAlong = walk;
  state.x = face.ax + face.tx * walk;
  state.y = face.ay + face.ty * walk;
  state.vx = state.vy = 0;
  state.angle = Math.atan2(face.ty, face.tx);
}

function crawl(state, dt, x) {
  const hand = Math.sign(faces[state.contact].tx) || 1;
  const travel = x * hand * 42 * dt * (1 - 0.53 * state.charge);
  state.stride += Math.abs(travel) * 0.36;
  let index = state.contact;
  let along = state.stepAlong + travel;
  while (along < 0 && faces[index].prev !== null && faces[faces[index].prev].tx * hand > 0) {
    index=faces[index].prev;
    along+=faces[index].length;
  }
  while (along > faces[index].length && faces[index].next !== null && faces[faces[index].next].tx * hand > 0) {
    along-=faces[index].length;
    index=faces[index].next;
  }
  sit(state, index, clamp(along, 0, faces[index].length));
}

function hop(state, power, x) {
  const f = faces[state.contact];
  const bias = x * 0.33 * (Math.sign(f.tx) || 1);
  const speed = 61 + power * 177;
  state.vx = (f.nx + f.tx * bias) * speed;
  state.vy = (f.ny + f.ty * bias) * speed;
  state.angle = Math.atan2(f.ty, f.tx);
  state.x += f.nx * 0.06;
  state.y += f.ny * 0.06;
  state.contact = null;
  state.spring = 0.19;
  state.launches.push({ x: state.x, y: state.y, tx: f.tx, ty: f.ty, age: 0, power });
  if (state.launches.length > 4) state.launches.shift();
}

function findFace(x, y, nx, ny) {
  let nearest = null;
  for (const [i, f] of faces.entries()) {
    const start = (x - f.ax) * f.nx + (y - f.ay) * f.ny;
    const end = (nx - f.ax) * f.nx + (ny - f.ay) * f.ny;
    if (start < -0.003 || end > 0 || end >= start - 1e-8) continue;
    const at = clamp(start / (start - end), 0, 1);
    const along = (x + (nx - x) * at - f.ax) * f.tx + (y + (ny - y) * at - f.ay) * f.ty;
    if (along < -0.005 || along > f.length + 0.005) continue;
    if (!nearest || at < nearest.at) nearest = { at, i, along: clamp(along, 0, f.length) };
  }
  return nearest;
}

function fly(state, dt, x) {
  state.vx += (x * 46 - state.vx * 0.48) * dt;
  state.vy += gravity * dt;
  let nx = state.x + state.vx * dt, ny = state.y + state.vy * dt;
  if (nx < worldMin || nx > worldMax) {
    nx = clamp(nx, worldMin, worldMax);
    state.vx *= -0.21;
  }
  const impact = findFace(state.x, state.y, nx, ny);
  if (impact) {
    sit(state, impact.i, impact.along);
    return;
  }
  state.x = nx;
  state.y = ny;
  const swing = clamp(state.vy / 100, -1, 1) * 0.74 * state.facing;
  state.angle += (swing - state.angle) * (1 - Math.exp(-5 * dt));
}

function sitOnRide(state,p){
  state.ride=p;
  state.contact=null;
  state.x=p.x;state.y=p.y;state.angle=p.angle;
  state.vx=state.vy=0;
}

function leaveRide(state, p, kick=0, x=0){
  const hand=Math.sign(p.tx)||1;
  const speed=kick?61+kick*177:0;
  state.x=p.x+p.nx*.8;
  state.y=p.y+p.ny*.8;
  state.vx=p.vx*.84+(p.nx+p.tx*x*.33*hand)*speed;
  state.vy=p.vy*.84+(p.ny+p.ty*x*.33*hand)*speed;
  state.ride=null;state.contact=null;state.climbDir=0;
  if(kick){
    state.spring=.19;
    state.launches.push({x:state.x,y:state.y,tx:p.tx,ty:p.ty,age:0,power:kick});
    if(state.launches.length>4)state.launches.shift();
  }
}

export function createCollembolo(skySeed=(Math.random()*0x100000000)>>>0) {
  const state = {
    x: 0, y: 0, vx: 0, vy: 0, angle: 0, contact: 0, stepAlong: 0,
    facing: 1, charge: 0, hold: 0, held: false, spring: 0,
    launches: [], stride: 0, camera: 0, cameraY:0, time: 0, climbDir:0,
    ride: null, hint: null, rides: ridesAt(0,groundY,140,skySeed), gripHeld: false, gripBlocked: false,
  };
  sit(state, 1, 15);
  return {
    state,
    step(dt, { x = 0, y = 0, pressure = 0, action = false, fix = false } = {}) {
      dt = clamp(dt, 0, 0.06);
      state.time+=dt;
      state.rides=ridesAt(state.time,groundY,state.y,skySeed);
      const tap=fix&&!state.gripHeld;
      state.gripHeld=fix;
      if(!fix)state.gripBlocked=false;
      x = clamp(x, -1, 1);
      if (Math.abs(x) > 0.13) state.facing = Math.sign(x) * (Math.sign(state.ride?.tx ?? faces[state.contact]?.tx ?? 1) || 1);
      else x = 0;
      const held = action || pressure > 0.06;
      if (held) {
        state.hold += dt;
        state.charge = Math.max(state.charge,
          pressure > 0.06 ? clamp(pressure, 0, 1) : clamp(0.13 + state.hold * 1.55, 0.13, 1));
      }
      const lift=state.held&&!held;
      if(state.ride){
        const p=rideContact(state.rides,state.ride);
        if(p&&(tap||lift)){
          leaveRide(state,p,lift?state.charge:0,x);
          state.gripBlocked=fix;
        }
      } else if(lift&&state.contact!==null)hop(state,state.charge,x);
      if(lift)state.charge=state.hold=0;
      state.held = held;
      state.spring = Math.max(0, state.spring - dt);
      for (const jump of state.launches) jump.age += dt;
      state.launches = state.launches.filter((jump) => jump.age < 0.62);
      const n = Math.max(1, Math.ceil(dt * 120));
      for (let i = 0; i < n; i++) {
        const h=dt/n;
        if(state.ride){
          const mounted=state.ride;
          const climbing=mounted.kind!=="walk"&&!mounted.top&&y<-.18;
          if(climbing && !state.climbDir)state.climbDir=mounted.x<mounted.cx?1:-1;
          if(!climbing)state.climbDir=0;
          const speed=(1-.53*state.charge)*h;
          const climb=climbing?clamp(-y,0,1)*73*speed*state.climbDir:0;
          const travel=x*speed*(mounted.kind==="walk"?45:35);
          const p=rideContact(state.rides,mounted,travel,climb);
          if(p){sitOnRide(state,p);state.stride+=(Math.abs(travel)+Math.abs(climb))*.36;}
        } else {
          if (state.contact !== null) crawl(state,h,x);
          else fly(state,h,x);
          if(fix&&!state.gripBlocked){
            const hint=nearestRide(state.rides,state.x,state.y);
            // A flyer can be boarded only in the air; the walker can be
            // reached directly from the dirt when one of its feet passes by.
            if(hint&&(hint.kind==="walk"||state.contact===null)){state.climbDir=0;sitOnRide(state,hint);}
          }
        }
      }
      state.hint=state.ride?null:nearestRide(state.rides,state.x,state.y);
      const sx=state.x-state.camera;
      const desired=sx<55?state.x-55:sx>207?state.x-207:state.camera;
      state.camera+=(clamp(desired,worldMin,worldMax-W)-state.camera)*(1-Math.exp(-9*dt));
      state.cameraY+=(Math.min(0,state.y-100)-state.cameraY)*(1-Math.exp(-10*dt));
    },
    draw(ctx, t) {
      drawClod(ctx, state, t);
    },
  };
}

function groundY(x) {
  const face = floorFaces.find((face) => x <= face.bx) ?? floorFaces.at(-1);
  const t = clamp((x - face.ax) / (face.bx - face.ax), 0, 1);
  return face.ay + (face.by - face.ay) * t;
}

function oval(ctx, x, y, rx, ry, ink) {
  for (let dy = -ry; dy <= ry; dy++) {
    const span = Math.floor(rx * Math.sqrt(1 - (dy / ry) ** 2));
    rect(ctx, x - span, y + dy, 2 * span + 1, 1, ink);
  }
}

function dew(ctx, x, y, r, t) {
  const shadow = "#78996f", translucent = "#9db99a", highlight = "#dcdcb0";
  oval(ctx, x, y + 1, r + 1, Math.max(2, Math.floor(r * 0.64)), shadow);
  disk(ctx, x, y, r, translucent);
  oval(ctx, x + 1, y + 1, Math.max(2, r - 2), Math.max(1, r - 3), "#a5c3a3");
  const shine = Math.floor(t * 0.8 + x) % 4;
  line(ctx, x - r * 0.51, y - r * 0.52, x - r * 0.1, y - r * 0.72, highlight);
  rect(ctx, x + shine - 2, y + r * 0.34, Math.max(1, r - 4), 1, "#bacda6");
}

function blade(ctx, x, y, height, tilt, ink, light) {
  const kx = x + tilt * 0.4, ky = y - height * 0.52;
  line(ctx, x, y, kx, ky, ink);
  line(ctx, kx, ky, x + tilt, y - height, ink);
  if (height > 18) line(ctx, x + 1, y - 2, kx + 1, ky, light);
}

function drawSpringtail(ctx, state, t) {
  const { x, y, angle, facing, charge, stride, spring } = state;
  const cos = Math.cos(angle), sin = Math.sin(angle), lift = Math.round(charge * 2);
  const point = (u, v) => [x + cos * u * facing - sin * v, y + sin * u * facing + cos * v];
  const stroke = (u, v, a, b, ink) => line(ctx, ...point(u, v), ...point(a, b), ink);
  const ink = "#433d38", skin = "#99745f", sheen = "#c5a27e";
  for (const a of [-2, 0, 2]) {
    const shift = Math.sin(stride + a * 1.57) * 1.25;
    stroke(a, -2 + lift, a - 1 + shift, -0.7, "#615244");
  }
  stroke(-4, -2 + lift, 2, -2 + lift, ink);
  stroke(-3, -3 + lift, 1, -3 + lift, skin);
  stroke(-3, -4 + lift, 0, -4 + lift, sheen);
  rect(ctx, ...point(2, -3 + lift), 1, 1, skin);
  rect(ctx, ...point(3, -3 + lift), 1, 1, "#584341");
  const swish = Math.round(Math.sin(t * 5 + x * 0.12) * 0.9);
  stroke(3, -3 + lift, 5, -4 + swish + lift, "#645744");
  if (spring > 0 || charge > 0.2) {
    const kick = spring > 0 ? 2 : 1;
    stroke(-3, -1.5, -4 - kick, -0.4, charge > 0.58 ? "#dcc898" : "#b3946f");
    rect(ctx, ...point(-4 - kick, -1.4), 1, 1, "#cab98c");
  }
}

const zones=[
  {x:-460,sky:[142,145,116],mist:"#a9a282",grass:"#827b61",tip:"#a09a74"},
  {x:-215,sky:[169,170,127],mist:"#c0ba8d",grass:"#849369",tip:"#a5aa79"},
  {x:90,sky:[184,193,148],mist:"#bcc69a",grass:"#91a176",tip:"#a4b082"},
  {x:400,sky:[166,187,154],mist:"#bfd1ac",grass:"#799779",tip:"#96b291"},
  {x:675,sky:[149,166,154],mist:"#bac1ab",grass:"#668779",tip:"#8eab95"},
];
function atmosphere(x) {
  const high=zones.findIndex(z=>z.x>x);
  if(high<=0)return high===0?zones[0].sky:zones.at(-1).sky;
  const a=zones[high-1],b=zones[high],t=(x-a.x)/(b.x-a.x);
  return a.sky.map((c,i)=>Math.round(c+(b.sky[i]-c)*t));
}
function hex(rgb,offset=0) {
  return "#"+rgb.map(v=>clamp(v+offset,0,255).toString(16).padStart(2,"0")).join("");
}
function polygon(ctx, points, cam, ink) {
  const min=Math.max(0,Math.floor(Math.min(...points.map(p=>p[1]))));
  const max=Math.min(H-1,Math.ceil(Math.max(...points.map(p=>p[1]))));
  for(let y=min;y<=max;y++){
    const xs=[];
    for(let i=0;i<points.length;i++){
      const [x0,y0]=points[i], [x1,y1]=points[(i+1)%points.length];
      if((y0<=y&&y<y1)||(y1<=y&&y<y0))xs.push(x0+(x1-x0)*(y-y0)/(y1-y0)-cam);
    }
    xs.sort((a,b)=>a-b);
    for(let i=1;i<xs.length;i+=2)rect(ctx,xs[i-1],y,Math.max(1,xs[i]-xs[i-1]),1,ink);
  }
}
const anchors=[
  {x:-386,y:97,foot:-443,palette:["#777165","#8a8170","#9a8d75"]},
  {x:448,y:98,foot:481,palette:["#787260","#8f826b","#a39779"]},
  {x:669,y:119,foot:703,palette:["#777d70","#8a9385","#a0a297"]},
];
// Branches are rooted on a depth layer behind the traversable contact cross
// section. Their sockets read as tunnels, without blocking the lower route.
function drawAnchors(ctx,cam) {
  for(const a of anchors){
    if(a.x-cam < -105||a.x-cam>W+105)continue;
    const y=groundY(a.foot)+7,d=a.foot-a.x,x=a.x;
    const [shadow,body,light]=a.palette;
    const neck=x+d*.45;
    polygon(ctx,[[x-9,a.y-7],[x+10,a.y-5],[neck+9,a.y+14],[a.foot+11,y-13],[a.foot+25,y],
      [a.foot-19,y],[a.foot-10,y-12],[neck-4,a.y+18]],cam,shadow);
    polygon(ctx,[[x-1,a.y],[neck+8,a.y+14],[a.foot+11,y-13],[a.foot+19,y],
      [a.foot-10,y],[a.foot-5,y-14],[neck+1,a.y+15]],cam,body);
    line(ctx,x+3-cam,a.y,neck+7-cam,a.y+17,light);
    line(ctx,neck+7-cam,a.y+18,a.foot+7-cam,y-14,light);
    for(let i=0;i<5;i++){
      const n=(i+.5)/5,xx=neck+(a.foot-neck)*n-cam, yy=a.y+16+(y-a.y-23)*n;
      line(ctx,xx-2,yy,xx+5,yy+7,shadow);
    }
  }
}

function drawOverhang(ctx,o,cam) {
  if(o.points.at(-1)[0]-cam>W+100||o.points[0][0]-cam< -165)return;
  polygon(ctx,o.points,cam,o.ink);
  for(let i=0;i<o.points.length;i++){
    const [x,y]=o.points[i], [bx,by]=o.points[(i+1)%o.points.length];
    const top=bx>x;
    if(top)line(ctx,x-cam,y,bx-cam,by,o.edge);
    const length=Math.hypot(bx-x,by-y),sign=top?1:-1;
    for(let d=5;d<length-3;d+=8){
      const k=d/length,y0=y+(by-y)*k+sign*3;
      line(ctx,x+(bx-x)*k-cam,y0,x+(bx-x)*k-cam+sign*4,y0+sign*2,o.groove);
    }
  }
  const [x,y]=o.points[2];
  for(let j=0;j<7;j++){
    const p=x-cam+j*4;
    rect(ctx,p,y+6+mod(j*11,8),3+mod(j*5,10),1,o.groove);
  }
}
const dews=[
  [-446,144,5],[-287,151,7],[-274,153,4],[-260,155,3],[-110,136,6],[-93,139,8],[-79,146,4],
  [35,136,8],[48,142,5],[72,143,4],[240,139,6],[253,144,9],[266,146,4],[286,143,6],
  [405,150,7],[421,147,8],[451,141,5],[550,96,5],[602,144,8],[716,123,4],[765,143,9],
];
function drawClod(ctx, state, t) {
  const cam=Math.round(state.camera??0), cy=Math.round(state.cameraY??0);
  const xcenter=cam+W/2, z=zones.reduce((a,b)=>Math.abs(a.x-xcenter)<Math.abs(b.x-xcenter)?a:b);
  const lowSky=atmosphere(xcenter), clear=clamp(-cy/195,0,1);
  const sky=lowSky.map((v,i)=>Math.round(v+([118,161,188][i]-v)*clear));
  for(const [y,h,offset] of [[0,27,0],[27,33,-7],[60,38,-13],[98,36,-21],[134,46,-27]]){
    rect(ctx,0,y,W,h,hex(sky,offset));
  }
  for(let i=0;i<9;i++){
    const x=mod(i*79-cam*.10,390)-37,y=15+mod(i*31-cy*.34,132),w=9+mod(i*53,20);
    oval(ctx,x,y,w,Math.floor(w*.27),hex(sky,i%3?-5:-9));
    if(i%3===0)oval(ctx,x-4,y-2,Math.max(3,w-7),Math.max(2,Math.floor(w*.18)),hex(sky,-3));
  }
  for(let i=0;i<46;i++){
    const x=mod(i*71-cam*.14,351)-15,y=12+mod(i*43-cy*.2,148);
    rect(ctx,x,y,4+i%11,1,y<68?hex(sky,2):hex(sky,-8));
    if(i%3===0)rect(ctx,x+4,y-1,2+i%6,1,z.mist);
  }
  const screen=ctx;
  ctx={
    set fillStyle(value){screen.fillStyle=value;},
    fillRect(x,y,w,h){const py=y-cy;if(py<H&&py+h>0)screen.fillRect(x,py,w,h);},
  };
  if(cy+H>40){
  for(let i=Math.floor((cam*.43-25)/11);i<Math.ceil((cam*.43+W+25)/11);i++){
    const x=i*11-cam*.43,y=151+mod(i,5),h=19+mod(i*41,79);
    const sway=Math.sin(t*1.15+i)*4;
    blade(ctx,x,y,h,(mod(i,2)?-1:1)*(9+mod(i,13))+sway,z.grass,z.tip);
  }

  drawAnchors(ctx,cam);
  for (const [x,y,r] of dews) if(x>=cam-12&&x<=cam+W+12) {
    dew(ctx,x-cam,y+Math.sin(t*1.24+x)*.65,r,t+x*.1);
  }
  for(let i=Math.floor(cam/12)-1;i<Math.ceil((cam+W)/12)+1;i++){
    if(mod(i*17,7)>3)continue;
    const x=i*12+mod(i*17,7),y=groundY(x)-2,h=17+mod(i*23,28);
    blade(ctx,x-cam,y,h,mod(i*43,22)-11+Math.sin(t*1.15+i)*1.6,z.grass,z.tip);
  }
  for(let x=0;x<W;x++){
    const wx=x+cam,y=Math.round(groundY(wx));
    const rock=(wx>=106&&wx<=208)||(wx>=-239&&wx<=-153)||(wx>=493&&wx<=582)||(wx>=709&&wx<=744);
    const wet=wx<-67||wx>235;
    rect(ctx,x,y,1,H-y,rock?"#777c69":wet?"#817a57":"#877b5c");
    rect(ctx,x,y,1,1,rock?"#a0a388":wet?"#a0aa78":"#a8a176");
    if(rock){
      const stain=y+13+Math.round(4*Math.cos(wx*.14));
      rect(ctx,x,stain,1,6+mod(wx,4),"#6e7667");
      if(mod(wx,11)<8)rect(ctx,x,stain-2,1,1,"#92957e");
      if(mod(wx,9)<6)rect(ctx,x,y+3+mod(wx,2),1,1,"#87996e");
    }else{
      if(mod(wx,13)<7)rect(ctx,x,y+2,1,2+mod(wx,4),wet?"#8f945f":"#8a8663");
      if(mod(wx,5)===0)rect(ctx,x,y+8+mod(wx,7),1,2,"#706e54");
    }
  }
  for(let i=Math.floor(cam/5);i<Math.ceil((cam+W)/5);i++){
    const wx=i*5+mod(i*17,5),x=wx-cam,ground=Math.round(groundY(wx));
    const yy=ground+4+mod(i*31,Math.max(1,Math.min(20,167-ground)));
    rect(ctx,x,yy,1+mod(i,4),1,mod(i,3)?"#948660":"#a29670");
    if(mod(i,13)===2)line(ctx,x,yy,x+3,yy-3,"#6f7566");
  }
  for(const o of overhangs)drawOverhang(ctx,o,cam);
  // Under the husks live little layered tufts; the gap stays visible above.
  for(const wx of [-435,-313,-268,-49,274,371,455,612,701,757]){
    const x=wx-cam,y=groundY(wx);
    if(x<-25||x>W+25)continue;
    oval(ctx,x,y-1,9,2,"#797e54");
    for(let j=-2;j<3;j++){
      blade(ctx,x+j*2,y,9+mod(wx+j*13,8),j*3+Math.sin(t*.8+j),z.grass,z.tip);
    }
  }

  }

  for (const event of state.launches) {
    const extent = 2.5 + event.age * (8 + 10 * event.power);
    const c = event.age < 0.22 ? "#dfcda0" : "#b7ad80";
    rect(ctx,event.x-cam-event.tx*extent,event.y-1-event.ty*extent,1,1,c);
    rect(ctx,event.x-cam+event.tx*extent,event.y-1+event.ty*extent,1,1,c);
  }
  drawCollemboloRides(ctx,state.rides??ridesAt(t,groundY,state.y),cam,state.hint,state.ride);
  drawSpringtail(ctx,{...state,x:state.x-cam},t);
}

export function drawCollemboloPreview(ctx, t) {
  const phase = ((t % 2.4) + 2.4) % 2.4;
  const x = 151 - Math.sin(Math.PI * phase / 2.4) * 35;
  const y = groundY(x) - (phase < 0.62 ? 0 : Math.sin((phase - 0.62) / 1.78 * Math.PI) * 46);
  drawClod(ctx, {
    x, y, facing: -1, angle: 0, charge: phase < 0.62 ? phase / 0.62 : 0,
    stride: phase * 7, spring: phase > 0.62 && phase < 0.8 ? 0.8 - phase : 0,
    launches: [],
  }, t);
}
