const W=384,H=216,TAU=Math.PI*2;
const G=113,START=-14,CURVE=157,LIP=214;
export const SKIER_SCALE=.74;
const HUT=START-10;
export const rampWindsocks=[START+24,112,LIP];
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v)), mix=(a,b,t)=>a+(b-a)*t;
const chase=(a,b,k,t)=>mix(a,b,1-Math.exp(-k*t));
const mod=(a,b)=>((a%b)+b)%b;
const rand=n=>mod(Math.sin(n*48.327+2.519)*49979.046,1);
const terrain=x=>x<50?128+x*.40:x<151?148+(x-50)*.43:x<260?191.43+(x-151)*.23:x<760?216.5+(x-260)*.66:x<900?546.5+(x-760)*.24:580.1;
const ramp=x=>x<CURVE?61+(x-START)*(129.32-61)/(CURVE-START):129.32+17*Math.sin((x-CURVE)/(LIP-CURVE)*Math.PI/2);
const grade=(fn,x)=>(fn(x+1)-fn(x-1))*.5;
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
  for(let i=0;i<16;i++){
    const wx=249+i*37, x=wx-cx,y=terrain(wx)-cy;
    if(x< -18||x>W+18)continue;
    stroke(c,'#537489',2,x,y,x,y-14);
    box(c,i%4?'#d86f55':'#f3cc81',x-4,y-15,9,6);
    box(c,'#ffecb9',x-2,y-13,4,1);
    if(i%2===0)stroke(c,'#687f9b',1,x+1,y,x+8,y+5);
  }
  for(const wx of [284,420,556,692,820]) windsock(c,wx,terrain(wx),cx,cy,t);
}
function scaffold(c,cx,cy){
  for(let wx=HUT-18;wx<LIP;wx+=17){
    const x=wx-cx,y=ramp(wx)-cy,f=terrain(wx)-cy;
    stroke(c,'#40556e',3,x,y+3,x,f);
    stroke(c,'#7796a7',1,x+1,y+4,x+1,f-4);
    if(wx<LIP-26)stroke(c,'#63798e',2,x,y+13,x+17,f+5);
    stroke(c,'#587589',1,x,y-12,x,y+2);
  }
  for(let wx=HUT-24;wx<LIP;wx+=3){
    const end=Math.min(LIP,wx+3),x=wx-cx,p=end-cx,y=ramp(wx)-cy,q=ramp(end)-cy;
    stroke(c,'#3f5b73',4,x,y+4,p,q+4);
    stroke(c,'#fbedd5',2,x,y,p,q);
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
function athlete(c,x,y,s){
  c.save();
  c.translate(Math.round(x),Math.round(y));
  c.rotate(s.phase==='fallen'?s.roll:s.skiAngle);
  c.scale(SKIER_SCALE,SKIER_SCALE);
  const fly=s.phase==='air', extension=fly?1-s.knee*.76:0;
  const spread=fly?s.spread:0, feet=3+s.knee*6, cx=-4+s.knee*9;
  const ankleA=feet-spread*3,ankleB=feet+spread*3;
  const tele=s.phase==='glide'?s.knee*10:0;
  stroke(c,'#344e68',2,-19+tele,1-spread*7,12+tele,-spread*2,17+tele,spread*2-2);
  stroke(c,'#58768e',1,-18+tele,1-spread*7,-7+tele,1-spread*5,12+tele,-spread*2);
  stroke(c,'#eeaa58',2,-21-tele*.65,2+spread*7,15-tele*.65,1+spread*4,20-tele*.65,-1+spread*4);
  stroke(c,'#fff0bb',1,5-tele*.65,1+spread*5,15-tele*.65,1+spread*3);
  const hitch=clamp((s.body-s.skiAngle)*13,-9,10);
  const hipX=-2+s.knee*3,hipY=-12+s.knee*6+Math.sin(s.bank)*2;
  const shoulderX=cx+9+extension*9,shoulderY=hipY-9+extension*6+hitch*.68;
  stroke(c,'#173857',3,ankleA+tele,-2-spread*4,ankleA-4+s.knee*8,-7,hipX-3,hipY+1);
  stroke(c,'#355980',4,ankleB-tele*.65,1+spread*4,ankleB-4+s.knee*8,-5,hipX,hipY);
  stroke(c,'#522e47',6,hipX-1,hipY,shoulderX,shoulderY);
  stroke(c,'#db685c',4,hipX+1,hipY-1,shoulderX,shoulderY-1);
  stroke(c,'#f9b784',1,hipX+1,hipY-2,shoulderX-1,shoulderY-3);
  const handX=shoulderX-(fly?9:4)+s.knee*4,handY=shoulderY+5;
  stroke(c,'#a64350',3,shoulderX,shoulderY,handX,handY);
  box(c,'#263a52',handX-1,handY-1,3,2);
  box(c,'#273b54',shoulderX+2,shoulderY-6,7,5);
  box(c,'#f7d3a5',shoulderX+4,shoulderY-3,5,3);
  box(c,'#ffd688',shoulderX+2,shoulderY-7,6,2);
  box(c,'#6c8c9f',shoulderX+5,shoulderY-4,4,1);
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
  return {x:START,y:ramp(START),vx:27,vy:0,phase:'ramp',body:.46,skiAngle:.46,knee:.31,spread:.24,bank:0,roll:0,
    cameraX: START-80,cameraY:-1,t,wind:windAt(START,t),windScroll:0,airSpeed:0,lift:0,drag:0,
    from:LIP,distance:null,runout:0,trail:[],spray:[],lastTrail:0};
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
      s.knee=chase(s.knee,clamp(i.r2,0,1),s.phase==='air'?9.5:13,dt);
      if(s.phase==='ramp') {
        s.x+=s.vx*dt;s.y=ramp(Math.min(s.x,LIP));
        s.vx+=dt*(23+29*s.knee-13*Math.abs(i.x)+16*grade(ramp,s.x));
        s.body=chase(s.body,grade(ramp,s.x)+.14*s.knee,8,dt);
        s.skiAngle=Math.atan(grade(ramp,Math.min(s.x,LIP)));
        if((i.ap&&s.x>LIP-38)||s.x>=LIP){
          s.from=s.x;
          const timing=clamp(1-Math.abs(LIP-s.x)/44,.22,1);
          s.vy=-24-(i.ap?30*timing:11)-14*s.knee;
          s.phase='air';s.spread=.21;s.bank=i.x*.19;
          pop(9);
        }
      } else if(s.phase==='air'){
        s.body=chase(s.body,clamp(i.y*.54+.08+i.ry*.28,-.67,.76),4.8,dt);
        s.spread=chase(s.spread,clamp(.42+i.rx*.54,0,1),5.7,dt);
        s.skiAngle=chase(s.skiAngle,clamp(s.body*.43+i.ry*.59-.04,-.66,.71),6,dt);
        s.bank=chase(s.bank,clamp(i.x*.64+.11*Math.sin(s.x*.048+s.t),-.84,.84),4.8,dt);
        s.wind=windAt(s.x,s.t);
        s.airSpeed=s.vx+s.wind;
        const alpha=-s.skiAngle+Math.atan2(s.vy,s.airSpeed);
        const attached=clamp(1-Math.abs(alpha-.10)*.95,.10,1);
        const gap=terrain(s.x)-s.y;
        const groundCushion=gap<37?clamp((37-gap)/37,0,1)*18:0;
        const efficiency=attached*(1-.31*Math.abs(s.bank))*(1-.31*s.knee);
        const load=clamp((s.airSpeed/112)**2,0,1.66);
        s.lift=Math.min(101,load*(28+s.spread*29)*efficiency+groundCushion);
        s.drag=load*(5+s.spread*8+17*(1-attached)+12*Math.abs(s.bank));
        s.vx=Math.max(40,s.vx-s.drag*dt);
        s.vy+=(G-s.lift-s.vy*Math.abs(s.vy)*.0032)*dt;s.x+=s.vx*dt;s.y+=s.vy*dt;
        if(s.t-s.lastTrail>.043) {
          s.lastTrail=s.t;
          s.trail.push({x:s.x-15*SKIER_SCALE,y:s.y-1+Math.sin(s.t*17)*3,t:s.t,wind:s.wind,spread:s.spread});
        }
        if(s.y>=terrain(s.x)){
          s.y=terrain(s.x);s.distance=Math.max(0,s.x-LIP)*.29;
          const groundAngle=Math.atan(grade(terrain,s.x));
          const impact=s.vy-s.vx*Math.tan(groundAngle);
          const poorEdge=Math.abs(s.skiAngle-groundAngle);
          const clean=impact<76+s.knee*66&&poorEdge<.51&&s.spread<.75&&Math.abs(s.bank)<.58;
          s.phase=clean?'glide':'fallen';s.roll=s.skiAngle;s.runout=0;
          pop(clean?18:32);
        }
      } else {
        s.runout+=dt;s.vx=chase(s.vx,0,s.phase==='fallen'?2.9:1.55,dt);
        s.x+=s.vx*dt;s.y=terrain(s.x);
        s.skiAngle=chase(s.skiAngle,Math.atan(grade(terrain,s.x)),8,dt);
        s.spread=0;s.knee=chase(s.knee,s.phase==='glide'?.83:.68,7.3,dt);
        s.roll=chase(s.roll,s.phase==='fallen'?1.91:s.skiAngle,5.1,dt);
        if(s.runout>.28&&i.ap){Object.assign(s,makeState(s.t));return;}
      }
      while(s.trail.length&&s.t-s.trail[0].t>1.18)s.trail.shift();
      for(const f of s.spray){f.x+=f.vx*dt;f.y+=f.vy*dt;f.vy+=147*dt;f.life-=dt;}
      s.spray=s.spray.filter(f=>f.life>0&&f.y<terrain(f.x)+5);
      s.cameraX=chase(s.cameraX,s.x-(s.phase==='ramp'?100:111),4.8,dt);
      s.cameraY=chase(s.cameraY,Math.max(-18,s.y-(s.phase==='air'?101:116)),3.45,dt);
    },
    draw(c){
      const cx=Math.round(s.cameraX),cy=Math.round(s.cameraY);
      airLayer(c,cx,cy,s.t,s.wind);terrainLayer(c,cx,cy,s.t);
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
        fir(c,x,py,33+rand(n+44)*25,'#4e677a','#648590','#c4d2d7');
      }
    },
  };
}
export const jump={
  id:'trampolino',title:'Trampolino',
  description:'Una rampa lunga sopra la valle. Leggi il vento dalle maniche, apri gli sci in volo e richiudili prima della neve.',
  controls:'✕ Stacco/Riprova · LS Assetto · RS Apri/Inclina sci · R2 Raccogliti/Assorbi',
  create,
};
