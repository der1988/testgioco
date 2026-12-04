import { clamp, type Cartridge, type Controls, type Point, type Services } from "../kit";
import type { Pixels } from "../pixels";

const W = 320, H = 180;
export const blackbirdSpriteScale = .29;
const palette = ["#202e29", "#45564a", "#7d8960", "#ccb578", "#f0d998"] as const;
const quiet: Services = { effect() {}, sound() {} };
type Motion = Pick<Controls, "x" | "y" | "rx" | "ry" | "rightTrigger">;
type Ink = Pick<Pixels, "rect">;
type Branch = { a: Point; b: Point; z: number };
const branchBend = (deflection: number, along: number) => deflection*along*along;
const branches: Branch[] = [
  { a: { x: 50, y: 82 }, b: { x: 116, y: 91 }, z: 31 },
  { a: { x: 266, y: 135 }, b: { x: 203, y: 127 }, z: 38 },
];
export const blackbirdRoad = { left: 127, right: 193, center: 160 } as const;
const road = blackbirdRoad;
const mod = (x: number, n: number) => ((x % n) + n) % n;
const ease = (a: number, b: number, rate: number, dt: number) => b + (a - b) * Math.exp(-rate * dt);

function onBranch(p: Point, b: Branch) {
  const x = b.b.x - b.a.x, y = b.b.y - b.a.y;
  const t = clamp(((p.x-b.a.x)*x+(p.y-b.a.y)*y)/(x*x+y*y), .08, .96);
  const target = { x: b.a.x+x*t, y: b.a.y+y*t, t };
  return { ...target, gap: Math.hypot(target.x-p.x,target.y-p.y) };
}

const food = [
  [42,140],[51,125],[70,124],[92,146],[105,76],[84,52],[53,57],
  [215,44],[246,62],[283,73],[212,117],[247,156],[281,154],
  [137,39],[155,70],[172,106],[184,145],[152,146],
];
const traffic = [
  { start: 12, x: 177, speed: 59, color: "#b78369", variant: 0 },
  { start: 94, x: 177, speed: 59, color: "#829b99", variant: 1 },
  { start: 176, x: 177, speed: 59, color: "#a9a27c", variant: 0 },
  { start: 61, x: 143, speed: -54, color: "#969890", variant: 1 },
  { start: 181, x: 143, speed: -54, color: "#a66e66", variant: 0 },
];
type Mode = "ground" | "fly" | "settle" | "perch" | "startle";
type Crumb = Point & { cool: number; index: number };
type Scatter = Point & { z: number; vx: number; vy: number; life: number };
type Bird = Point & {
  z: number; vx: number; vy: number; vz: number; facing: number; headingX: number; headingY: number;
  phase: number; lean: number; running: number; wing: number; peck: number;
  sprint: number; hop: number; hopPhase: number;
  branch: number; landing: number; perchT: number; sideBump: number; startles: number;
  nibble: number; mode: Mode;
  reach: number; grip: number; fold: number;
};
const carsAt = (t: number) => traffic.map(c => ({ ...c, y: -30 + mod(c.start + c.speed*t + 30, 240) }));

