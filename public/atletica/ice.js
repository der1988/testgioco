const W=384,H=216,TAU=Math.PI*2,FALL_TIME=1.08;
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const ease=(x,t,k,dt)=>t+(x-t)*Math.exp(-k*dt);
const delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const shade=(c,color,x,y,w,h)=>{if(w>0&&h>0){c.fillStyle=color;c.fillRect(Math.floor(x),Math.floor(y),Math.ceil(w),Math.ceil(h));}};
function shape(c,color,points){
  c.fillStyle=color;c.beginPath();c.moveTo(...points[0]);points.slice(1).forEach(p=>c.lineTo(...p));c.closePath();c.fill();
}
function oval(c,color,x,y,rx,ry){
  for(let j=-Math.floor(ry);j<=ry;j++){
    const half=Math.sqrt(Math.max(0,1-(j/ry)**2))*rx;
    shade(c,color,x-half,y+j,2*half+1,1);
  }
}
function pixel(c,color,a,b,w=1){
  let x=Math.round(a[0]),y=Math.round(a[1]),X=Math.round(b[0]),Y=Math.round(b[1]);
  const dx=Math.abs(X-x),dy=-Math.abs(Y-y),sx=x<X?1:-1,sy=y<Y?1:-1;
  let e=dx+dy;
  c.fillStyle=color;
  for(let n=0;n<600;n++){
    c.fillRect(x-Math.floor(w/2),y-Math.floor(w/2),w,w);
    if(x===X&&y===Y)break;
    const d=e*2;
    if(d>=dy){e+=dy;x+=sx;}if(d<=dx){e+=dx;y+=sy;}
  }
}
function ellipseLine(c,cl,x,y,rx,ry){
  for(let i=0;i<64;i++){
    const a=TAU*i/64,b=TAU*(i+1)/64;
    pixel(c,cl,[x+Math.cos(a)*rx,y+Math.sin(a)*ry],[x+Math.cos(b)*rx,y+Math.sin(b)*ry]);
  }
}
function rink(c,t){
  shade(c,"#212d48",0,0,W,H);
  for(let y=0;y<75;y+=5) shade(c,["#26314b","#293650","#2d3d56","#34465c","#3a4b60","#455363","#505d6b"][Math.min(6,Math.floor(y/11))],0,y,W,5);
  oval(c,"#45546a",293,24,17,17);oval(c,"#929482",293,24,12,12);oval(c,"#e3cf9d",293,24,10,10);
  shade(c,"#ceb88c",295,20,5,2);shade(c,"#d9c299",289,28,5,2);
  for(let i=0;i<28;i++){
    const x=(i*89+11)%379,y=(i*41+8)%43;
    if(Math.hypot(x-293,y-24)>18)shade(c,i%5?"#6f7a85":"#b9ad91",x,y,1,1);
  }
  for(let i=0;i<6;i++){
    const x=i*93-35;
    shape(c,"#3d4b5c",[[x,65],[x+25,48-(i%3)*7],[x+43,51],[x+64,69]]);
  }
  for(let i=0;i<23;i++){
    const x=i*19-10,base=72+(i*9)%6,ht=12+(i*17)%24,col=i%3?"#324351":"#415363";
    shade(c,col,x-1,base-ht,2,ht);
    for(let n=0;n<3;n++)shape(c,col,[[x,base-ht+n*7],[x-(n+3)*1.8,base-ht+n*7+10],[x+(n+3)*1.8,base-ht+n*7+10]]);
  }
  shade(c,"#bcc3c5",0,70,W,12);
  for(let i=0;i<21;i++){
    const x=i*19;shade(c,i%2?"#aebaca":"#b4bec7",x,74+(i*7)%7,15,2);
  }
  shade(c,"#67818b",0,79,W,13);shade(c,"#354e62",0,87,W,3);shade(c,"#e0dbbd",0,79,W,2);
  for(let x=19;x<W;x+=37){shade(c,"#445968",x,82,2,7);shade(c,"#acb8b2",x+2,83,1,4);}
  const iceColors=["#7799a8","#81a4b3","#89afbd","#8db4c4","#94b9c9","#9dbfcd","#a5c5d0","#a9c7d1","#b2cbd5","#b6cfd8","#bdcfd5"];
  for(let i=0;i<iceColors.length;i++)shade(c,iceColors[i],0,90+i*12,W,12);
  for(let i=0;i<118;i++){
    const x=(i*149+13)%396-8,y=94+(i*109)%122,sz=2+Math.floor((i%8)*(y-85)/72);
    shade(c,i%3?"#9fbec9":"#c4d5d9",x,y,sz,1);
  }
  ellipseLine(c,"#a4a9b5",193,156,62,26);
  ellipseLine(c,"#9eb1c0",192,156,60,25);
  pixel(c,"#b7a9b6",[192,90],[192,215]);
  pixel(c,"#9fb2bf",[52,90],[18,214]);
  pixel(c,"#9fb2bf",[331,90],[367,214]);
  for(const [x,side] of [[45,-1],[339,1]]){
    shade(c,"#354b5a",x-1,52,3,28);
    shade(c,"#293e52",x-2,49,6,3);shade(c,"#b59770",x-3,52,8,7);
    shade(c,"#f1dba0",x-2,53,6,4);shade(c,"#fff1c1",x,53,3,3);
    shade(c,"#344654",x-4,59,9,2);
    c.globalAlpha=.16;
    shape(c,"#f1dda6",[[x-6,92],[x+8,92],[x+(side===1?35:25),187],[x-(side===1?25:35),187]]);
    c.globalAlpha=1;
    for(let i=0;i<18;i++){
      const y=95+i*5+Math.round(Math.sin(i*17+t*.62)),w=2+((i*71)%17)*(i+5)/20;
      const xx=x+Math.sin(i*14)*w*.70;
      c.globalAlpha=.37-i*.014;
      shade(c,"#fff0b7",xx-w/2,y,w,1);
    }
    c.globalAlpha=1;
  }
  shade(c,"#cfdbd9",0,212,W,1);shade(c,"#667e8b",0,214,W,2);
}

