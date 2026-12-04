const W=384,H=216,TAU=Math.PI*2;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const unit=v=>clamp(Number(v)||0,0,1);
const lerp=(a,b,t)=>a+(b-a)*t;
const ease=(a,b,k,dt)=>b+(a-b)*Math.exp(-k*dt);
const mod=(a,b)=>(a%b+b)%b;
const signed=(a,b,period)=>mod(a-b+period*.5,period)-period*.5;
const angleDiff=(a,b)=>signed(a,b,TAU);
const noise=n=>mod(Math.sin(n*89.341+18.13)*15731.743,1);
const snap=x=>Math.round(x);
function box(c,x,y,w,h,fill){
  c.fillStyle=fill;c.fillRect(snap(x),snap(y),Math.max(1,snap(w)),Math.max(1,snap(h)));
}
function polygon(c,points,fill){
  c.beginPath();c.moveTo(snap(points[0][0]),snap(points[0][1]));
  for(let i=1;i<points.length;i++)c.lineTo(snap(points[i][0]),snap(points[i][1]));
  c.closePath();c.fillStyle=fill;c.fill();
}
function text(c,s,x,y,color="#fae2ad",align="left"){
  c.fillStyle=color;c.font="bold 9px monospace";c.textBaseline="top";c.textAlign=align;
  c.fillText(s,snap(x),snap(y));
}
const point=(x,y)=>({x,y});
const tones=["#f1deb1","#e09a72","#7ca9af","#aab58b"];
const rescueZones=[
  {name:"Baia delle Lanterne",w:664,limit:105,wind:4,sky:["#27334d","#6c6d82","#b08f8e","#cfa88b"],water:"#496c7b",
    pads:[[54,178],[219,164],[401,154],[594,174]],people:[0,2,2,1],gusts:[]},
  {name:"Denti di Granito",w:770,limit:125,wind:12,sky:["#24334d","#465675","#718297","#b1a3a4"],water:"#435f70",
    pads:[[54,180],[242,144],[471,109],[688,161]],people:[0,2,2,2],gusts:[[335,73,28,12],[569,85,32,14]]},
  {name:"Isole del Temporale",w:914,limit:150,wind:19,sky:["#1e2a41","#3f4e62","#6b7783","#a7958d"],water:"#384e64",
    pads:[[54,178],[218,161],[409,125],[622,149],[829,172]],people:[0,2,2,1,2],gusts:[[310,76,37,18],[512,69,32,13],[719,102,31,16]]},
];
function buildRescue(){
  const s={stage:1,score:0,phase:"play",x:54,y:169,vx:0,vy:0,t:0,worldTime:0,clock:0,hull:3,
    riding:0,rescued:0,total:0,ground:0,face:1,rotor:0,hit:0,cam:0,brief:0,message:"",pads:[]};
  const zone=()=>rescueZones[s.stage-1];
  function start(brief=0){
    const z=zone();
    Object.assign(s,{x:z.pads[0][0],y:z.pads[0][1]-9,vx:0,vy:0,clock:z.limit,hull:3,riding:0,rescued:0,
      total:z.people.reduce((a,b)=>a+b,0),ground:0,face:1,hit:0,cam:0,brief,t:0,message:""});
    s.pads=z.pads.map(([x,y],i)=>({x,y,n:z.people[i],size:i===0?36:24}));
  }
  start();
  function fail(message,i){
    s.hull=0;s.phase="lost";s.message=message;i.sfx?.("lose");
  }
  function terrainAt(x){
    // Raised landing shelves have forgiving flat tops and tangible rocky shoulders.
    for(let i=0;i<s.pads.length;i++){
      const p=s.pads[i], d=Math.abs(x-p.x);
      if(d<=p.size)return {y:p.y,i};
      if(d<=p.size+21)return {y:lerp(p.y,205,(d-p.size)/21),i:-1};
    }
    return {y:205,i:-1};
  }
  function damage(i){
    if(s.hit>0)return;
    s.hit=.95;s.hull--;i.sfx?.("hit");
    if(s.hull<=0)fail("Il rotore non regge più",i);
  }
  function step(raw, i={}){
    const dt=clamp(Number(raw)||0,0,.05);
    if(!dt||s.phase!=="play")return;
    if(s.brief>0){s.brief=Math.max(0,s.brief-dt);return;}
    s.t+=dt;s.worldTime+=dt;s.rotor+=dt*16;
    s.hit=Math.max(0,s.hit-dt);s.clock=Math.max(0,s.clock-dt);
    if(!s.clock){fail("La finestra di soccorso è chiusa",i);return;}
    const z=zone(), steer=clamp(Number(i.x)||0,-1,1);
    const lift=Math.max(unit(i.r2),unit(-(Number(i.y)||0))), down=Math.max(unit(i.l2),unit(i.y));
    const gust=z.wind*(Math.sin(s.worldTime*1.03+s.x*.011)*.64+Math.sin(s.worldTime*2.7)*.30);
    let storm=0;
    for(const [x,y,a,b] of z.gusts){
      const cx=x+Math.sin(s.t*.65+x)*16,cy=y+Math.sin(s.t*.85+x)*9;
      const closeness=1-Math.hypot((s.x-cx)/a,(s.y-cy)/b);
      if(closeness>0){storm+=closeness*35;if(closeness>.57&&Math.abs(s.vx)<78)damage(i);}
    }
    if(s.phase!=="play")return;
    const floor=terrainAt(s.x);
    if(s.ground>=0&&(floor.i!==s.ground||Math.abs(s.y+9-floor.y)>2))s.ground=-1;
    if(s.ground<0||lift>.13){
      s.ground=-1;
      // Neutral collective retains inertia without a downward cliff. Full R2 still climbs while loaded.
      s.vx=ease(s.vx,steer*(92-s.riding*7)+gust+storm,steer===0?3.5:4.7,dt);
      s.vy=ease(s.vy,7+down*75-lift*(70-s.riding*7),4.6,dt);
      if(Math.abs(s.vx)>7)s.face=Math.sign(s.vx);
      const oldX=s.x;
      s.x=clamp(s.x+s.vx*dt,12,z.w-12);s.y+=s.vy*dt;
      if(s.y<28){s.y=28;s.vy=Math.max(0,s.vy);}
      const hit=terrainAt(s.x);
      if(s.y+9>=hit.y){
        if(hit.i>=0&&s.vy<37&&Math.abs(s.vx)<33){
          s.y=hit.y-9;s.vx=0;s.vy=0;s.ground=hit.i;i.sfx?.("grab");
        }else if(hit.i<0&&hit.y>=204){
          fail("Ammaraggio: missione interrotta",i);
        }else{
          damage(i);s.x=oldX;s.y=Math.min(s.y,terrainAt(oldX).y-10);s.vy=-24;s.vx*=-.36;
        }
      }
    }else if(Math.abs(steer)>.2){
      // Skids slide a few pixels for pad positioning; leaving the shelf requires lift.
      const p=s.pads[s.ground];
      s.x=clamp(s.x+steer*13*dt,p.x-p.size+6,p.x+p.size-6);
    }
    if(i.ap&&s.ground===0&&s.riding){
      s.rescued+=s.riding;s.score+=s.riding*250;s.riding=0;i.sfx?.("point");
      if(s.rescued===s.total){
        s.score+=Math.floor(s.clock)*3;
        if(s.stage===rescueZones.length){
          s.phase="won";s.message="Tutti al sicuro";i.sfx?.("win");
        }else {s.stage++;start(1.3);}
      }
    }else if(i.ap&&s.ground>0){
      const p=s.pads[s.ground], n=Math.min(p.n,3-s.riding);
      if(n>0){p.n-=n;s.riding+=n;i.sfx?.("grab");}
    }
    s.cam=ease(s.cam,clamp(s.x-W*.42,0,z.w-W),7,dt);
  }
  function draw(c){
    const z=zone(), cam=snap(s.cam);
    for(let y=0;y<H;y+=4)box(c,0,y,W,4,z.sky[Math.min(3,Math.floor(y/49))]);
    const sunX=310-cam*.055;
    polygon(c,[[sunX-11,49],[sunX-7,41],[sunX+9,41],[sunX+14,49],[sunX+9,61],[sunX-6,61]],"#d9b685");
    for(let i=0;i<18;i++){
      const x=mod(i*69+17-cam*.22,W+70)-35, y=54+noise(i+2)*43;
      box(c,x,y,20+noise(i)*21,2,z.sky[2]);box(c,x+10,y-2,12,2,z.sky[2]);
    }
    for(let i=0;i<13;i++){
      const x=i*69-cam*.35,h=34+noise(i+91)*59;
      if(x<-100||x>W+100)continue;
      polygon(c,[[x-70,191],[x-11,188-h*.44],[x+10,187-h],[x+24,184-h*.7],[x+81,191]],i%2?"#556479":"#627084");
      polygon(c,[[x+2,195-h*.8],[x+10,187-h],[x+24,184-h*.7],[x+14,189-h*.69],[x+7,189-h*.71]],"#acadb0");
    }
    box(c,0,194,W,H-194,z.water);
    for(let i=0;i<33;i++){
      const x=mod(i*43+s.t*(i%3+3)-cam*.64,W+20)-10,y=194+i%16;
      box(c,x,y,9+noise(i)*15,1,i%3?"#748e94":"#8ca2a2");
    }
    for(let j=0;j<s.pads.length;j++){
      const p=s.pads[j], x=p.x-cam,y=p.y, a=p.size;
      if(x<-100||x>W+100)continue;
      polygon(c,[[x-a-21,205],[x-a,y],[x+a,y],[x+a+21,205]],"#584e52");
      polygon(c,[[x-a-21,205],[x-a,y],[x-a*.27,y+4],[x-a*.55,195],[x+a*.45,204]],"#77645d");
      for(let k=0;k<13;k++){
        const d=noise(j*61+k),dy=5+d*(202-y), xx=x-a+noise(k+77)*2*a;
        box(c,xx,dy+y,2+noise(k)*5,1,k%2?"#957768":"#4d4b52");
      }
      box(c,x-a,y-2,a*2,3,"#f1cb8d");box(c,x-a+2,y+2,2*a-4,2,"#ac806c");
      for(const side of [-1,1]){
        box(c,x+side*(a-2)-2,y-6,4,3,"#4e4b54");box(c,x+side*(a-2)-1,y-7,2,3,"#ffd891");
      }
      if(!j){
        box(c,x-25,y-18,18,16,"#465561");box(c,x-28,y-20,24,4,"#be8e72");box(c,x-20,y-12,7,5,"#f3d9a1");
        text(c,"BASE",x+6,y-12,"#fff0c2");
      }else for(let k=0;k<p.n;k++){
        const xx=x-10+k*8, bounce=Math.sin(s.t*7+k)*.6;
        box(c,xx-1,y-10+bounce,3,3,"#e8c1a0");box(c,xx-2,y-7+bounce,5,4,tones[(j+k)%tones.length]);
        box(c,xx-2,y-3,1,2,"#252b3b");box(c,xx+1,y-3,1,2,"#252b3b");
      }
    }
    for(const [x,y,a,b] of z.gusts){
      const cx=x+Math.sin(s.t*.65+x)*16-cam,cy=y+Math.sin(s.t*.85+x)*9;
      for(let k=0;k<11;k++){
        const xx=cx+Math.cos(k*27+s.t*.8)*a*.9, yy=cy+Math.sin(k*17+s.t)*b*.82;
        box(c,xx-6,yy,7+k%5,2,k%3?"#8e9ba8":"#bac0c7");
      }
    }
    const x=s.x-cam,y=s.y;
    if(s.hit===0||(Math.floor(s.t*17)&1)){
      const flip=s.face;
      polygon(c,[[x-flip*17,y],[x-flip*6,y-3],[x+flip*5,y-7],[x+flip*12,y-3],[x+flip*13,y+3],[x+flip*6,y+6],[x-flip*5,y+5]],"#282f3e");
      box(c,x-5,y-4,10,7,"#da946d");box(c,x-3,y+1,7,2,"#f0b788");
      box(c,x+flip*7-2,y-3,5,4,"#a4cbd0");
      box(c,x-flip*16-1,y-5,3,7,"#d4ad80");
      box(c,x-1,y-10,2,5,"#3d3d50");
      const blade=9+Math.abs(Math.cos(s.rotor))*12;
      box(c,x-blade,y-10,blade*2,1,"#e2d7b8");box(c,x-7,y+7,16,1,"#272d3c");
      for(let k=0;k<s.riding;k++)box(c,x-3+k*3,y-2,2,2,"#ffe1a3");
    }
    if(s.brief>0||s.t<2){
      box(c,87,25,210,26,"#25324a");text(c,"SOCCORSO / "+z.name,W/2,34,"#ffe3ae","center");
    }
    const target=s.riding?s.pads[0]:s.pads.find(p=>p.n);
    if(target&&Math.abs(target.x-s.x)>122){
      const side=Math.sign(target.x-s.x), xx=side>0?366:18;
      polygon(c,[[xx-side*6,110],[xx-side*6,121],[xx+side*2,115]],"#f4c783");
      text(c,s.riding?"BASE":"SOS",xx,125,"#ffdda0","center");
    }
    box(c,0,0,W,18,"#202a3b");
    text(c,"SICURI "+s.rescued+"/"+s.total,7,5);
    text(c,"A BORDO "+s.riding+"/3",91,5,"#afdade");
    text(c,"SCAFO "+s.hull+"/3",201,5,"#e7ac88");
    text(c,Math.ceil(s.clock)+" s",376,5,s.clock<20?"#f59b83":"#f5d2a0","right");
  }
  function status(){
    return {phase:s.phase,score:s.score,stage:s.stage,
      objective:s.riding?"Rientra alla base, atterra piano e premi ✕.":"Atterra su una piazzola e premi ✕ per imbarcare.",
      summary:s.message};
  }
  return {state:s,step,draw,status};
}
export const choplifter={
  id:"choplifter",title:"Ultimo Soccorso",original:"Choplifter",year:1982,
  description:"Un elicottero, tre missioni e pochi posti. Raggiungi i dispersi e riportali alla base tra raffiche e temporali.",
  controls:"LS pilota (↑ sale, ↓ scende) · R2 sali · L2 scendi · ✕ / H imbarca o sbarca",
  create:buildRescue,
};