export function createBlackbird(fx: Services = quiet) {
  const bird: Bird = {
    x: 58,y: 123,z: 0,vx: 0,vy: 0,vz: 0,facing: 1,headingX: 1,headingY: 0,
    phase: 0,lean: 0,running: 0,wing: 0,peck: 0,sprint: 0,hop: 0,hopPhase: 0,branch: -1,
    landing: -1,perchT: 0,sideBump: 0,startles: 0,nibble: 0,mode: "ground",reach:0,grip:0,fold:0,
  };
  const state = {
    bird, time: 0, cars: carsAt(0),
    crumbs: food.map(([x,y],index): Crumb=>({x,y,index,cool:0})),
    scatter: [] as Scatter[],
    limbs: branches.map(() => ({ deflection: 0, velocity: 0 })),
  };
  function choice() {
    let pick = -1, best = 19;
    for (let i=0;i<branches.length;i++) {
      const branch = branches[i], { gap } = onBranch(bird,branch);
      if (bird.z > branch.z-16 && gap < best) { best=gap;pick=i; }
    }
    return pick;
  }

  function tick(dt: number,input: Motion) {
    const s = bird, old = {x:s.x,y:s.y}, oldVX = s.vx, oldVY = s.vy;
    const rx = input.rx ?? 0, ry = input.ry ?? 0;
    const rs = Math.hypot(rx,ry), left = Math.hypot(input.x,input.y), ls = Math.max(1,left);
    const flying = rs > (s.mode === "fly" ? .13 : .21);
    s.sideBump=Math.max(0,s.sideBump-dt);
    s.sprint=ease(s.sprint,clamp(input.rightTrigger ?? 0,0,1),10,dt);
    s.peck=Math.max(0,s.peck-dt);
    let reaching=0;
    if(flying) {
      s.headingX=rx/rs;
      s.headingY=ry/rs;
      if(s.mode!=="fly") {
        if(s.mode==="ground" || s.mode==="perch" || s.mode==="startle") fx.sound("flutter", .55);
        s.mode="fly";s.landing=s.branch=-1;
      }
      const rate = 92 * Math.min(1,rs);
      s.vx=ease(s.vx, rx/rs*rate, 6, dt);
      s.vy=ease(s.vy, ry/rs*rate, 6, dt);
      s.vz=ease(s.vz,clamp((48-s.z)*6,-49,95),9,dt);
      s.z=clamp(s.z+s.vz*dt,0,57);
      s.wing+=dt*(26+rate*.12);
    } else {
      if(s.mode==="fly"){ s.mode="settle";s.landing=choice(); }
      if(s.mode==="settle") {
        const branch=branches[s.landing];
        if(branch) {
          const site=onBranch(s,branch);
          s.vx=ease(s.vx,clamp((site.x-s.x)*9,-55,55),15,dt);
          s.vy=ease(s.vy,clamp((site.y-s.y)*9,-55,55),15,dt);
          const support=branch.z-branchBend(state.limbs[s.landing].deflection,site.t);
          reaching=clamp(1-Math.hypot(site.gap*1.1,s.z-support)/18,0,1);
          s.vz=ease(s.vz,clamp((support-s.z)*9,-48,42),11,dt);
          s.z+=s.vz*dt;
          if(site.gap<2.1 && Math.abs(s.z-support)<2.2) {
            s.mode="perch";s.branch=s.landing;s.perchT=site.t;
            // Feet catch first. The impulse bends the branch which then
            // rebounds and holds the bird's weight at the point of contact.
            const limb=state.limbs[s.branch];
            limb.velocity+=15+clamp(Math.abs(s.vz)*.48,0,16);
            s.x=site.x;s.y=site.y;s.z=support;s.vx=s.vy=s.vz=0;
            s.hop=0;
            fx.sound("flutter", .13);
            s.landing=-1;
          }
        } else {
          s.vx=ease(s.vx,input.x/ls*24,7,dt);
          s.vy=ease(s.vy,input.y/ls*24,7,dt);
          s.vz=ease(s.vz,-62,9,dt);
          s.z=Math.max(0,s.z+s.vz*dt);
          if(s.z===0){s.mode="ground";s.vz=0;}
          // Passing above a crown just after releasing also lets feet find it.
          if(s.z>30) s.landing=choice();
        }
        s.wing+=dt*24;
      } else if(s.mode==="perch") {
        const b=branches[s.branch],dx=b.b.x-b.a.x,dy=b.b.y-b.a.y;
        const span=Math.hypot(dx,dy);
        const run=(input.x*dx+input.y*dy)/ls/span;
        const next=clamp(s.perchT+run*(25+s.sprint*12)*dt/span,.08,.96);
        s.vx=(next-s.perchT)*dx/dt;s.vy=(next-s.perchT)*dy/dt;
        s.perchT=next;
      } else if(s.mode==="startle") {
        s.vx=ease(s.vx,input.x/ls*27,3,dt);
        s.vy=ease(s.vy,input.y/ls*24,3,dt);
        s.vz-=157*dt;s.z=Math.max(0,s.z+s.vz*dt);s.wing+=dt*43;
        if(s.z<=0&&s.sideBump<.48){s.mode="ground";s.vz=0;}
      } else {
        const steered=left>.09;
        if(steered){s.headingX=input.x/left;s.headingY=input.y/left;}
        const pressure=clamp((s.sprint-.06)/.94,0,1);
        // R2 supplies forward drive even with the left stick at rest. The stick
        // still sets direction; releasing R2 without steering comes to a stop.
        const drive=steered?Math.min(1,left):Math.pow(pressure,.85);
        const beat=mod(s.hopPhase,1), hopDrive=beat<.27?1.23:.86;
        const max=(29+86*Math.pow(pressure,1.3))*(1+(hopDrive-1)*(1-pressure));
        const response=drive>.04?8.5+pressure*5:12.3;
        s.vx=ease(s.vx,s.headingX*drive*max,response,dt);
        s.vy=ease(s.vy,s.headingY*drive*max*.86,response,dt);
        s.z=s.vz=0;
      }
    }
    s.x=clamp(s.x+s.vx*dt, 15, 305);
    s.y=clamp(s.y+s.vy*dt, 34, 169);
    for (const [i,limb] of state.limbs.entries()) {
      const load=s.mode==="perch" && s.branch===i ? .8*s.perchT : 0;
      limb.velocity+=((load-limb.deflection)*105-limb.velocity*9)*dt;
      limb.deflection+=limb.velocity*dt;
    }
    if(s.mode==="perch")s.z=branches[s.branch].z-branchBend(state.limbs[s.branch].deflection,s.perchT);
    s.reach=ease(s.reach,reaching,20,dt);
    s.grip=ease(s.grip,s.mode==="perch"?1:0,s.mode==="perch"?31:22,dt);
    s.fold=ease(s.fold,s.mode==="perch"?1:reaching*.68,18,dt);
    const pace = Math.hypot(s.x-old.x,s.y-old.y) / dt;
    const onFeet=s.mode==="ground" || s.mode==="perch";
    s.running=ease(s.running,onFeet ? clamp(pace/57,0,1)*s.sprint : 0,11,dt);
    if(onFeet && pace>4)s.hopPhase+=dt*(2.85+pace*.035);
    const beat=mod(s.hopPhase,1);
    const airborne=beat<.65 ? Math.sin(beat/.65*Math.PI) : 0;
    s.hop=onFeet ? airborne*clamp(pace/16,0,1)*(1-s.sprint)*3.1 : 0;
    if(Math.abs(s.vx)>6)s.facing=Math.sign(s.vx);
    s.phase+=pace*dt*.36;
    const forwardAcceleration=((s.vx-oldVX)*s.headingX+(s.vy-oldVY)*s.headingY)/dt;
    s.lean=ease(s.lean,clamp(forwardAcceleration/530+(pace/108+.17)*s.sprint, -.37, 1),8.5,dt);

    state.time+=dt;
    state.cars=carsAt(state.time);
    if(s.mode==="ground" && s.sideBump<=0) {
      const car = state.cars.find(c=>Math.abs(s.x-c.x)<8 && Math.abs(s.y-c.y)<15);
      if(car) {
        s.startles++;s.sideBump=.82;s.mode="startle";
        s.vx=car.x<road.center?-60:60;s.vy=car.speed*.17;s.vz=55;s.z=1;
        s.landing=-1;s.wing=0;
        fx.sound("flutter", .85);
      }
    }
    for (const crumb of state.crumbs) {
      crumb.cool=Math.max(0,crumb.cool-dt);
      if(crumb.cool!==0 || s.mode!=="ground" || pace<10 || Math.hypot(crumb.x-s.x,crumb.y-s.y)>8) continue;
      crumb.cool=3.4+mod(crumb.index*1.713,2.1);
      s.peck=.27;s.nibble++;
      for(let j=0;j<4;j++) state.scatter.push({
        x:crumb.x,y:crumb.y,z:1,vx:Math.cos(j*2.7)*21,vy:Math.sin(j*2.7)*16,life:.25+j*.035,
      });
    }
    for(const p of state.scatter) {
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.z=Math.max(0,p.z+dt*(p.life*38-4));
      p.vx*=Math.exp(-dt*5);p.vy*=Math.exp(-dt*5);p.life-=dt;
    }
    state.scatter=state.scatter.filter(p=>p.life>0);
  }
  function step(dt: number,input: Motion) {
    dt=clamp(dt,0,.1);
    if(!(dt>0))return;
    const n=Math.ceil(dt*120);
    for(let i=0;i<n;i++)tick(dt/n,input);
  }
  return { state, step, draw: (ctx: Pixels)=>drawScene(ctx,state) };
}

