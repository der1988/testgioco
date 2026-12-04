const W=384,H=216,G=155,SPRINT_FINISH=880;
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const ease=(v,t,dt,k=10)=>v+(t-v)*(1-Math.exp(-dt*k));
const wrap=v=>Math.atan2(Math.sin(v),Math.cos(v));
const TAU=Math.PI*2;
const src={sky:"#6caabc",haze:"#a7c7bd",pine:"#345858",grass:"#54734c",sand:"#d3a771",rust:"#944d45",rust2:"#a65a4e",rust3:"#b16553",ink:"#202935",shirt:"#e6bf58",skin:"#dc986b",sock:"#e3d8b0"};
function box(c,x,y,w,h,color){if(w<=0||h<=0)return;c.fillStyle=color;c.fillRect(Math.floor(x),Math.floor(y),Math.ceil(w),Math.ceil(h));}
function poly(c,p,color){c.beginPath();c.moveTo(...p[0].map(Math.round));for(const q of p.slice(1))c.lineTo(...q.map(Math.round));c.closePath();c.fillStyle=color;c.fill();}
function line(c,a,b,color,width=2){c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(Math.round(a[0]),Math.round(a[1]));c.lineTo(Math.round(b[0]),Math.round(b[1]));c.stroke();}
function oval(c,x,y,rx,ry,color){c.fillStyle=color;c.beginPath();c.ellipse(Math.round(x),Math.round(y),Math.max(.5,rx),Math.max(.5,ry),0,0,TAU);c.fill();}
function shade(c,x,y,v=0){oval(c,x,y+1,clamp(12-v*.10,3,12),2,"#493c40");}
function scene(c,cam,time,title){
  box(c,0,0,W,H,src.sky);
  for(let i=0;i<5;i++){
    const x=((i*106+29-time*2-cam*.10)%530+530)%530-48;
    const y=20+(i*11)%24;
    box(c,x,y+5,57,4,"#9dc3c3");box(c,x+10,y,34,5,"#b5d1cc");box(c,x+16,y-3,16,3,"#bad5cc");
  }
  for(let i=-1;i<10;i++){
    const x=i*56-((cam*.17)%56),b=67+(i*29+417)%13;
    poly(c,[[x-14,84],[x+14,b],[x+27,b+3],[x+51,84]],src.haze);
  }
  box(c,0,82,W,19,"#485d62");
  for(let j=0;j<3;j++){
    box(c,0,83+j*6,W,1,j===2?"#78908c":"#667a79");
    for(let i=0;i<95;i++) if((i*57+j*89)%9<6){
      const x=((i*5-(cam*.36)%5)%W+W)%W;
      box(c,x,85+j*6,2,2,["#89998c","#bd9c7d","#aab4aa","#716f86","#a89b9c"][(i*11+j*7)%5]);
    }
  }
  box(c,0,103,W,9,src.grass);box(c,0,103,W,2,"#a5a55f");box(c,0,113,W,H-113,src.rust);
  [116,138,160,187,209].forEach((y,i)=>{
    box(c,0,y,W,1,i===2?"#efc68e":"#ca947a");
    if(i<4)box(c,0,y+1,W,(i===1?20:16),i%2?src.rust2:src.rust3);
  });
  const start=Math.floor(cam/27)*27-40;
  for(let i=0;i<19;i++){const x=start+i*27-cam;box(c,x,159,9,1,"#e1a982");box(c,x+3,186,3,1,"#d49678");}
  if(title){const x=277;box(c,x,67,86,16,"#26373d");box(c,x+2,69,82,12,"#5b7569");c.fillStyle="#e0c47e";c.font="bold 8px monospace";c.textAlign="center";c.textBaseline="top";c.fillText(title,x+43,71);}
}
function athlete(c,x,y,o={}){
  const phase=o.phase||0, air=o.air||0, bend=o.bend||0, leg=o.leg||0, power=o.power||0, flip=o.flip||0;
  let hx=0, hy=-19;
  c.save();
  c.translate(Math.round(x),Math.round(y));
  if(flip)c.rotate(flip);
  const a=Math.sin(phase), b=Math.sin(phase+Math.PI);
  const legA=air?8+leg*6:a*(3+power*7);
  const legB=air?-5+leg*5:b*(3+power*7);
  const footA=[legA,air?-3-Math.max(0,leg)*6:-Math.max(0,Math.cos(phase))*power*5];
  const footB=[legB,air?-7+Math.max(0,-leg)*7:-Math.max(0,-Math.cos(phase))*power*5];
  const shoulder=[clamp(bend*5+power*3,-6,9),-29];
  if(o.crouch){hy+=7;shoulder[0]+=5;shoulder[1]+=8;}
  const fore=[shoulder[0]+(air?4:-a*7*power),shoulder[1]+(air?-7:9)];
  const rear=[shoulder[0]+(air?-7:-b*8*power),shoulder[1]+(air?-3:10)];
  const skin=o.skin||src.skin;
  line(c,[hx,hy],[legB*.55-1,(hy+footB[1])*.52+1],"#8d5c58",4);
  line(c,[legB*.55-1,(hy+footB[1])*.52+1],footB,"#ba7d62",3);
  line(c,footB,[footB[0]+5,footB[1]],"#422f3d",3);
  line(c,shoulder,[rear[0]-3,rear[1]-3],"#9c6053",3);
  line(c,[rear[0]-3,rear[1]-3],rear,"#bc7960",2);
  poly(c,[[hx-4,hy+2],[hx+5,hy+2],[shoulder[0]+5,shoulder[1]-1],[shoulder[0]-4,shoulder[1]-2]],o.color||src.shirt);
  box(c,shoulder[0],shoulder[1]+2,4,4,"#eddfb4");
  line(c,[hx-3,hy+1],[hx+4,hy],src.ink,5);
  line(c,[hx+1,hy],[legA*.63+2,(hy+footA[1])*.51],skin,4);
  line(c,[legA*.63+2,(hy+footA[1])*.51],footA,skin,3);
  line(c,footA,[footA[0]+5,footA[1]],o.boot||"#f3da98",3);
  line(c,[shoulder[0]+1,shoulder[1]+1],[fore[0]-1,fore[1]+4],skin,3);
  line(c,[fore[0]-1,fore[1]+4],fore,skin,2);
  box(c,shoulder[0]-1,shoulder[1]-9,8,7,skin);
  box(c,shoulder[0]-2,shoulder[1]-11,9,3,"#332f3b");
  box(c,shoulder[0]-2,shoulder[1]-9,2,4,"#332f3b");box(c,shoulder[0]+4,shoulder[1]-7,1,1,"#57404a");
  c.restore();
}
const fnum=(v,d=1)=>Number(v).toFixed(d).replace(".",",");
function marks(c,s,g,cam){
  if(g==="ostacoli"){
    s.hurdles.forEach((h)=>{
      const x=h.x-cam;if(x<-14||x>W+14)return;
      if(h.hit){line(c,[x-12,G],[x+3,G-3],"#f1cf9f",3);line(c,[x+3,G-3],[x+4,G-14],"#d4b490");}
      else{
        line(c,[x,G],[x,G-20],"#343b46",3);line(c,[x+6,G-5],[x+6,G-25],"#343b46",2);
        line(c,[x-2,G-20],[x+8,G-24],"#eee3b1",4);
        box(c,x+3,G-23,2,3,"#cf8c68");line(c,[x-5,G],[x+4,G],src.ink,2);
      }
    });
  }
  if(g==="lungo"){
    box(c,211-cam,137,123,40,src.sand);box(c,211-cam,138,123,2,"#ebc48b");
    box(c,211-cam,174,123,2,"#ab805b");box(c,205-cam,139,3,36,"#f1dbc0");
    for(let i=0;i<68;i++){
      const x=214+(i*37)%117-cam,y=141+(i*11)%30;
      box(c,x,y,i%3+1,1,i%2?"#c29565":"#e4be83");
    }
    for(const mark of s.imprints){
      poly(c,[[mark-cam-2,G-2],[mark-cam+9,G-4],[mark-cam+5,G+3],[mark-cam-3,G+3]],"#a77a57");
      box(c,mark-cam+1,G-1,4,1,"#90644f");
    }
  }else if(g!=="alto"){
    const finish=g==="100m"?SPRINT_FINISH:367;
    for(let i=0;i<14;i++)box(c,finish-cam,127+i*4,4,4,i%2?"#e9d8b5":"#453c44");
  }
}
function createTrack(g){
  const s={x:22,z:0,v:0,vz:0,run:0,t:0,leg:0,bend:0,lastFoot:0,lastStep:-5,heldL:false,heldR:false,finished:0,finishedResult:"",takeoff:null,imprints:[],hurdles:Array.from({length:6},(_,i)=>({x:77+i*44,hit:false})),faults:0};
  function restart(){s.x=22;s.z=0;s.v=0;s.vz=0;s.run=0;s.lastFoot=0;s.lastStep=-5;s.jumped=-9;s.kneeHigh=false;s.finished=0;s.finishedResult="";s.takeoff=null;s.faults=0;s.hurdles.forEach(h=>h.hit=false);}
  function finish(result){if(!s.finished){s.finished=2.2;s.finishedResult=result;}}
  function step(dt,i){
    s.t+=dt;
    const L=i.l2>.37,R=i.r2>.37;
    const edge=(L&&!s.heldL)?-1:(R&&!s.heldR)?1:0;
    s.heldL=L;s.heldR=R;
    if(s.finished){
      s.finished-=dt;if(s.finished<=0||i.ap)restart();
      return;
    }
    if(edge&&edge!==s.lastFoot&&s.t-s.lastStep>.125&&s.z<1){
      const gap=s.t-s.lastStep,p=edge<0?i.l2:i.r2;
      const cadence=(gap>.55?.67:clamp(1-Math.abs(gap-.28)*1.6,.48,1));
      s.lastFoot=edge;s.lastStep=s.t;
      s.v=Math.min(105,s.v+(13+clamp(p,0,1)*5)*cadence);
    }
    if(s.v>1||s.x>24)s.run+=dt;
    s.v=Math.max(0,s.v-dt*(s.z>0?3:12+s.v*.065));
    s.bend=ease(s.bend,i.rx,dt,12);
    if(g==="ostacoli")s.leg=ease(s.leg,clamp(Math.max(-i.ry,i.rx),0,1),dt,13);
    else if(g==="lungo")s.leg=ease(s.leg,clamp(Math.max(-i.ry,Math.abs(i.rx)),0,1),dt,11);
    const kneeHigh=-i.ry>.69;
    if(g==="ostacoli"&&s.z<=.01&&s.v>18&&(i.ap||(kneeHigh&&!s.kneeHigh))){
      s.vz=55;s.z=.1;s.jumped=s.t;
    }
    s.kneeHigh=kneeHigh;
    if(g==="lungo"&&i.ap&&s.z<=.01&&s.v>18&&s.takeoff===null){s.takeoff=s.x;s.vz=57+s.v*.24;s.z=.1;}
    const before=s.x;s.x+=s.v*dt;
    if(s.z>0||s.vz>0){
      const previousZ=s.z;
      s.vz-=157*dt;s.z=Math.max(0,s.z+s.vz*dt);
      if(s.z===0&&previousZ>0){
        s.vz=0;
        if(g==="lungo"){
          const where=s.x;
          if(where>=211&&where<334){s.imprints.push(where-(s.leg<.35?6:0));if(s.imprints.length>5)s.imprints.shift();}
          if(s.takeoff>207)finish("OLTRE LA PEDANA");
          else if(where<211)finish("PRIMA DELLA SABBIA");
          else finish(fnum(Math.max(0,(where-207-(1-s.leg)*6)/10),2)+" m");
        }
      }
    }
    if(g==="ostacoli"){
      for(const h of s.hurdles){
        if(!h.hit&&before<h.x-4&&s.x>=h.x-4&&(s.z+s.leg*13<17)){
          h.hit=true;s.v*=.60;s.faults++;
        }
      }
    }
    if(g==="lungo"&&s.x>239&&s.z===0)finish("RIPROVA LO STACCO");
    if(g==="100m"&&s.x>=SPRINT_FINISH)finish(fnum(s.run,2)+" s");
    if(g==="ostacoli"&&s.x>=367)finish(fnum(s.run,2)+" s  /  "+s.faults+" urti");
  }
  function draw(c){
    const cam=Math.max(0,s.x-129);
    const name=g==="100m"?"100 METRI":g==="ostacoli"?"OSTACOLI":"SALTO IN LUNGO";
    scene(c,cam,s.t,name);marks(c,s,g,cam);
    const power=clamp(s.v/90,0,1),phase=s.x*.26+(s.lastFoot<0?0:Math.PI);
    if(g==="100m"){
      const shadow=Math.min(SPRINT_FINISH,22+95*Math.max(0,s.run-1.42*(1-Math.exp(-s.run/1.42))))-cam;
      shade(c,shadow,G+29);
      athlete(c,shadow,G+29,{phase:phase+.8,power,color:"#86b0a7",skin:"#b17d69",boot:"#cad7ae"});
    }
    shade(c,s.x-cam,G,s.z);
    const dx=g==="lungo"&&s.finished&&s.imprints.length?clamp(s.x-s.imprints.at(-1),0,9):0;
    athlete(c,s.x-cam-dx,G-s.z,{phase,air:s.z>0,leg:s.leg,bend:s.bend,power,crouch:s.x<25&&s.v<7||g==="lungo"&&s.finished>0});
  }
  return {state:s,step,draw,status:()=>s.finished?s.finishedResult:""};
}