const epochs=[
  {name:"Cieli a vapore",colors:["#26364e","#33475f","#576678"],hue:"#e6a976",n:7,speed:46,spawn:1.04,beam:68},
  {name:"Era al neon",colors:["#252642","#39345a","#50446b"],hue:"#dc84ae",n:10,speed:54,spawn:.84,beam:78},
  {name:"Orbita di vetro",colors:["#1f2c42","#243751","#365568"],hue:"#85cfc3",n:13,speed:60,spawn:.68,beam:87},
];
function wrapDistance(a,b){return Math.hypot(signed(a.x,b.x,W),signed(a.y,b.y,H));}
function around(a,b){
  return Math.atan2(signed(b.y,a.y,H),signed(b.x,a.x,W));
}
function moveWrapped(o,dx,dy){o.x=mod(o.x+dx,W);o.y=mod(o.y+dy,H);}
function drawCopies(o,fn,r=13){
  fn(o.x,o.y);
  for(const x of o.x<r?[o.x+W]:o.x>W-r?[o.x-W]:[]){
    fn(x,o.y);
    for(const y of o.y<r?[o.y+H]:o.y>H-r?[o.y-H]:[])fn(x,y);
  }
  for(const y of o.y<r?[o.y+H]:o.y>H-r?[o.y-H]:[])fn(o.x,y);
}
function aircraft(c,x,y,a,color,cap,scale=1){
  const co=Math.cos(a),si=Math.sin(a);
  const local=(u,v)=>[x+(co*u-si*v)*scale,y+(si*u+co*v)*scale];
  polygon(c,[local(10,0),local(1,-2),local(-3,-8),local(-6,-8),local(-5,-2),
    local(-10,-4),local(-10,4),local(-5,2),local(-6,8),local(-3,8),local(1,2)],"#1b2438");
  polygon(c,[local(8,0),local(0,-2),local(-3,-6),local(-5,-6),local(-4,-1),
    local(-9,-2),local(-9,2),local(-4,1),local(-5,6),local(-3,6),local(0,2)],color);
  polygon(c,[local(5,0),local(2,-1.2),local(-1,-1.2),local(-1,1.2),local(2,1.2)],cap);
}
function buildTimePilot(){
  const s={stage:1,score:0,phase:"play",x:W*.5,y:H*.5,angle:0,clock:0,t:0,hp:4,inv:0,spawn:.36,
    serial:0,quota:0,done:0,shots:[],hazards:[],rivals:[],sparks:[],gate:null,reload:0,brief:0,message:""};
  const epoch=()=>epochs[s.stage-1];
  function start(brief){
    Object.assign(s,{x:W*.5,y:H*.5,angle:0,clock:62+s.stage*8,t:0,hp:4,inv:.65,
      spawn:.3,serial:0,quota:epoch().n,done:0,shots:[],hazards:[],rivals:[],sparks:[],gate:null,reload:0,brief,message:""});
  }
  start(0);
  function spark(x,y,color,n=8){
    for(let k=0;k<n;k++){
      const a=TAU*k/n,sp=10+noise(k+s.t*29)*43;
      s.sparks.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,life:.25+noise(k)*.25,color});
    }
  }
  function finish(msg,i){
    s.message=msg;s.phase="lost";i.sfx?.("lose");
  }
  function addRival(elite=false){
    const serial=s.serial++, a=TAU*noise(serial+15+s.stage*41);
    const x=mod(s.x+Math.cos(a)*146,W),y=mod(s.y+Math.sin(a)*96,H);
    s.rivals.push({x,y,angle:Math.atan2(signed(s.y,y,H),signed(s.x,x,W)),hp:elite?2+s.stage:1,
      elite,seed:serial,beam:1.2+noise(serial)*2.1,age:0,flash:0});
  }
  function updateRival(r,dt){
    r.age+=dt;r.flash=Math.max(0,r.flash-dt);
    const d=wrapDistance(r,s), pursuit=around(r,s);
    const weave=epoch()===epochs[0]?Math.sin(r.age*1.4+r.seed)*.42:
      s.stage===2?Math.sin(r.age*2+r.seed)*.68:(d<47?.9:.30)*Math.sin(r.seed+1.5);
    const want=pursuit+weave+(r.elite?.42*Math.sin(r.age*2.2):0);
    const turn=(r.elite?2.45:2.05)+s.stage*.28;
    r.angle+=clamp(angleDiff(want,r.angle),-turn*dt,turn*dt);
    const speed=epoch().speed+(r.elite?3:0)+noise(r.seed)*10;
    moveWrapped(r,Math.cos(r.angle)*speed*dt,Math.sin(r.angle)*speed*dt);
    r.beam-=dt;
    if(r.beam<0&&d>36&&d<122&&(s.stage>1||r.elite)){
      r.beam=1.6+noise(r.seed+r.age)*1.25;
      const a=around(r,s)+Math.sin(r.seed)*.13, v=epoch().beam;
      s.hazards.push({x:r.x,y:r.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:1.45});
    }
  }
  function takeHit(i){
    if(s.inv>0)return;
    s.hp--;s.inv=1.28;spark(s.x,s.y,"#f69683",13);i.sfx?.("hit");
    if(s.hp===0)finish("La capsula ha perso lo scudo",i);
  }
  function step(raw,i={}){
    const dt=clamp(Number(raw)||0,0,.05);
    if(!dt||s.phase!=="play")return;
    if(s.brief>0){s.brief=Math.max(0,s.brief-dt);return;}
    s.t+=dt;s.clock=Math.max(0,s.clock-dt);s.inv=Math.max(0,s.inv-dt);
    if(!s.clock){finish("La finestra temporale si è richiusa",i);return;}
    const lx=Number(i.x)||0, ly=Number(i.y)||0, rx=Number(i.rx)||0, ry=Number(i.ry)||0;
    const steer=Math.hypot(lx,ly);
    if(steer>.12){
      const wanted=Math.atan2(ly,lx);
      s.angle+=clamp(angleDiff(wanted,s.angle),-6.7*dt,6.7*dt);
    }
    const speed=69+unit(i.r2)*45-unit(i.l2)*34;
    moveWrapped(s,Math.cos(s.angle)*speed*dt,Math.sin(s.angle)*speed*dt);
    s.reload=Math.max(0,s.reload-dt);
    if((i.a||i.ap)&&s.reload===0&&!s.gate){
      s.reload=.19;
      const a=Math.hypot(rx,ry)>.22?Math.atan2(ry,rx):s.angle;
      s.shots.push({x:mod(s.x+Math.cos(a)*12,W),y:mod(s.y+Math.sin(a)*12,H),
        vx:Math.cos(a)*233,vy:Math.sin(a)*233,life:.63});
      i.sfx?.("boost");
    }
    if(s.gate){
      if(wrapDistance(s,s.gate)<15){
        s.score+=Math.ceil(s.clock)*4+s.hp*45;i.sfx?.("point");
        if(s.stage===epochs.length){s.phase="won";s.message="Cronologia riparata";i.sfx?.("win");}
        else {s.stage++;start(1.15);}
      }
    }else{
      s.spawn-=dt;
      if(s.serial<s.quota&&s.spawn<=0&&s.rivals.length<Math.min(5,s.stage+2)){
        s.spawn=epoch().spawn;addRival(s.serial===s.quota-1);
      }
    }
    for(const r of s.rivals)updateRival(r,dt);
    for(const h of s.hazards){
      h.life-=dt;moveWrapped(h,h.vx*dt,h.vy*dt);
      if(h.life>0&&wrapDistance(s,h)<7){h.life=0;takeHit(i);}
    }
    for(const r of s.rivals)if(r.hp>0&&wrapDistance(s,r)<(r.elite?13:10)){
      takeHit(i);r.angle+=.8;
    }
    for(const shot of s.shots){
      shot.life-=dt;moveWrapped(shot,shot.vx*dt,shot.vy*dt);
      if(shot.life<=0)continue;
      for(const r of s.rivals){
        if(r.hp<=0||wrapDistance(shot,r)>(r.elite?13:9))continue;
        r.hp--;r.flash=.12;shot.life=0;spark(shot.x,shot.y,"#f7d8a1",r.hp?3:10);
        if(!r.hp){
          s.done++;s.score+=r.elite?310:90;i.sfx?.("point");
        }else i.sfx?.("grab");
        break;
      }
    }
    s.hazards=s.hazards.filter(h=>h.life>0);
    s.shots=s.shots.filter(h=>h.life>0);
    s.rivals=s.rivals.filter(r=>r.hp>0);
    for(const p of s.sparks){p.life-=dt;moveWrapped(p,p.vx*dt,p.vy*dt);}
    s.sparks=s.sparks.filter(p=>p.life>0);
    if(!s.gate&&s.done===s.quota&&s.phase==="play"){
      s.gate={x:mod(s.x+112,W),y:mod(s.y+73,H)};s.hazards=[];i.sfx?.("grab");
    }
  }
  function draw(c){
    const e=epoch();
    for(let y=0;y<H;y+=8)box(c,0,y,W,8,e.colors[Math.min(2,Math.floor(y/74))]);
    if(s.stage===1){
      for(let k=0;k<12;k++){
        const x=mod(k*137-s.x*.27,W+190)-105,y=mod(k*69-s.y*.19,H+48)-24;
        const size=38+noise(k+77)*70;
        polygon(c,[[x,y],[x+size*.24,y-5],[x+size*.39,y-4],[x+size*.57,y-11],[x+size*.80,y-9],
          [x+size,y],[x+size*.84,y+7],[x+size*.31,y+10],[x+size*.08,y+6]],
          k%2?"#637488":"#435b74");
        box(c,x+size*.2,y+7,size*.59,2,k%2?"#53657b":"#3e5069");
      }
    }else if(s.stage===2){
      for(let k=0;k<16;k++){
        const x=mod(k*71-s.x*.27,W+44)-22,y=mod(k*48-s.y*.30,H+24)-12;
        const b=13+noise(k+74)*28,h=6+noise(k+39)*15;
        box(c,x,y,b,h,k%2?"#45385e":"#2f304e");
        box(c,x+2,y,b-4,2,k%3?"#5f4b77":"#7b5885");
        for(let l=0;l<3;l++)box(c,x+2+l*4,y+4,2,1,k%3?"#9a668c":"#778ca0");
      }
    }else{
      const px=259-Math.sin(s.x*.004)*29,py=185+Math.cos(s.y*.008)*15;
      for(let row=-63;row<=63;row++){
        const r=Math.sqrt(64*64-row*row);
        box(c,px-r,py+row,r*2,1,row<-.43*r?"#659094":row<.32*r?"#466f79":"#34566b");
        if(row%7===0)box(c,px-r*.76,py+row,r*1.52,1,"#547d86");
      }
      for(let k=0;k<70;k++){
        const a=k/70*TAU;
        box(c,px+Math.cos(a)*125,py+Math.cos(a)*19+Math.sin(a)*44,2,1,k%4?"#627887":"#92aaab");
      }
    }
    for(let k=0;k<45;k++){
      const x=mod(noise(k+5)*W-s.x*.19,W),y=mod(noise(k+211)*H-s.y*.22,H);
      if(s.stage===1){
        const w=5+noise(k+9)*18;
        box(c,x,y,w,1,k%2?"#758399":"#687b91");
        if(k%3===0)box(c,x-3,y+2,w,1,"#485c75");
      }else if(s.stage===2){
        box(c,x,y,1,1,k%3?"#836e98":"#c291ad");
        if(k%7===0){box(c,x-8,y+1,17,1,"#6b5786");box(c,x-4,y-2,12,1,"#564770");}
      }else{
        box(c,x,y,k%11===0?2:1,1,k%4?"#849caf":"#c3d7c6");
        if(k%11===0)box(c,x+1,y-1,1,3,"#8dafb6");
      }
    }
    if(s.stage===2){
      for(let k=0;k<13;k++){
        const x=mod(k*41-s.x*.31,W+25)-10,h=6+noise(k+55)*19;
        box(c,x,H-h,17,h,"#342e50");
        for(let j=0;j<3;j++)if(h>8+j*4)box(c,x+4,H-4-j*4,2,1,"#7f618b");
      }
    }
    for(const p of s.hazards)drawCopies(p,(x,y)=>{box(c,x-2,y-2,5,5,"#994d78");box(c,x-1,y-1,3,3,"#f69eb1");},6);
    for(const p of s.shots)drawCopies(p,(x,y)=>{
      box(c,x-p.vx*.012-2,y-p.vy*.012-1,5,3,"#719f9d");box(c,x-2,y-1,5,3,"#fff0ae");
    },6);
    for(const p of s.sparks)box(c,p.x,p.y,p.life>.23?2:1,1,p.color);
    for(const r of s.rivals)drawCopies(r,(x,y)=>{
      if(r.elite){box(c,x-9,y+10,18,2,"#4b354e");box(c,x-9,y+10,18*r.hp/(2+s.stage),2,"#e99888");}
      aircraft(c,x,y,r.angle,r.flash?"#fff0c3":e.hue,r.elite?"#605280":"#def1df",r.elite?1.38:.92);
    },17);
    if(s.gate)drawCopies(s.gate,(x,y)=>{
      for(let k=0;k<20;k++){
        const a=TAU*k/20+s.t*1.8;
        box(c,x+Math.cos(a)*14,y+Math.sin(a)*14,2,2,k%2?"#a4e1ce":"#f8da9c");
      }
      text(c,"VARCO",x,y+18,"#f3dca7","center");
    },29);
    if(s.inv===0||(Math.floor(s.t*13)&1))drawCopies(s,(x,y)=>{
      box(c,x-Math.cos(s.angle)*12-1,y-Math.sin(s.angle)*12-1,3,3,"#e2a976");
      aircraft(c,x,y,s.angle,"#91d5c9","#ecedb2");
    });
    if(s.t<1.6||s.brief>0){
      box(c,103,30,178,24,"#242b44");
      text(c,"EPOCA "+s.stage+" / "+e.name,W/2,37,"#f9d9a6","center");
    }
    box(c,0,0,W,17,"#202739");
    text(c,"EPOCA "+s.stage+"/3",7,5);
    text(c,s.gate?"VARCO APERTO":"ANOMALIE "+s.done+"/"+s.quota,85,5,"#aadbd3");
    text(c,"SCUDO "+s.hp+"/4",232,5,"#f3b39a");
    text(c,Math.ceil(s.clock)+" s",376,5,"#ebd4aa","right");
  }
  function status(){
    return {phase:s.phase,score:s.score,stage:s.stage,objective:s.gate?"Attraversa il varco temporale.":"Stabilizza tutte le anomalie e raggiungi il varco.",
      summary:s.message};
  }
  return {state:s,step,draw,status};
}
export const timePilot={
  id:"time-pilot",title:"Cronoscorrere",original:"Time Pilot",year:1982,
  description:"Vola a 360° attraverso tre cieli di epoche diverse. Dissolvi le anomalie a impulsi di luce e attraversa i varchi.",
  controls:"LS rotta · RS punta indipendente · ✕ / H impulsi · R2 accelera · L2 frena",
  create:buildTimePilot,
};