function stroke(g: Ink,x:number,y:number,xx:number,yy:number,color:string,w=1) {
  const count=Math.max(1,Math.ceil(Math.max(Math.abs(xx-x),Math.abs(yy-y))));
  for(let i=0;i<=count;i++)g.rect(x+(xx-x)*i/count,y+(yy-y)*i/count,w,1,color);
}
function oval(g:Ink,x:number,y:number,rx:number,ry:number,color:string) {
  if(rx<=0||ry<=0)return;
  for(let i=-Math.floor(ry);i<=Math.floor(ry);i++) {
    const n=Math.floor(rx*Math.sqrt(1-(i/ry)**2));
    g.rect(x-n,y+i,n*2+1,1,color);
  }
}
function blade(g:Ink,x:number,y:number,h:number,t:number,shaded=false) {
  const ink=shaded?"#59624a":"#71804f";
  for(let j=-1;j<2;j++){
    const sway=Math.sin(t*1.35+x*.056+j)*2.1,h1=h-Math.abs(j)*2;
    stroke(g,x+j,y,x+j*2+sway*.48,y-h1*.46,ink);
    stroke(g,x+j*2+sway*.48,y-h1*.46,x+j*3+sway,y-h1,j%2?"#87915b":ink);
  }
}
function backdrop(g:Ink,t:number) {
  g.rect(0,0,W,H,"#71805f");
  for(let y=0;y<H;y++){
    const edge=76+Math.sin(y*.044)*25;
    g.rect(0,y,edge,1,y<85?"#768462":"#838b63");
    g.rect(204,y,W-204,1,y<85?"#68775a":"#6c7f5a");
  }
  g.rect(road.left-8,0,8,H,"#9c9e8a");
  g.rect(road.right,0,8,H,"#a4a491");
  g.rect(road.left,0,road.right-road.left,H,"#6e7974");
  g.rect(road.left+2,0,12,H,"#6a7571");
  g.rect(road.right-9,0,7,H,"#77807a");
  for(let i=0;i<148;i++){
    const y=4+i*43%172,x=5+i*79%313;
    if(x>=road.left&&x<road.right){
      if(i%3===0)g.rect(x,y,1+i%3,1,"#818986");
      if(i%7===0)g.rect(x,y+2,1,3,"#646d69");
    }else if(x<road.left-8||x>=road.right+8){
      g.rect(x,y,1+i%3,1,i%4?"#849066":"#9ea477");
      if(i%5===0)g.rect(x+3,y+1,2,1,"#6b8058");
    }
  }
  g.rect(road.left-2,0,1,H,"#bab59b");g.rect(road.right+1,0,1,H,"#b8b39b");
  g.rect(road.left,0,1,H,"#5c655d");g.rect(road.right-1,0,1,H,"#4f5d53");
  for(let y=-7;y<H;y+=25){
    g.rect(road.center-1,y,2,11,"#aaa992");
    g.rect(road.center+1,y+1,1,9,"#939781");
  }
  for(let i=0;i<9;i++){
    const y=5+i*21;
    stroke(g,road.left-8,y,road.left-3,y+1,"#858974");
    stroke(g,road.right+3,y+7,road.right+8,y+8,"#91927d");
  }
  for(const [x,y,a] of [[43,151,16],[91,163,13],[230,150,19],[285,50,12],[220,66,15],[22,92,11]]){
    oval(g,x,y,a,2.4,"#71866b");oval(g,x-1,y-1,a-3,1.7,"#91a293");
    g.rect(x-a*.45+Math.sin(t*.61+x)*2,y-2,a*.45,1,"#a4ab91");
  }
  for(const [x,y,h] of [[21,72,8],[42,163,10],[112,159,8],[245,167,10],[300,154,10],
    [98,49,10],[214,66,8],[265,53,10],[209,159,9],[66,67,7]])blade(g,x,y,h,t);
  for(const [x,y] of [[57,131],[84,164],[105,51],[112,74],[232,133],[232,53],[279,159]]){
    g.rect(x,y,3,1,"#a69b68");g.rect(x+1,y-1,2,1,"#abb07a");
  }
  // The old retaining wall ends at the sidewalks; it never cuts across the street.
  for(const [x,w] of [[0,road.left-9],[road.right+9,W-road.right-9]]){
    g.rect(x,22,w,13,"#687665");g.rect(x,22,w,3,"#869080");
    for(let i=1;i+10<w;i+=17){
      g.rect(x+i,26,10,1,"#7d8977");g.rect(x+i+7,27,1,7,"#586859");
      g.rect(x+i,32,8,1,"#768477");
    }
  }
}
function tree(g:Ink,b:Branch,key:number,t:number,flex:number) {
  const x=b.a.x,base=b.a.y,s=key===0?1:-1;
  oval(g,x+7*s,base+3,18,6,"#596e53");
  for(let j=0;j<52;j++){
    const sh=j/52,w=7-sh*4,px=x+Math.sin(sh*2.7)*6*s;
    g.rect(px-w*.5,base-j,w,1,"#615642");
    g.rect(px-w*.5,base-j,1,1,"#a99569");
    if(j%8===0)g.rect(px+1,base-j,2,1,"#4e493e");
  }
  const up=base-b.z;
  const alt=b.b.x, end=b.b.y-b.z;
  for(let i=0;i<3;i++)for(let j=1;j<=12;j++){
    const a=(j-1)/12,f=j/12;
    stroke(g,x+(alt-x)*a,up+(end-up)*a+branchBend(flex,a)+i,
      x+(alt-x)*f,up+(end-up)*f+branchBend(flex,f)+i,i===0?"#998b61":i===1?"#71654b":"#564e3e");
  }
  for(let i=1;i<=5;i++){
    const xx=x+(alt-x)*i/7,yy=up+(end-up)*i/7+branchBend(flex,i/7),h=8+i%3*3;
    stroke(g,xx,yy,xx+s*(4+i%3),yy-h,"#71674b",1);
    if(i%2===0)stroke(g,xx,yy+1,xx+s*11,yy+7,"#6f664b");
  }

  for(const [i,[ox,oy,rx,ry]] of [
    [-16,-26,19,10],[1,-35,27,12],[21,-25,19,10],[36,-22,14,9],[-6,-15,14,8],[53,-15,13,6],
  ].entries()){
    const sway=Math.sin(t*.92+i*1.13+key)*2;
    const px=x+s*(ox+sway),py=up+oy;
    oval(g,px,py+3,rx+1,ry,"#50674d");
    oval(g,px,py,rx,ry,i%2?"#647d55":"#597550");
    oval(g,px-2,py-2,rx*.74,ry*.68,i%2?"#7f8e5e":"#6c8758");
    for(let n=0;n<11;n++){
      const tx=px- rx*.7+(n*11%(rx+4)),ty=py-ry*.68+(n*7%(ry+2));
      g.rect(tx,ty,1+n%3,1,n%4?"#76905c":"#9a9f69");
    }
    if((i+key)%3===1){
      g.rect(px+Math.sin(t+i)*1.5,py+ry-2,1,2,"#b8856a");
      g.rect(px+4+Math.sin(t+i)*1.5,py+ry-3,1,1,"#c79b75");
    }
  }
}
function automobile(g:Ink, c: ReturnType<typeof carsAt>[number]) {
  const {x,y}=c, direction=Math.sign(c.speed), length=c.variant===1?27:24;
  if(y<-20||y>H+20)return;
  const half=length/2;
  oval(g,x+3,y+2,8.2,half+.8,"#53615b");
  const part=(offset:number,w:number,h:number,color:string)=>
    g.rect(x-w/2,y+offset*direction-h/2,w,h,color);
  part(0,13,length-3,"#3d4742");
  part(0,11,length,c.color);
  part(0,11,length-6,c.color);
  part(4.5,8,3,"#4b6967");
  part(3.5,7,1,"#9db1a5");
  part(-.3,8,6,"#9caa98");
  part(-4.3,8,2,"#5d7773");
  for(const side of [-1,1]){
    g.rect(x+side*5.2-1,y-6,2,4,"#303a37");
    g.rect(x+side*5.2-1,y+4,2,4,"#303a37");
    g.rect(x+side*3.1-1,y+direction*(half-1),2,1,"#efc18d");
    g.rect(x+side*3.1-1,y-direction*(half-1),2,1,"#bf665b");
  }
}