function createHigh(){
  const s={x:65,y:174,z:0,vx:0,vy:0,vz:0,motion:0,bend:0,feet:0,t:0,bar:0,fell:false,done:0,attempt:false,rise:0,direction:1,crossed:false,result:""};
  const barrier=248,yg=130,height=57;
  function reset(){
    Object.assign(s,{x:65,y:174,z:0,vx:0,vy:0,vz:0,motion:0,bend:0,feet:0,bar:0,fell:false,done:0,attempt:false,rise:0,direction:1,crossed:false,result:""});
  }
  function step(dt,i){
    s.t+=dt;
    if(s.done>0){s.done-=dt;s.bar+=s.fell?dt*49:0;if(s.done<=0||i.ap)reset();return;}
    s.bend=ease(s.bend,i.rx,dt,10);s.feet=ease(s.feet,Math.max(0,-i.ry),dt,10);
    if(!s.attempt){
      const vx=i.x*88,vy=i.y*50;
      s.vx=ease(s.vx,vx,dt,5);s.vy=ease(s.vy,vy,dt,5);if(Math.abs(s.vx)>6)s.direction=Math.sign(s.vx);
      if(i.ap&&(Math.hypot(s.vx,s.vy)>24||s.x>174&&s.x<barrier)){
        s.attempt=true;s.rise=clamp(Math.abs(s.vy)/35,0,1);
        s.vz=115+(Math.hypot(s.vx,s.vy)*.38)+s.rise*9;
        if(Math.abs(s.vx)<13)s.vx=29;
        s.z=.1;
      }
    }
    const before=s.x;s.x=clamp(s.x+s.vx*dt,31,353);s.y=clamp(s.y+s.vy*dt,105,182);
    s.motion+=Math.hypot(s.vx,s.vy)*dt*.27;
    if(s.attempt){
      s.vz-=178*dt;s.z=Math.max(0,s.z+s.vz*dt);
      if(before<barrier-3&&s.x>=barrier-3&&Math.abs(s.y-yg)<29){
        s.crossed=true;
        const clearance=s.z+4+s.bend*11+s.feet*10-Math.abs(s.y-yg)*.13;
        if(clearance<height){s.fell=true;s.bar=2;}
      }
      if(s.fell)s.bar+=dt*35;
      if(s.z===0){s.result=s.crossed?(s.fell?"ASTICELLA TOCCATA":"ASTICELLA SUPERATA"):"RIPROVA LA RINCORSA";s.done=2.2;}
    }else if(before<barrier&&s.x>=barrier&&Math.abs(s.y-yg)<26){
      s.x=barrier-.5;s.vx=0;
    }
  }
  function draw(c){
    scene(c,0,s.t,"SALTO IN ALTO");
    poly(c,[[13,123],[199,110],[269,109],[253,180],[47,200]],"#a96053");
    for(let i=0;i<5;i++){
      const x=83+i*32;
      line(c,[x,176-i*4],[x+15,174-i*4],"#ca947a",1);
    }
    poly(c,[[246,105],[321,105],[344,151],[258,151]],"#77a7ae");
    poly(c,[[258,150],[344,150],[344,161],[258,161]],"#466774");
    line(c,[255,125],[331,125],"#5c8d99",1);line(c,[284,106],[304,151],"#b8c5af",1);
    const support=(x,y)=>{line(c,[x-4,y],[x+6,y],"#3b434e",3);line(c,[x,y],[x,y-height-6],"#e0c08e",3);box(c,x-2,y-height+1,6,2,"#f1cb85");};
    support(barrier-14,108);
    const ba=[barrier-14,108-height+s.bar],bb=[barrier+12,153-height+s.bar*1.35];
    if(s.x<barrier){line(c,ba,bb,"#f0ebbb",2);line(c,[ba[0]+7,ba[1]+13],[ba[0]+10,ba[1]+18],"#bb6454",2);}
    shade(c,s.x,s.y,s.z);
    const power=clamp(Math.hypot(s.vx,s.vy)/78,0,1);
    athlete(c,s.x,s.y-s.z,{phase:s.motion,power,air:s.attempt&&s.z>0,leg:s.feet,bend:s.bend,flip:s.z>0?s.bend*.83:0,color:"#81b8a7",crouch:s.done>0&&s.x>barrier});
    if(s.x>=barrier){line(c,ba,bb,"#f0ebbb",2);line(c,[ba[0]+7,ba[1]+13],[ba[0]+10,ba[1]+18],"#bb6454",2);}
    support(barrier+12,153);
  }
  return {state:s,step,draw,status:()=>s.done?s.result:""};
}
function field(c,cam,t){
  scene(c,cam,t,"LANCI");
  box(c,0,105,W,111,"#617956");
  for(let i=0;i<8;i++)box(c,0,108+i*15,W,7,i%2?"#627e56":"#6c8558");
  for(let i=0;i<170;i++){
    const x=((i*43-(cam*.74))%401+401)%401-5,y=109+((i*71)%103);
    box(c,x,y,1+i%3,1,i%3?"#8b965f":"#51684f");
  }
  for(let i=0;i<8;i++){
    const x=106+i*60-cam;
    line(c,[x,167],[x+3,151],"#97a46c",1);
  }
  line(c,[95-cam,154],[710-cam,114],"#c6c28a",1);line(c,[95-cam,154],[710-cam,204],"#c6c28a",1);
}
function createHammer(){
  const s={t:0,angle:-Math.PI*.83,rate:0,prev:null,grip:false,flight:null,trail:[],landmarks:[],result:"",done:0,range:0};
  const cx=93,cy=150,radius=29;
  function reset(){Object.assign(s,{angle:-Math.PI*.83,rate:0,prev:null,grip:false,flight:null,trail:[],result:"",done:0,range:0});}
  function step(dt,i){
    s.t+=dt;
    if(s.done>0){s.done-=dt;if(s.done<=0||i.ap)reset();return;}
    if(s.flight){
      const f=s.flight;f.x+=f.vx*dt;f.y+=f.vy*dt;f.z+=f.vz*dt;f.vz-=127*dt;
      if(f.z<=0){
        f.z=0;
        const direction=Math.atan2(f.y-cy,f.x-cx);
        s.range=Math.hypot(f.x-cx,(f.y-cy)*1.5)/6;
        s.result=Math.abs(direction)<.20?fnum(s.range,2)+" m":"FUORI SETTORE";
        s.landmarks.push({x:f.x,y:f.y});if(s.landmarks.length>6)s.landmarks.shift();s.done=2.0;
      }
      return;
    }
    const g=i.r2>.30, rad=Math.hypot(i.rx,i.ry);
    const a=rad>.42?Math.atan2(i.ry,i.rx):null;
    let torque=0;
    if(a!==null&&s.prev!==null&&g){
      const d=wrap(a-s.prev);
      torque=clamp(d/Math.max(.008,dt),-17,17);
    }
    s.prev=a;
    if(g)s.rate=ease(s.rate,torque*1.36,dt,torque?2.45:.90);
    else s.rate*=Math.exp(-dt*2);
    s.angle=wrap(s.angle+s.rate*dt);
    if(g&&Math.abs(s.rate)>.5){
      s.trail.unshift(s.angle);if(s.trail.length>8)s.trail.pop();
    }
    if(!g&&s.grip&&Math.abs(s.rate)>1.65){
      const A=s.angle;
      s.flight={x:cx+Math.cos(A)*radius,y:cy+Math.sin(A)*radius*.48,z:11,vx:-Math.sin(A)*s.rate*radius,vy:Math.cos(A)*s.rate*radius*.48,vz:52+Math.abs(s.rate)*3};
    }
    s.grip=g;
  }
  function draw(c){
    const f=s.flight,cam=f?Math.max(-185,Math.min(700,f.x-170)):0;
    field(c,cam,s.t);
    const px=cx-cam;
    oval(c,px,cy,34,13,"#b8a880");oval(c,px,cy,31,11,"#777c72");
    for(const m of s.landmarks){oval(c,m.x-cam,m.y,4,2,"#3b5846");box(c,m.x-cam,m.y-1,2,2,"#caaf6f");}
    line(c,[px-24,cy+6],[px+10,cy+9],"#c5b88d",1);
    const bend=.8*Math.cos(s.angle),power=Math.min(1,Math.abs(s.rate)/8);
    athlete(c,px,cy,{phase:s.angle*2,power,bend,color:"#e2a56d"});
    if(!f){
      for(const [j,A] of s.trail.entries())if(j>0)box(c,px+Math.cos(A)*radius,cy+Math.sin(A)*radius*.48-10,2,1,j<4?"#b4b79c":"#858f6e");
      const hx=px+Math.cos(s.angle)*radius,hy=cy+Math.sin(s.angle)*radius*.48-10;
      line(c,[px,cy-24],[hx,hy],"#ded5b4",1);oval(c,hx,hy,3,3,"#2e3645");box(c,hx-2,hy-2,2,1,"#a4a9a2");
    }else{
      oval(c,f.x-cam,f.y,Math.max(1,4-f.z*.037),1.2,"#3e5a48");
      oval(c,f.x-cam,f.y-f.z,3,3,"#252f3b");box(c,f.x-cam-2,f.y-f.z-2,2,1,"#aeb4a3");
    }
  }
  return {state:s,step,draw,status:()=>s.result};
}
function createJavelin(){
  const s={x:18,v:0,angle:-.35,direction:0,prev:0,t:0,lastPush:-9,grip:false,flight:null,landmarks:[],result:"",done:0};
  const base=156,take=177;
  function reset(){Object.assign(s,{x:18,v:0,angle:-.35,direction:0,prev:0,lastPush:-9,grip:false,flight:null,result:"",done:0});}
  function step(dt,i){
    s.t+=dt;
    if(s.done>0){s.done-=dt;if(s.done<=0||i.ap)reset();return;}
    if(s.flight){
      const f=s.flight;
      f.x+=f.vx*dt;f.y+=f.vy*dt;f.z+=f.vz*dt;f.vz-=98*dt;
      f.vx*=Math.exp(-dt*(.20+Math.abs(f.a-Math.atan2(-f.vz,f.vx))*.20));
      f.a=ease(f.a,Math.atan2(-f.vz,f.vx),dt,3);
      if(f.z<=0){f.z=0;s.landmarks.push({...f});if(s.landmarks.length>5)s.landmarks.shift();s.done=2.2;s.result=f.x<take?"CADUTA CORTA":fnum((f.x-take)/5,2)+" m";}
      return;
    }
    const dir=Math.abs(i.x)>.33?Math.sign(i.x):Math.abs(i.y)>.33?Math.sign(-i.y):0;
    if(dir&&s.prev!==dir&&s.direction!==dir&&s.t-s.lastPush>.15){
      const gap=s.t-s.lastPush;
      s.v=Math.min(90,s.v+14+9*clamp(1-Math.abs(gap-.29),0,1));s.lastPush=s.t;s.direction=dir;
    }
    s.prev=dir;
    s.v=Math.max(0,s.v-dt*(14+s.v*.08));
    s.x+=dt*s.v;
    s.angle=ease(s.angle,-.34+i.ry*.58,dt,11);
    const grip=i.r2>.30;
    if(s.x>=take){s.x=take-1;s.result="OLTRE LA LINEA";s.done=2.2;return;}
    if(s.grip&&!grip){
      const impulse=Math.min(125,s.v*.94+27);
      s.flight={x:s.x+5,y:base,z:25,a:s.angle,vx:impulse*Math.cos(s.angle),vy:i.rx*14,vz:-impulse*Math.sin(s.angle)};
    }
    s.grip=grip;
  }
  function spear(c,x,y,a,shadow=false){
    const l=17,dx=Math.cos(a),dy=Math.sin(a);
    line(c,[x-dx*l*.45,y-dy*l*.45],[x+dx*l*.55,y+dy*l*.55],shadow?"#624d4b":"#ebc988",shadow?1:2);
    if(!shadow)line(c,[x+dx*l*.26,y+dy*l*.26],[x+dx*l*.65,y+dy*l*.65],"#eedac3",1);
  }
  function draw(c){
    const cam=s.flight?Math.max(0,s.flight.x-173):Math.max(0,s.x-140);
    field(c,cam,s.t);
    box(c,0,137,Math.max(0,take-cam),37,"#a76353");box(c,0,139,Math.max(0,take-cam),1,"#c79575");
    box(c,take-cam-2,138,3,37,"#eee0aa");
    for(const f of s.landmarks)spear(c,f.x-cam,f.y-5,1.08);
    shade(c,s.x-cam,base);
    athlete(c,s.x-cam,base,{phase:s.x*.31,power:s.flight||s.done?0:Math.min(1,s.v/70),bend:s.grip?-.4:0,color:"#d28c80"});
    if(!s.flight)spear(c,s.x-cam+1,base-29,s.angle);
    else{
      const f=s.flight;
      oval(c,f.x-cam,f.y+1,Math.max(2,8-f.z/12),1.3,"#486248");
      spear(c,f.x-cam,f.y-f.z-1,f.a);
    }
  }
  return {state:s,step,draw,status:()=>s.result};
}