function performance(s) {
  const scale=.8+.30*clamp((s.y-101)/102,0,1),theta=s.facing;
  const forward=[Math.cos(theta),Math.sin(theta)*.53],right=[-Math.sin(theta),Math.cos(theta)*.53];
  const bite=s.bite, lean=s.edge*(4+6*bite)*clamp(s.speed/43,.16,1),stride=Math.sin(s.stride);
  const reach=clamp(s.speed/54,0,1)*(1-clamp(Math.abs(s.spin)*.14,0,.78));
  function point(a,b,h){return [(forward[0]*a+right[0]*b)*scale,(forward[1]*a+right[1]*b-h)*scale];}
  const out=[],ground=[];
  const airborne=s.z>.05,crouch=s.crouch;
  const hips=point(reach*1.6-crouch*1.5,lean*.40,17-crouch*9);
  const shoulders=point(reach*3.1+crouch*4,lean,29-crouch*11);
  const head=point(reach*3.2+crouch*5.2,lean*1.20,36-crouch*12);
  for(let j=0;j<2;j++){
    const side=j===0?-1:1, swing=stride*side;
    const slide=reach*swing, trail=airborne?-1.5:slide*7;
    const cut=!airborne&&side===Math.sign(s.edge)&&bite>.37;
    const footHeight=airborne?(side===1?4:1):cut?0:Math.max(0,swing)*reach*2;
    const ankle=point(trail,side*(3.25+reach*Math.max(0,swing)*6.5+(cut?2*bite:0)),footHeight);
    const knee=point(2+trail*.29+crouch*5,side*3.2+lean*.4,9-crouch*3);
    const bootDir=point(3,0,0);
    const bladeA=[ankle[0]-bootDir[0],ankle[1]-bootDir[1]+1],bladeB=[ankle[0]+bootDir[0]+1,ankle[1]+bootDir[1]+1];
    out.push({kind:"leg",j,depth:ankle[1],ankle,knee,bladeA,bladeB,cut});
    ground[j]={x:s.x+ankle[0],y:s.y+ankle[1]+1,on:!airborne&&footHeight<.8,cut};
    const arm=s.arms[j]; // 1 extended, 0 pulled to chest
    const elbow=point(2+(1-arm)*2,lean+side*(4+arm*5),27-arm*1.5-crouch*10);
    const hand=point((1-arm)*8.5+arm*2,lean+side*(1.9+arm*14),29+arm-crouch*10);
    out.push({kind:"arm",j,depth:point(1,side*8,0)[1],elbow,hand});
  }
  return {scale,hips,shoulders,head,out,ground,back:Math.sin(theta)<-.24,front:Math.sin(theta)>.24,looking:Math.cos(theta)>=0?1:-1};
}
function skater(c,p){
  const pos=(point,dx,dy)=>[point[0]+dx,point[1]+dy];
  function drawLimb(q){
    if(q.kind==="leg"){
      const near=q.depth>=0;
      pixel(c,near?"#463451":"#37354f",pos(p.hips,q.j?1:-1,0),q.knee,4);
      pixel(c,near?"#3b3b57":"#32374b",q.knee,q.ankle,3);
      pixel(c,near?"#514c62":"#373849",pos(q.bladeA,0,-2),pos(q.bladeB,0,-2),3);
      pixel(c,q.cut?"#345661":"#425864",q.bladeA,q.bladeB);pixel(c,q.cut?"#fff0c9":"#c4dedf",pos(q.bladeA,0,-1),pos(q.bladeB,0,-1));
    }else{
      const near=q.depth>=0,c1=near?"#b86176":"#734866",c2=near?"#d68083":"#9d526f";
      pixel(c,c1,p.shoulders,q.elbow,4);pixel(c,c2,q.elbow,q.hand,3);
      shade(c,"#e3ac8b",q.hand[0]-1,q.hand[1]-1,3,3);
    }
  }
  p.out.slice().sort((a,b)=>a.depth-b.depth).filter(q=>q.depth<0).forEach(drawLimb);
  const [hx,hy]=p.hips,[sx,sy]=p.shoulders;
  shape(c,"#543c61",[[hx-4,hy+2],[hx+5,hy+2],[sx+6,sy-2],[sx-6,sy-1]]);
  shape(c,"#a95672",[[hx-3,hy],[hx+4,hy],[sx+5,sy-2],[sx-4,sy-2]]);
  pixel(c,"#d9828a",[sx-3,sy],[sx+2,sy+2],2);
  shade(c,"#d2a479",sx-2,sy-3,4,2);
  p.out.slice().sort((a,b)=>a.depth-b.depth).filter(q=>q.depth>=0).forEach(drawLimb);
  const [x,y]=p.head;
  shade(c,"#493b50",x-4,y-5,8,7);shade(c,"#6e5360",x-3,y-6,6,2);
  if(!p.back){
    shade(c,"#dc9f80",x+(p.front?-2:p.looking>0?-1:-4),y-2,5,5);
    shade(c,"#624b58",x+(p.front?1:p.looking*2),y,1,1);
  }else{
    shade(c,"#584151",x-3,y-3,7,5);shade(c,"#7f5a66",x-1,y-4,3,1);
  }
  shade(c,"#b8657d",x-5,y-3,2,4);
}