function blackbirdSprite(g:Ink,s:Bird,t:number) {
  const sx=s.x, ground=s.y;
  const x=sx, feet=ground-s.z-s.hop;
  const fly=s.mode==="fly"||s.mode==="settle"||s.mode==="startle";
  const run=fly?0:s.running, f=s.facing;
  const phase=s.phase, climb=clamp(s.vz/79,-1,1);
  const a=(fly?Math.sin(s.wing):0)*(1-s.fold);
  const peck=s.peck>0 ? Math.sin((.27-s.peck)/.27*Math.PI) : 0;
  const lean=s.lean*run;
  const y=feet-9-run*1.4+peck*2;
  const bodyX=x+f*run*1.5;
  const outline="#202722", feather="#2e3730", sheen="#49534a";
  const p=(u:number,v:number):[number,number] => [bodyX+u*f,y+v];

  if(!fly||s.reach>.03){
    for(const k of [-1,1]) {
      const ph=phase+(k===1?Math.PI:0);
      const step=run*Math.sin(ph)*5;
      const lift=run*Math.max(0,Math.cos(ph))*3;
      const tuck=s.hop*.34;
      const extension=fly?s.reach:1;
      const px=bodyX+(k*1.9+step+(fly?3*extension:0))*f,py=feet-lift+tuck-(fly?(1-extension)*6:0);
      const curl=s.grip*(1-clamp(lift*.5+s.hop*.25,0,1));
      const knee=bodyX+(k*1.8-lean*2+step*.48)*f;
      stroke(g,bodyX+k*f,y+4,knee,py-2,k<0?"#8b7654":"#ad8d65");
      stroke(g,knee,py-2,px,py,k<0?"#a38a5e":"#bdab78");
      stroke(g,px-f,py,px+f*(2.5-curl*.7),py,"#b8a375");
      if(curl>.2) {
        stroke(g,px+f*1.8,py,px+f*1.25,py+2.6*curl,"#a99670");
        stroke(g,px-f,py,px-f*1.65,py+1.7*curl,"#716551");
      }
    }
  }
  if(fly){
    if(s.reach<=.03) {
      stroke(g,...p(1,4),...p(-2,6+climb),"#a78e63");
      stroke(g,...p(-2,6+climb),...p(-4,6+climb),"#b9a170");
    }
    // A wing is supported by distinct feathers; it folds up on the return stroke.
    const tip = 6+Math.abs(a)*11, uplift=-4-a*8;
    for(let k=0;k<8;k++){
      const n=k/8;
      stroke(g,...p(0,-2+k*.38),...p(-tip+n*6,uplift+k*1.1),k%3?feather:sheen);
    }
    for(let k=0;k<6;k++)
      stroke(g,...p(1,-2),...p(-5-k*.75,-4+a*7+k*.74),k%3===0?"#414d43":"#2d3630");
  }

  const tailY=-1-run*3+(fly?climb*2:0);
  for(let i=0;i<4;i++){
    stroke(g,...p(-3,i-2),...p(-14-i*.36,tailY+i*.69),i%3===0?sheen:feather,1);
  }
  oval(g,bodyX,y,7.2+run*1.2,5.1-run*.8,outline);
  oval(g,bodyX-f*.8,y-.9,6.6+run*.7,4.3-run*.65,feather);
  oval(g,bodyX-f*2.1,y-.2,4.3,2.9,"#39443a");
  stroke(g,...p(-6,-1),...p(-1,1),sheen);
  stroke(g,...p(-4,2),...p(3,3),"#414b40");

  const hx=bodyX+f*(5+lean*3.2+peck*2),hy=y-4+lean*4+peck*5.4+(fly?climb*-1.1:0);
  oval(g,hx,hy,4.45,3.8,outline);
  oval(g,hx-f*.65,hy-1,3.7,2.5,"#303a32");
  if(Math.sin(t*.88+2.6)>-.976) {
    g.rect(hx+f,hy-1,2,2,"#cda755");
    g.rect(hx+f,hy-1,1,1,"#202821");
  }
  const bx=hx+f*3;
  stroke(g,bx,hy+.2,bx+f*5,hy+1.6,"#d69d4b",2);
  g.rect(bx+f,hy-.1,2,1,"#f1bd61");
  g.rect(bx+f*4,hy+1.3,1,1,"#a37841");
}