export const track=[
  {id:"100m",title:"100 metri",description:"Trova la cadenza tra spinta e recupero; qui le gambe sono due grilletti.",controls:"L2 / R2  Gambe alternate",create:()=>createTrack("100m")},
  {id:"ostacoli",title:"110 metri ostacoli",description:"Passa giusto sopra la traversa e cerca il ritmo al primo appoggio.",controls:"L2 / R2  Corsa   ·   Stick DX ↑  Ginocchio   ·   ✕  Stacco",create:()=>createTrack("ostacoli")},
  {id:"salto-lungo",title:"Salto in lungo",description:"Portati dietro la velocità della rincorsa; la sabbia ricorda dove sei atterrato.",controls:"L2 / R2  Corsa   ·   ✕  Stacco   ·   Stick DX ↑  Gambe avanti",create:()=>createTrack("lungo")},
  {id:"salto-alto",title:"Salto in alto",description:"Disegna una rincorsa curva, poi passa sopra l'asticella con busto e piedi.",controls:"Stick SX  Rincorsa   ·   ✕  Stacco   ·   Stick DX →  Busto / ↑  Piedi",create:createHigh},
  {id:"martello",title:"Lancio del martello",description:"Accompagna l'inerzia del peso finché il cerchio diventa una traiettoria.",controls:"R2  Presa   ·   Stick DX ↻  Rotazione   ·   Molla R2  Lancio",create:createHammer},
  {id:"giavellotto",title:"Lancio del giavellotto",description:"Rincorsa, orientamento e rilascio del giavellotto virtuale. Leggi il lancio dal suo volo.",controls:"Stick SX ← →  Passi   ·   Stick DX  Assetto   ·   Tieni e molla R2  Lancio",create:createJavelin},
];