export function createIce(){
  const s={
    x:192,y:160,xv:0,yv:0,z:0,zv:0,
    theta:0,facing:.25,speed:0,spin:0,
    edge:0,bite:0,sideSlip:0,arms:[1,1],crouch:0,bend:0,stride:0,
    spring:0,extendUntil:0,fall:0,fallSide:1,backwardUntil:0,
    time:0,marks:[[],[]],previous:[null,null],dust:[],feet:[null,null],
  };
  function spray(count,speed){
    for(let i=0;i<count;i++){
      const n=(Math.floor(s.time*10000)+i*197)%997/997;
      s.dust.push({x:s.x+(n-.5)*8,y:s.y+Math.sin(n*TAU)*3,dx:-s.xv*.16+(n-.5)*18,dy:-s.yv*.08+Math.sin(n*31)*11,z:1+n*2,dz:14+n*18,life:.27+n*.26,speed});
    }
    while(s.dust.length>38)s.dust.shift();
  }
  function step(dt,i){
    s.time+=dt;
    if(s.fall>0){
      const slideTime=Math.min(s.fall,dt);
      s.xv*=Math.exp(-5.4*slideTime);s.yv*=Math.exp(-5.4*slideTime);
      s.spin=ease(s.spin,0,9,slideTime);
      s.crouch=ease(s.crouch,.53,8,slideTime);
      advanceOnIce(slideTime,0,false);
      s.fall=Math.max(0,s.fall-slideTime);
      return;
    }
    const len=clamp(Math.hypot(i.x,i.y),0,1), grounded=s.z<=.01;
    const aim=len>.07?Math.atan2(i.y,i.x):s.theta;
    const aiming=delta(s.theta,aim);
    const posture=clamp(i.ry,-1,1);
    const down=Math.max(0,posture), up=Math.max(0,-posture);
    // Down compresses the knees; the upward stroke must follow before the load is lost.
    // The short grace interval also makes separate keyboard presses and touch gestures work.
    if(grounded&&down>.20){
      s.spring=ease(s.spring,down,21,dt);
      s.extendUntil=s.time+.26;
    }else if(!grounded||s.time>s.extendUntil){
      s.spring=0;
    }
    const lift=grounded&&up>.26&&s.spring>.145;
    const compression=lift?0:clamp(down*.94-up*.16+s.bend*.56,-.11,1);
    s.crouch=ease(s.crouch,compression,lift||up>.25?22:14,dt);
    s.bend=ease(s.bend,0,7,dt);

    const desired=clamp(aiming*.92,-1,1);
    s.edge=ease(s.edge,desired,grounded?7:2,dt);
    const grip=clamp((Math.abs(s.edge)-.18)/.47,0,1);
    s.bite=ease(s.bite,grounded?grip:0,grounded?12:22,dt);

    const torque=clamp(i.r2,0,1)-clamp(i.l2,0,1);
    const stopSpin=Math.abs(torque)<.035;
    const rpm=torque*(grounded?6.6-1.6*clamp(s.speed/85,0,1):10.1);
    s.spin=ease(s.spin,stopSpin?0:rpm,stopSpin?(grounded?4.7:.72):(grounded?12:15),dt);
    const tuck=clamp(Math.abs(s.spin)/6.7,0,1);
    for(let j=0;j<2;j++)s.arms[j]=ease(s.arms[j],1-.84*tuck,13,dt);
    if(grounded){
      const bladeTurn=clamp(aiming,-2.05,2.05)*(s.speed<12?4:1.78+s.bite*.59-s.speed*.006);
      s.theta+=dt*bladeTurn;
      const ca=Math.cos(s.theta),sa=Math.sin(s.theta);
      const fore=s.xv*ca+s.yv*sa, lateral=-s.xv*sa+s.yv*ca;
      const friction=.41+.79*s.bite+.15*tuck;
      const thrust=68*len*clamp(.65+.35*Math.cos(aiming),.33,1);
      const f=clamp(fore*Math.exp(-dt*friction)+thrust*dt,-48,85);
      const l=lateral*Math.exp(-dt*(1.55+12*s.bite));
      s.sideSlip=Math.abs(l);
      s.xv=f*ca-l*sa;s.yv=f*sa+l*ca;
      if(lift){
        s.z=.1;
        s.zv=35+48*s.spring+9*up+s.speed*.14;
        s.spring=0;s.extendUntil=0;s.bend=0;
        s.previous=[null,null];
        spray(4,s.speed);
      }else if(s.speed>17&&s.bite>.52&&Math.floor((s.time-dt)*17)!==Math.floor(s.time*17)){
        spray(1,s.speed);
      }
    }else{
      s.xv*=Math.exp(-dt*.13);s.yv*=Math.exp(-dt*.13);
    }
    const spinning=clamp(Math.abs(s.spin)*.74+Math.abs(torque)*1.45,0,1);
    const settledFacing=s.theta+(grounded&&s.time<s.backwardUntil?Math.PI:0);
    s.facing+=dt*((1-spinning)*delta(s.facing,settledFacing)*5+s.spin);
    const previousZ=s.z;
    if(s.z>0){
      s.z+=s.zv*dt;s.zv-=176*dt;
      if(s.z<=0){
        s.z=0;s.zv=0;s.bend=.91;
        const travelSpeed=Math.hypot(s.xv,s.yv);
        const travel=travelSpeed>0?Math.atan2(s.yv,s.xv):s.theta;
        // A blade can glide forward or backward along its length, never
        // across it. Compare the drawn blade to momentum, not the stick.
        const lateralFraction=Math.abs(Math.sin(delta(s.facing,travel)));
        const moving=travelSpeed>7.5;
        if(moving&&lateralFraction>Math.sin(24*Math.PI/180)){
          s.fall=FALL_TIME;
          s.fallSide=Math.sign(s.xv)||Math.sign(Math.sin(delta(s.facing,travel)))||1;
          s.xv*=.56;s.yv*=.56;
          s.spring=0;s.extendUntil=0;s.edge=0;s.bite=0;
          spray(15,travelSpeed);
        }else{
          const retained=.94-lateralFraction*.12;
          s.xv*=retained;s.yv*=retained;
          if(moving){
            s.theta=travel;
            s.backwardUntil=Math.cos(delta(s.facing,travel))<0?s.time+.30:0;
          }
          s.spin*=.37;
          if(previousZ>.01)spray(6,travelSpeed);
        }
        s.previous=[null,null];
      }
    }
    advanceOnIce(dt,len,s.fall===0);
  }
  function advanceOnIce(dt,len,allowMarks){
    const nx=s.x+s.xv*dt,ny=s.y+s.yv*.59*dt;
    s.x=clamp(nx,21,W-21);s.y=clamp(ny,105,202);
    if(s.x!==nx)s.xv*=-.26;
    if(s.y!==ny)s.yv*=-.26;
    s.speed=Math.hypot(s.xv,s.yv);
    s.stride+=dt*(2.0+s.speed*.13)*clamp(len*.73+.30,0,1);
    const sk=performance(s);
    s.feet=sk.ground;
    for(let j=0;j<2;j++){
      const foot=sk.ground[j],prev=s.previous[j];
      if(!allowMarks||!foot.on){s.previous[j]=null;continue;}
      if(!prev){s.previous[j]={...foot};continue;}
      const d=Math.hypot(foot.x-prev.x,foot.y-prev.y);
      if(d<1.10)continue;
      if(d<9&&(s.speed>1.3||Math.abs(s.spin)>.22)){
        s.marks[j].push({ax:prev.x,ay:prev.y,bx:foot.x,by:foot.y,t:s.time,cut:foot.cut,power:clamp(.14+s.speed/147+(foot.cut?.53:0)+s.sideSlip*.006,0,1)});
        if(s.marks[j].length>380)s.marks[j].shift();
      }
      s.previous[j]={...foot};
    }
    for(const marks of s.marks)while(marks.length&&s.time-marks[0].t>27)marks.shift();
    s.dust=s.dust.filter(p=>{
      p.life-=dt;p.x+=p.dx*dt;p.y+=p.dy*dt;p.dz-=dt*66;p.z=Math.max(0,p.z+p.dz*dt);
      return p.life>0;
    });
  }
  function draw(c){
    rink(c,s.time);
    for(const path of s.marks)for(const m of path){
      c.globalAlpha=clamp(1-(s.time-m.t)/27,0,1)*(m.cut?.84:.40)*m.power;
      pixel(c,m.cut?"#416d82":"#7196a6",[m.ax,m.ay],[m.bx,m.by]);
      c.globalAlpha*=.73;
      pixel(c,"#ebebdc",[m.ax,m.ay+1],[m.bx,m.by+1]);
    }
    c.globalAlpha=1;
    const pose=performance(s);
    const age=FALL_TIME-s.fall;
    const rise=clamp((FALL_TIME-age)/.43,0,1), tip=clamp(age/.25,0,1);
    const fallen=s.fall>0?Math.min(rise*rise*(3-2*rise),tip*tip*(3-2*tip)):0;
    const drawBody=()=>{
      if(fallen>0){
        c.translate(-s.fallSide*fallen*12,-2*fallen);
        c.rotate(s.fallSide*fallen*1.52);
      }
      skater(c,pose);
    };
    c.save();
    c.translate(Math.round(s.x),Math.round(s.y+s.z*.18));
    c.scale(1,-.28);
    c.globalAlpha=.13;
    drawBody();
    c.restore();
    c.globalAlpha=.31-s.z*.004;
    oval(c,"#456981",s.x+2+s.z*.18,s.y+1,clamp(12-s.z*.08,6,12)+fallen*9,2+fallen);
    c.globalAlpha=1;
    for(const p of s.dust){
      c.globalAlpha=clamp(p.life*2,0,.8);
      shade(c,p.speed>32?"#f5f0d7":"#e2edf0",p.x,p.y-p.z,p.life>.3?2:1,1);
    }
    c.globalAlpha=1;
    c.save();
    c.translate(Math.round(s.x),Math.round(s.y-s.z));
    drawBody();
    c.restore();
  }
  const sensation=()=>s.z>.05?0:s.fall>0?clamp(s.speed/44+.12,0,.54):clamp((s.speed/87)*(.12+s.bite*.76)+s.sideSlip*.005+Math.abs(s.spin)*.025,0,1);
  return {state:s,step,draw,sensation};
}

export const ice={
  id:"pattinaggio-libero",title:"Pattinaggio libero",
  description:"Piega le ginocchia e distendile per staccarti dal ghiaccio. Ruota sul ghiaccio o in volo, ma allinea le lame alla traiettoria prima di toccare terra.",
  controls:"LS Guida · RS ↓ Piega / ↑ Distendi · ↓ poi ↑ Salta · L2 / R2 Ruota · Atterra in asse",
  create:createIce,
};