type Scene = ReturnType<typeof createBlackbird>["state"];
function drawScene(g:Pixels,state:Scene) {
  const {bird:s,time:t}=state;
  backdrop(g,t);
  for(const c of state.cars) automobile(g,c);
  for(const [key,b] of branches.entries())tree(g,b,key,t,state.limbs[key].deflection);
  for(const crumb of state.crumbs) if(crumb.cool<=0){
    const {x,y}=crumb;
    g.rect(x-1,y+1,3,1,"#677655");
    g.rect(x,y,2,2,"#d8b381");
    g.rect(x+1,y-1,1,1,"#ead1a0");
    if(crumb.index%3===0)g.rect(x+3,y+1,1,1,"#dcbe88");
  }
  for(const p of state.scatter)g.rect(p.x,p.y-p.z,1,1,"#ecd197");
  const x=s.x, alt=s.z+s.hop;
  oval(g,x+alt*.09,s.y+1,Math.max(1.35,3.2-alt*.035),Math.max(.7,1.3-alt*.014),
    s.x>road.left&&s.x<road.right?"#566460":"#637653");
  const feet=s.y-alt;
  g.c.save();
  g.c.translate(x,feet);
  g.c.scale(blackbirdSpriteScale,blackbirdSpriteScale);
  g.c.translate(-x,-feet);
  blackbirdSprite(g,s,t);
  g.c.restore();
  g.rect(0,0,W,4,"#404f44");g.rect(0,H-4,W,4,"#455647");
  g.rect(0,0,4,H,"#435448");g.rect(W-4,0,4,H,"#435448");
  g.rect(4,4,W-8,1,"#7a896d");
}
export const blackbird: Cartridge = {
  name: "BLACKBIRD",
  controls: "LS / FRECCE SALTELLI   R2 / A CORRI   RS / IJKO VOLA",
  goal: "UN MERLO SU UNA STRADA DI QUARTIERE: SALTELLA, CORRI, CERCA BRICIOLE E APPOGGIATI AI RAMI",
  palette,
  create(fx) {
    return { ...createBlackbird(fx), sandbox: true, score: () => 0, hud: () => "", outcome: () => undefined };
  },
  preview(g,t) {
    g.rect(0,0,60,34,"#718260");
    g.rect(22,0,16,34,"#79817a");
    g.rect(21,0,1,34,"#a9a991");g.rect(38,0,1,34,"#989d89");
    for(let i=0;i<6;i++)g.rect(30,i*7,1,3,"#afb196");
    const a=mod(t*11,43)-5,b=34-mod(t*6+19,44);
    g.rect(33,a,3,7,"#b88769");g.rect(33,a+3,3,1,"#5e7973");
    g.rect(24,b,3,8,"#849b99");g.rect(24,b+3,3,1,"#546e66");
    g.rect(7,3,2,13,"#69614b");stroke(g,7,9,19,11,"#9f956b");
    g.rect(53,15,2,17,"#71654d");stroke(g,54,23,41,20,"#a09167");
    oval(g,8,4,9,3.5,"#677f53");oval(g,11,5,7,2.7,"#88965e");
    oval(g,53,15,9,3.7,"#728855");oval(g,57,14,6,2.8,"#88955e");
    const x=14+Math.sin(t*1.35)*3,y=28-Math.abs(Math.sin(t*4.5))*2.5;
    g.rect(x-1,y+2,3,1,"#586a53");
    g.rect(x-1,y,3,2,"#303932");g.rect(x-2,y,1,1,"#3d483b");
    g.rect(x+1,y-1,2,2,"#29342d");g.rect(x+3,y,1,1,"#e4ad55");
    g.rect(x,y+2,1,1,"#a98c65");
    g.rect(36,30,2,1,"#ddb983");
  },
};
