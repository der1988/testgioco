const W=384,H=216,TAU=Math.PI*2;
const G=96;
export const START=-128,CURVE=150,LIP=228;
export const SKIER_SCALE=.68;
const HUT=START-10;
export const rampWindsocks=[START+25,START+156,LIP];
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v)), mix=(a,b,t)=>a+(b-a)*t;
const chase=(a,b,k,t)=>mix(a,b,1-Math.exp(-k*t));
const mod=(a,b)=>((a%b)+b)%b;
const rand=n=>mod(Math.sin(n*48.327+2.519)*49979.046,1);
const easeGrade=(x,start,length,y,a,b)=>{
  const d=x-start;
  return y+a*d+(b-a)*d*d/(2*length);
};
const terrain=x=>{
  if(x<50)return 128+x*.40;
  if(x<151)return 148+(x-50)*.43;
  if(x<260)return 191.43+(x-151)*.23;
  if(x<825)return 216.5+(x-260)*.66;
  const hinge=216.5+(825-260)*.66;
  if(x<878)return easeGrade(x,825,53,hinge,.66,.29);
  const lower=hinge+53*(.66+.29)*.5;
  if(x<1004)return lower+(x-878)*.29;
  const runout=lower+(1004-878)*.29;
  if(x<1072)return easeGrade(x,1004,68,runout,.29,.035);
  return runout+68*(.29+.035)*.5+Math.min(260,x-1072)*.035;
};
const ramp=x=>{
  const flat=.037, approach=.354, join=30+(CURVE-START)*approach;
  if(x<=CURVE)return 30+(x-START)*approach;
  const u=clamp((x-CURVE)/(LIP-CURVE),0,1);
  // Ease continuously from the steep inrun onto a nearly level takeoff table.
  return join+(LIP-CURVE)*(approach*u-(approach-flat)*u*u*.5);
};
const grade=(fn,x)=>(fn(x+1)-fn(x-1))*.5;
export const landingSurface=terrain;
export const landingPitch=x=>Math.atan(grade(terrain,x));
// Ground stations sample the same signed, travelling wind field as the skier.
export const windAt=(x,t)=>3+24*Math.cos(t*.17)+17*Math.sin(t*.8+x*.010)+9*Math.sin(x*.038-t*.68)+7*Math.cos(x*.019+t*.33);
export function windsockPose(x,t) {
  const wind=windAt(x,t), strength=clamp(Math.abs(wind)/43,0,1.15);
  return {wind, tipX:-Math.sign(wind)*strength*25, tipY:mix(22,2,Math.min(1,strength))};
}
function windsock(c,wx,y0,cx,cy,t) {
  const x=wx-cx,y=y0-cy,top=y-31;
  if(x < -32 || x > W+32)return;
  stroke(c,'#435f76',2,x,y,x,top);
  stroke(c,'#e1e5d6',1,x-1,y,x-1,top);
  const {tipX,tipY,wind}=windsockPose(wx,t);
  const wag=Math.sin(t*10+wx*.1)*Math.min(2,Math.abs(wind)*.1);
  const dx=tipX,dy=tipY+wag,h=Math.hypot(dx,dy);
  const nx=-dy/h,ny=dx/h;
  const strip=(a,b,color)=>{
    const wa=mix(4.2,1.55,a),wb=mix(4.2,1.55,b);
    shape(c,color,x+dx*a+nx*wa,top+dy*a+ny*wa,x+dx*b+nx*wb,top+dy*b+ny*wb,
      x+dx*b-nx*wb,top+dy*b-ny*wb,x+dx*a-nx*wa,top+dy*a-ny*wa);
  };
  strip(0,.27,'#963e49');strip(.27,.47,'#ffe0b4');strip(.47,.71,'#b65152');
  strip(.71,.86,'#ffecce');strip(.86,1,'#963e49');
  box(c,'#f6d79e',x-2,top-3,3,2);
}
function box(c,col,x,y,w,h){c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));}
function stroke(c,col,w,...p) {
  c.strokeStyle=col;c.lineWidth=w;c.lineCap='square';c.lineJoin='bevel';c.beginPath();
  c.moveTo(Math.round(p[0]),Math.round(p[1]));
  for(let n=2;n<p.length;n+=2)c.lineTo(Math.round(p[n]),Math.round(p[n+1]));
  c.stroke();
}
function shape(c,col,...p) {
  c.fillStyle=col;c.beginPath();c.moveTo(Math.round(p[0]),Math.round(p[1]));
  for(let n=2;n<p.length;n+=2)c.lineTo(Math.round(p[n]),Math.round(p[n+1]));
  c.closePath();c.fill();
}
function fir(c,x,y,h,c1,c2,snow) {
  box(c,c1,x-1,y-h*.51,2,h*.54);
  for(let b=0;b<4;b++){
    const f=b*.18, w=h*(.12+b*.049);
    const top=y-h+f*h,lx=x-w,rx=x+w;
    shape(c,c1,x,top,lx,top+h*.4,rx,top+h*.4,x+2,top+h*.33);
    shape(c,c2,x,top+2,lx+2,top+h*.36,x-1,top+h*.31);
    if(snow)stroke(c,snow,1,x-2,top+5,lx+4,top+h*.32,x-3,top+h*.28);
  }
}
function ridge(c,cam,y,drift,sep,seed,color,snow) {
  const offset=cam*drift,i0=Math.floor(offset/sep)-2;
  for(let i=i0;i<i0+7;i++){
    const id=i+seed,x=i*sep-offset,y0=y-26-rand(id)*62;
    const w=sep*(.81+rand(id+58)*.25);
    shape(c,color,x-w,y+53,x-42,y0+41,x-14,y0+17,x,y0,x+19,y0+17,x+51,y0+36,x+w,y+53);
    shape(c,snow,x-38,y0+39,x-14,y0+17,x,y0,x+19,y0+17,x+36,y0+28,x+14,y0+24,x+9,y0+30,x-1,y0+13,x-8,y0+24,x-14,y0+23);
    stroke(c,snow,1,x+13,y0+36,x+28,y0+41,x+47,y0+43);
  }
}
function airLayer(c,cam,cy,t,wind) {
  box(c,'#576c9b',0,0,W,H);
  for(let i=0;i<11;i++){
    const fades=['#576c9b','#6278a3','#697fab','#748db1','#829db9','#94adc1','#a8becc','#b9cacd','#d5d8cb','#e3ded1','#e9dfcf'];
    box(c,fades[i],0,i*12,W,13);
  }
  box(c,'#f5dab5',289,23-cy*.035,16,16);
  box(c,'#fee8c0',292,25-cy*.035,12,12);
  for(let n=0;n<11;n++){
    const x=mod(rand(n*5+10)*491-cam*.105-t*(2.5+wind*.058)*(1+n%3*.15),491)-62;
    const y=13+rand(n+41)*91-cy*.035;
    const w=18+rand(n+20)*63;
    box(c,n%3?'#aabdc8':'#c3cdd0',x,y,w,2);
    box(c,'#bcc9d0',x+w*.21,y-2,w*.46,1);
    box(c,'#94afc0',x-w*.1,y+3,w*.73,1);
  }
  ridge(c,cam,86-cy*.04,.12,104,10,'#8293ac','#cfdce0');
  ridge(c,cam,118-cy*.12,.25,123,514,'#627c9a','#b8cbd5');
  for(let i=Math.floor(cam*.36/9)-1;i<Math.floor(cam*.36/9)+46;i++){
    const x=i*9-cam*.36,y=139-cy*.17+noiseHill(i);
    fir(c,x,y,9+rand(i+782)*21,'#547189','#637e92','');
  }
  shape(c,'#96acb7',0,147-cy*.15,W,149-cy*.15,W,H,0,H);
  for(let i=Math.floor(cam*.54/18)-1;i<Math.floor(cam*.54/18)+24;i++){
    const x=i*18-cam*.54,y=169-cy*.27+Math.sin(i*.27)*11;
    fir(c,x,y,17+rand(i*7+1)*29,'#536f82','#607f8e','#8ca8b6');
  }
}
const noiseHill=i=>Math.sin(i*.27)*4+Math.sin(i*.10)*8;
function terrainLayer(c,cx,cy,t){
  const first=Math.floor(cx/7);
  c.beginPath();c.moveTo(-2,H+40);
  for(let x=-2;x<=W+5;x+=3)c.lineTo(x,Math.round(terrain(x+cx)-cy));
  c.lineTo(W+5,H+40);c.closePath();c.fillStyle='#b9ccdb';c.fill();
  for(let x=-2;x<=W+2;x+=4){
    const yf=terrain(x+cx)-cy,yt=terrain(x+4+cx)-cy;
    shape(c,'#e1e9e9',x,yf,x+4,yt,x+4,yt+21,x,yf+21);
    stroke(c,'#f3efdf',1,x,yf,x+4,yt);
    stroke(c,'#91aebf',1,x,yf+4,x+4,yt+4);
  }
  for(let i=first;i<first+57;i++){
    const x=i*7-cx, y=terrain(i*7)-cy+9+rand(i+599)*58, w=3+rand(i+834)*10;
    box(c,i%3?'#9fb8ca':'#d5e0e5',x,y,w,1);
    if(i%4===0)box(c,'#a5bacd',x+2,y+2,w*.6,1);
  }
  // Groomed ski lanes, blue snow in shadow, and spaced piste markers.
  for(let wx=Math.ceil(cx/8)*8;wx<cx+W+10;wx+=8){
    if(wx<LIP+22)continue;
    const x=wx-cx,y=terrain(wx)-cy;
    const x2=x+7,y2=terrain(wx+7)-cy;
    stroke(c,'#9cb4c2',1,x,y+9,x2,y2+9);
    stroke(c,'#c3d5da',1,x,y+11,x2,y2+11);
    if(mod(wx,24)===0)stroke(c,'#edf1e8',1,x,y+16,x2+3,terrain(wx+10)-cy+16);
  }
  for(let i=0;i<24;i++){
    const wx=249+i*37, x=wx-cx,y=terrain(wx)-cy;
    if(x< -18||x>W+18)continue;
    stroke(c,'#537489',2,x,y,x,y-14);
    box(c,i%4?'#d86f55':'#f3cc81',x-4,y-15,9,6);
    box(c,'#ffecb9',x-2,y-13,4,1);
    if(i%2===0)stroke(c,'#687f9b',1,x+1,y,x+8,y+5);
  }
  for(const wx of [284,420,556,692,835,980]) windsock(c,wx,terrain(wx),cx,cy,t);
}
function scaffold(c,cx,cy){
  for(let wx=HUT-18;wx<LIP;wx+=17){
    const x=wx-cx,y=ramp(wx)-cy,f=terrain(wx)-cy;
    if(x< -22||x>W+22)continue;
    box(c,'#6f8a9e',x-4,f-3,10,5);
    stroke(c,'#40556e',4,x,y+4,x,f);
    stroke(c,'#92a9b5',1,x+1,y+4,x+1,f-4);
    if(wx<LIP-26){
      const high=ramp(wx+17)-cy,ground=terrain(wx+17)-cy;
      stroke(c,'#52677f',2,x,y+13,x+17,ground-2);
      if(mod(wx-(HUT-18),34)===0)stroke(c,'#7190a3',1,x,f-9,x+17,high+11);
    }
    stroke(c,'#587589',1,x,y-12,x,y+2);
    box(c,'#d7c7a6',x,y-11,2,2);
  }
  for(let wx=HUT-24;wx<LIP;wx+=3){
    const end=Math.min(LIP,wx+3),x=wx-cx,p=end-cx,y=ramp(wx)-cy,q=ramp(end)-cy;
    if(x< -6||x>W+6)continue;
    stroke(c,'#394d68',6,x,y+5,p,q+5);
    stroke(c,'#829bab',2,x,y+4,p,q+4);
    stroke(c,'#fbedd5',2,x,y,p,q);
    stroke(c,'#b1c2c7',1,x,y+2,p,q+2);
    stroke(c,'#526e86',1,x,y-11,p,q-11);
    if(wx>LIP-24&&mod(wx-(HUT-24),6)===0)stroke(c,'#d66e53',1,x,y+3,p,q+3);
  }
  const x=HUT-cx,y=ramp(HUT)-cy;
  shape(c,'#3b536b',x-24,y-6,x-13,y-26,x+15,y-26,x+27,y-6);
  box(c,'#8b9fad',x-17,y-8,34,32);
  box(c,'#586e85',x-15,y-3,10,19);
  box(c,'#f3d9a1',x-1,y,8,7);
  box(c,'#9b795a',x+1,y+3,4,1);
  stroke(c,'#f7edd1',2,x-25,y-7,x-13,y-28,x+14,y-28,x+28,y-7);
  box(c,'#eaaa71',LIP-cx-2,ramp(LIP)-cy-3,5,4);
}
export function skierPose(s){
  const airborne=s.phase==='air', crouch=s.knee;
  const pitch=s.phase==='fallen'?s.roll:s.skiAngle, co=Math.cos(pitch),si=Math.sin(pitch);
  const rotate=(x,y)=>[x*co-y*si,x*si+y*co];
  const stagger=s.phase==='glide'?s.telemark:airborne?s.preLand*.65:0;
  const back=rotate(-6*stagger,-1.7), front=rotate(5*stagger,-.9);
  // Pelvis translates independently of the skis; shoulders follow the forward
  // lean, not ski pitch. In glide the rear knee remains bent in telemark.
  const extension=airborne?(5.8+Math.sin(s.body)*5.2)*(1-.68*s.preLand)*(1-.53*crouch):0;
  const hip=[2+s.fore*5.7-crouch*2+extension,-16+s.low*4.4+crouch*4.7+(airborne?extension*.35:0)];
  const length=13.8;
  const shoulder=[hip[0]+Math.sin(s.body)*length,hip[1]-Math.cos(s.body)*length];
  const head=[shoulder[0]+2.9+Math.sin(s.body)*2.7,shoulder[1]-4.1];
  const knee=(ankle,near)=>[mix(hip[0],ankle[0],.48)+(airborne?1.2:2)+crouch*(near?6:4),mix(hip[1],ankle[1],.54)-.5+(near?0:-1)];
  const elbow=[shoulder[0]-(airborne?6:4.7),shoulder[1]+(airborne?3.7:4.4)];
  const hand=[elbow[0]-(airborne?6.6:5),elbow[1]+(airborne?1.8+crouch*2:2.5)];
  return {pitch,hip,shoulder,head,back,front,kneeA:knee(back,false),kneeB:knee(front,true),
    elbow,hand,stagger,rotate,spread:airborne?s.spread:0};
}
function athlete(c,x,y,s){
  c.save();
  c.translate(Math.round(x),Math.round(y));
  if(s.phase==='fallen')c.rotate(s.roll*.66);
  c.scale(SKIER_SCALE,SKIER_SCALE);
  const p=skierPose(s),{hip,shoulder,head,back,front,elbow,hand}=p;
  const skew=p.spread*7.7;
  const ski=(color,shine,offset,q)=>{
    const a=p.rotate(-22+offset,q*.15),b=p.rotate(23+offset,-q*.47),d=p.rotate(27+offset,-q*.64-2);
    stroke(c,'#253847',4,...a,...b,...d);
    stroke(c,color,2,...a,...b,...d);
    const h=p.rotate(1+offset,-q*.14-1.3);
    stroke(c,shine,1,...h,...b);
  };
  ski('#50748d','#a9d8da',-p.stagger*7,skew);
  stroke(c,'#222b44',5,...back,...p.kneeA,hip[0]-1,hip[1]);
  stroke(c,'#42617c',2,...back,...p.kneeA,hip[0]-1,hip[1]);
  ski('#ebae50','#fff2c3',p.stagger*5,-skew);
  stroke(c,'#2c3447',4,...p.rotate(5*p.stagger-4,-2),...p.rotate(5*p.stagger+4,-2.5));
  stroke(c,'#22334d',5,...front,...p.kneeB,...hip);
  stroke(c,'#617c9b',2,front[0],front[1]-1,...p.kneeB,...hip);
  stroke(c,'#43283d',6,...hip,...shoulder);
  stroke(c,'#dc6451',4,hip[0],hip[1]-1,shoulder[0],shoulder[1]-1);
  stroke(c,'#f8af74',1,hip[0]+1,hip[1]-2,shoulder[0]-1,shoulder[1]-3);
  stroke(c,'#9b3c44',3,...shoulder,...elbow,...hand);
  stroke(c,'#ee835e',1,shoulder[0],shoulder[1]-.8,elbow[0],elbow[1]-.7);
  box(c,'#26384d',hand[0]-1.5,hand[1]-1,3,2);
  box(c,'#313b50',head[0]-2,head[1]-2,8,6);
  box(c,'#e5b197',head[0]+2,head[1]+1,5,3);
  box(c,'#ffd688',head[0]-2,head[1]-3.2,7,2);
  box(c,'#a4d8db',head[0]+3,head[1]-1,4,1.3);
  c.restore();
}
function windLayer(c,s) {
  for(let n=0;n<28;n++){
    const speed=16+Math.abs(s.wind)*.97+(n%5)*7,scale=.24+n%4*.19;
    const x=mod(n*81+rand(n+288)*W-s.windScroll*(.5+scale)-s.cameraX*scale,W+56)-28;
    const y=mod(n*49+rand(n+89)*H+s.t*(n%4-1.6)*2.1-s.cameraY*scale,H+11)-5;
    const wide=Math.round(2+speed*.14*scale);
    if(y<terrain(x+s.cameraX)-s.cameraY+3)
      stroke(c,n%5===0?'#dce2e0':n%4===1?'#abbfca':'#b8c8d0',1,x,y,x+wide,y+(n%3===0?2:0));
  }
}
function makeState(t=0) {
  return {x:START,y:ramp(START),vx:24,vy:0,phase:'ramp',body:.55,fore:0,low:0,skiAngle:.32,knee:.31,spread:.30,roll:0,
    preLand:0,telemark:0,landingAngle:0,landingImpact:0,
    cameraX: START-80,cameraY:-1,t,wind:windAt(START,t),windScroll:0,airSpeed:0,lift:0,drag:0,
    from:LIP,distance:null,runout:0,trail:[],spray:[],tracks:[],lastTrail:0,lastSnow:0};
}
function create(){
  const s=makeState();
  const pop=(n)=> {
    for(let i=0;i<n;i++)s.spray.push({x:s.x+rand(i*7+s.t)*12-6,y:s.y-1,
      vx:-(11+rand(i*9+s.t+1)*51),vy:-13-rand(i+s.t+2)*44,life:.25+rand(i*4+s.t)*.67});
  };
  return {
    state:s,
    status:()=>s.distance===null?'':`${s.distance.toFixed(1)} m · ${s.phase==='fallen'?'Atterraggio duro':'Atterraggio pulito'} · ✕ Riprova`,
    sensation:()=>s.phase==='air'?clamp((s.airSpeed-45)/124,.19,1):clamp(s.vx/320,0,.32),
    step(dt,i){
      s.t+=dt;s.wind=windAt(s.x,s.t);s.windScroll+=s.wind*1.35*dt;
      const fore=clamp(i.x,-1,1), low=clamp(i.y,-1,1), damp=clamp(i.r2,0,1);
      s.fore=chase(s.fore,fore,8,dt);s.low=chase(s.low,low,8.5,dt);
      const flex=clamp(.17+.37*low+.48*damp,0,1);
      s.knee=chase(s.knee,flex,s.phase==='air'?8:12,dt);
      if(s.phase==='ramp') {
        s.x+=s.vx*dt;s.y=ramp(Math.min(s.x,LIP));
        s.vx+=dt*(17+22*s.knee+18*grade(ramp,s.x)-4*Math.max(0,-fore));
        s.body=chase(s.body,.61+.43*s.fore+.26*s.knee,8,dt);
        s.skiAngle=Math.atan(grade(ramp,Math.min(s.x,LIP)));
        if((i.ap&&s.x>LIP-38)||s.x>=LIP){
          s.from=s.x;
          const timing=clamp(1-Math.abs(LIP-s.x)/44,.22,1);
          s.vy=-22-(i.ap?28*timing:11)-14*s.knee;
          s.phase='air';s.spread=.21;
          pop(9);
        }
      } else if(s.phase==='air'){
        const gap=terrain(s.x)-s.y;
        s.preLand=chase(s.preLand,s.vy>10?clamp((50-gap)/50,0,1):0,9,dt);
        // Left stick sets body pose; right stick is the skis alone (pitch + V).
        s.body=chase(s.body,clamp(1.02+s.fore*.61-.23*s.preLand+.20*s.low,.17,1.59),6.1,dt);
        s.skiAngle=chase(s.skiAngle,clamp(.06+i.ry*.75,-.67,.82),9,dt);
        s.spread=chase(s.spread,clamp(.43+i.rx*.54,0,1),8.1,dt);
        s.airSpeed=s.vx+s.wind;
        const alpha=-s.skiAngle+Math.atan2(s.vy,s.airSpeed);
        const attached=clamp(1-Math.abs(alpha-.09)*1.06,.20,1);
        const line=clamp(1-Math.abs(s.body-1.14)*.72,.47,1);
        const slope=grade(terrain,s.x);
        const pitchError=Math.abs(s.skiAngle-Math.atan(slope));
        const goodPitch=clamp(1-pitchError*2.1,0,1);
        const groundCushion=gap<70?clamp((70-gap)/70,0,1)*(9+32*goodPitch):0;
        const efficiency=attached*line*(1-.23*s.knee);
        const load=clamp((s.airSpeed/128)**2,0,1.5);
        s.lift=Math.min(96,load*(28+s.spread*36)*efficiency+groundCushion);
        s.drag=load*(3+s.spread*4.3+11*(1-attached)+6*(1-line));
        s.vx=Math.max(42,s.vx-s.drag*dt);
        // An aligned approach can bleed vertical speed near the snow. It
        // does not snap the skis to the slope, and cannot rescue a dive.
        const alignment=clamp(1-pitchError/.32,0,1);
        const cushion=clamp((121-gap)/121,0,1)*alignment*(.66+.34*s.preLand);
        const descent=Math.max(0,s.vy-s.vx*slope-21);
        s.vy+=(G-s.lift-s.vy*Math.abs(s.vy)*.0030-descent*4.4*cushion)*dt;
        s.x+=s.vx*dt;s.y+=s.vy*dt;
        if(s.t-s.lastTrail>.043) {
          s.lastTrail=s.t;
          s.trail.push({x:s.x-15*SKIER_SCALE,y:s.y-1+Math.sin(s.t*17)*3,t:s.t,wind:s.wind,spread:s.spread});
        }
        if(s.y>=terrain(s.x)){
          s.y=terrain(s.x);s.distance=Math.max(0,s.x-LIP)*.29;
          const slope=grade(terrain,s.x);
          const angle=Math.atan(slope);
          const impact=Math.max(0,(s.vy-s.vx*slope)/Math.hypot(1,slope));
          const error=Math.abs(s.skiAngle-angle);
          const absorption=clamp(s.knee*.78+Math.max(0,s.low)*.35,0,1);
          const clean=impact<42+absorption*30&&error<.25&&s.spread<.62&&s.body>.39;
          s.landingAngle=error;s.landingImpact=impact;
          s.phase=clean?'glide':'fallen';s.roll=s.skiAngle;s.runout=0;
          s.telemark=clean?.57+absorption*.43:0;
          s.vx*=clean?clamp(.98-impact*.0026,.76,.98):.56;
          s.tracks.push({x:s.x,t:s.t});
          pop(clean?10:29);
        }
      } else {
        s.runout+=dt;
        if(s.phase==='fallen')s.vx=chase(s.vx,0,3.8,dt);
        else s.vx=Math.max(0,s.vx+dt*(Math.max(0,grade(terrain,s.x))*13-5-s.vx*.29-18*Math.max(0,-s.fore)));
        s.x+=s.vx*dt;s.y=terrain(s.x);
        s.skiAngle=chase(s.skiAngle,Math.atan(grade(terrain,s.x)),19,dt);
        s.spread=0;s.telemark=chase(s.telemark,0,1.9,dt);
        s.knee=chase(s.knee,s.phase==='glide'?clamp(.33+s.telemark*.45+s.low*.35,.05,.92):.68,9,dt);
        s.body=chase(s.body,.43+s.fore*.36+s.knee*.28,6,dt);
        s.roll=chase(s.roll,s.phase==='fallen'?1.91:s.skiAngle,5.1,dt);
        if(s.phase==='glide'&&s.vx>5&&s.t-s.lastSnow>.085){
          s.lastSnow=s.t;s.tracks.push({x:s.x,t:s.t});
          if(s.vx>26&&s.runout<3)pop(2);
        }
        if(s.runout>.28&&i.ap){Object.assign(s,makeState(s.t));return;}
      }
      while(s.tracks.length&&s.t-s.tracks[0].t>5)s.tracks.shift();
      while(s.trail.length&&s.t-s.trail[0].t>1.18)s.trail.shift();
      for(const f of s.spray){f.x+=f.vx*dt;f.y+=f.vy*dt;f.vy+=147*dt;f.life-=dt;}
      s.spray=s.spray.filter(f=>f.life>0&&f.y<terrain(f.x)+5);
      s.cameraX=chase(s.cameraX,s.x-(s.phase==='ramp'?100:111),4.8,dt);
      s.cameraY=chase(s.cameraY,Math.max(-18,s.y-(s.phase==='air'?101:116)),3.45,dt);
    },
    draw(c){
      const cx=Math.round(s.cameraX),cy=Math.round(s.cameraY);
      airLayer(c,cx,cy,s.t,s.wind);terrainLayer(c,cx,cy,s.t);
      for(let j=1;j<s.tracks.length;j++){
        const a=s.tracks[j-1],b=s.tracks[j];
        const py=terrain(a.x)-cy, by=terrain(b.x)-cy;
        const alpha=.63*(1-clamp((s.t-a.t)/5,0,1));
        c.globalAlpha=alpha;
        stroke(c,'#516f87',1,a.x-cx,py+1,b.x-cx,by+1);
        stroke(c,'#8ba4b5',1,a.x-cx-1,py+4,b.x-cx-1,by+4);
      }
      c.globalAlpha=1;
      if(cx<LIP+11){
        scaffold(c,cx,cy);
        // Visible from the starting hut: near, middle and lip stations.
        for(const wx of rampWindsocks) windsock(c,wx,ramp(wx),cx,cy,s.t);
      }
      const ux=s.x-cx,uy=s.y-cy;
      if(s.phase==='air'){
        const sy=terrain(s.x+6)-cy;
        const gap=clamp(sy-uy,0,140);
        c.globalAlpha=clamp(.55-gap*.003,.13,.55);
        box(c,'#617e93',ux-11*SKIER_SCALE,sy+2,(19-gap*.065)*SKIER_SCALE,2);
        c.globalAlpha=1;
      }
      for(let j=1;j<s.trail.length;j++){
        const a=s.trail[j-1],b=s.trail[j],age=s.t-b.t;
        if(age>1.14)continue;
        const shift=(s.t-a.t)*a.wind*.51,shift2=age*b.wind*.51;
        const u=(s.t-a.t)*(4+3*a.spread), k=age*(4+3*b.spread);
        c.globalAlpha=clamp(.48-age*.32,0,.48);
        stroke(c,'#f3eedc',1,a.x-cx-shift,a.y-cy-u,b.x-cx-shift2,b.y-cy-k);
        stroke(c,'#c7e3e5',1,a.x-cx-shift,a.y-cy+u+4*a.spread,b.x-cx-shift2,b.y-cy+k+4*b.spread);
      }
      c.globalAlpha=1;
      for(const f of s.spray)box(c,f.life>.32?'#f8f2de':'#cee0e3',f.x-cx,f.y-cy,2,f.life>.31?2:1);
      athlete(c,ux,uy,s);
      windLayer(c,s);
      const near=Math.floor(cx/84)-1;
      for(let n=near;n<near+7;n++){
        const wx=n*84+rand(n+873)*25,x=wx-cx,py=terrain(wx)-cy+50;
        if(x>ux-27&&x<ux+33)continue;
        fir(c,x,py,28+rand(n+44)*26,'#405c73','#587690','#c4d2d7');
      }
    },
  };
}
export const jump={
  id:'trampolino',title:'Trampolino',
  description:'Una lunga rincorsa sopra la valle. Distendi il corpo in avanti, poi abbassa gli sci verso il pendio per toccare la neve e scivolare.',
  controls:'✕ Stacco / Riprova · LS Corpo avanti/indietro e su/giù · RS ↕ Inclina / ↔ V degli sci · R2 Assorbi',
  create,
};
