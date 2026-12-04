const W=384,H=216,FLOOR=354,REACH=55;
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const ease=(a,b,k,dt)=>b+(a-b)*Math.exp(-k*dt);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const rand=n=>{const x=Math.sin(n*36.213+91.17)*43758.5453;return x-Math.floor(x);};
const holdRows=[
  [335,[132,165,202,229,264]],[311,[118,149,185,217,248,283]],[285,[110,137,171,205,234,265,299]],
  [259,[124,153,184,218,250,283]],[231,[110,135,169,200,234,270,296]],
  [203,[122,154,186,219,251,282]],[175,[110,138,169,203,238,270]],
  [146,[128,155,185,215,253]],[117,[139,169,202,231,256]],
  [91,[149,179,210,239]],[69,[160,191,222]],[55,[178,204]],
];
const holds=holdRows.flatMap(([y,row],r)=>row.map((x,j)=>({x,y:y+Math.round((rand(r*29+j)-.5)*7),
  w:8+Math.floor(rand(r*73+j)*10),tone:(r+j)%3,shape:(r*3+j)%5})));
const outline=[[103,FLOOR],[86,314],[83,271],[96,226],[90,201],[98,173],[113,142],[126,104],[144,69],[157,43],[172,37],[203,33],[223,42],[240,65],[260,101],[266,136],[278,157],[288,190],[305,223],[310,264],[314,295],[300,FLOOR]];
function rect(c,color,x,y,w=1,h=1){c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));}
function path(c,p){
  c.beginPath();c.moveTo(Math.round(p[0][0]),Math.round(p[0][1]));
  for(let i=1;i<p.length;i++)c.lineTo(Math.round(p[i][0]),Math.round(p[i][1]));
  c.closePath();
}
function poly(c,color,p){path(c,p);c.fillStyle=color;c.fill();}
function line(c,color,width,...p){
  c.beginPath();c.moveTo(Math.round(p[0]),Math.round(p[1]));
  for(let i=2;i<p.length;i+=2)c.lineTo(Math.round(p[i]),Math.round(p[i+1]));
  c.lineWidth=width;c.lineCap="square";c.lineJoin="bevel";c.strokeStyle=color;c.stroke();
}
function ellipse(c,color,x,y,rx,ry){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();
}
function rock(c,cam){
  const shift=points=>points.map(([x,y])=>[x,y-cam]);
  poly(c,"#454d57",shift(outline));
  c.save();
  path(c,shift(outline));c.clip();
  const facets=[
    ["#7d8077",[[95,341],[79,270],[122,197],[114,147],[155,85],[160,41],[198,34],[202,98],[170,194],[185,267],[170,335]]],
    ["#989484",[[110,296],[122,201],[152,161],[141,123],[170,60],[194,47],[187,96],[156,222],[146,255],[149,299]]],
    ["#a9a090",[[104,280],[123,219],[139,204],[129,252],[115,281]]],
    ["#686c67",[[168,349],[178,277],[169,211],[197,145],[216,100],[228,57],[253,81],[265,140],[231,196],[236,260],[207,320]]],
    ["#6f736e",[[236,349],[247,286],[228,226],[249,173],[266,129],[291,177],[309,257],[303,327]]],
    ["#546062",[[274,350],[278,294],[259,253],[270,224],[299,205],[316,260],[315,341]]],
    ["#b2a898",[[154,82],[168,45],[195,34],[219,40],[225,51],[198,47],[178,53]]],
  ];
  for(const [color,p] of facets)poly(c,color,shift(p));
  for(let i=0;i<380;i++){
    const x=89+rand(i*3+13)*234,y=37+rand(i*19+77)*317;
    if(y-cam<-8||y-cam>H+8)continue;
    const r=rand(i*11+23);
    rect(c,r>.83?"#a29d87":r>.56?"#7f8277":r>.31?"#6a716c":"#5d6563",x,y-cam,1+rand(i*41)*4,1+Math.floor(rand(i+20)*2));
  }
  for(const p of [
    [117,336,136,317,132,299,150,281,149,253],[91,231,118,226,137,210,154,217,174,197,173,177],
    [151,163,175,150,170,133,195,121,207,96],[143,101,171,89,181,64,200,56],
    [206,349,222,323,219,298,246,273,239,250,259,227],[241,209,272,192,269,175,288,158],
    [278,340,297,321,288,301,318,279],[188,284,203,258,197,239,218,219,214,177],
  ]){
    const q=p.map((v,i)=>i%2?v-cam:v);
    line(c,"#4f595a",2,...q);
    line(c,"#909084",1,...q.map((v,i)=>i%2?v+2:v));
  }
  for(let i=0;i<26;i++){
    const x=100+rand(i*3+154)*210,y=40+rand(i*31+21)*308-cam;
    const w=4+rand(i*11+7)*11;
    if(y<0||y>H)continue;
    for(let n=0;n<6;n++)rect(c,n%3?"#8e9076":"#aaa287",x+(rand(i*42+n)-.5)*w*2,y+(rand(i*97+n)-.5)*7,n%3+1,1);
  }
  c.restore();
}
function scenery(c,cam){
  rect(c,"#747f87",0,0,W,H);
  for(let i=0;i<12;i++){
    const colors=["#576983","#62758b","#718393","#81949a","#94a4a2","#a4afa2","#b0b4a1","#bcb9a2","#c3baa0","#cbbda3","#d0c0a3","#d4c3a5"];
    rect(c,colors[i],0,i*20,W,20);
  }
  for(let n=0;n<7;n++){
    const x=rand(n*93+1)*W,y=18+rand(n*17+2)*78-cam*.12;
    rect(c,"#b5b4aa",x,y,19+rand(n+70)*43,2);
    rect(c,"#c0bbad",x+5,y-2,24,2);
  }
  for(let n=0;n<9;n++){
    const x=n*57-23,y=112-cam*.18-rand(n+200)*56;
    poly(c,"#777f83",[[x-42,y+66],[x+10,y],[x+30,y+22],[x+58,y+59],[x+88,y+68],[x+88,H],[x-42,H]]);
    poly(c,"#939b98",[[x+2,y+11],[x+10,y],[x+29,y+22],[x+19,y+18],[x+13,y+20]]);
  }
  for(let n=0;n<46;n++){
    const x=n*9,y=139-cam*.29+rand(n+515)*27,h=10+rand(n+93)*29;
    poly(c,n%3?"#647573":"#536864",[[x,y-h],[x-6,y],[x+6,y]]);
    rect(c,"#586963",x,y-8,1,13);
  }
  rect(c,"#777761",0,FLOOR-cam,W,H);
  for(let i=0;i<47;i++){
    const x=rand(i*22)*W,y=FLOOR+4+rand(i*63)*37-cam;
    rect(c,i%2?"#958870":"#636b60",x,y,2+i%4,1);
  }
}
function makeState(){
  return {x:192,y:FLOOR-24,vx:0,vy:0,cam:FLOOR-183,time:0,dust:[],
    landed:0, hands:[{x:170,y:FLOOR-37,grip:null,pressure:0,want:null,slip:0},{x:214,y:FLOOR-37,grip:null,pressure:0,want:null,slip:0}],
    feet:[{x:184,y:FLOOR,hold:null},{x:200,y:FLOOR,hold:null}],
    strain:0,turn:0,load:0};
}
function nearest(x,y,bx,by,other,side){
  let best=null,score=17;
  for(const h of holds){
    if(h===other||Math.hypot(h.x-(bx+side*7),h.y-(by-15))>REACH+2)continue;
    const d=Math.hypot(h.x-x,(h.y-y)*1.07);
    if(d<score){score=d;best=h;}
  }
  return best;
}
function footTarget(x,y,old,used){
  if(y>=FLOOR-25)return null;
  let best=null,score=22;
  const wantedY=y+20;
  for(const h of holds){
    if(h===used||h.y<y+5||h.y>y+34)continue;
    const d=Math.hypot((h.x-x)*.87,(h.y-wantedY)*1.18)-(h===old?5:0);
    if(d<score){score=d;best=h;}
  }
  return best;
}
export function createClimb(){
  const s=makeState();
  function dust(x,y,n){
    for(let i=0;i<n;i++){
      const v=rand(s.time*1000+i*19);
      s.dust.push({x,y,vx:(v-.5)*35,vy:-5-rand(s.time*70+i*11)*24,t:.25+v*.45});
    }
  }
  function step(raw,input){
    const dt=clamp(raw,0,.045);
    s.time+=dt;s.landed=Math.max(0,s.landed-dt);
    for(const d of s.dust){d.x+=d.vx*dt;d.y+=d.vy*dt;d.vy+=65*dt;d.t-=dt;}
    s.dust=s.dust.filter(d=>d.t>0);
    const sticks=[[input.x||0,input.y||0],[input.rx||0,input.ry||0]];
    const pressure=[input.l2||0,input.r2||0];
    for(let i=0;i<2;i++){
      const h=s.hands[i],sign=i===0?-1:1, [ix,iy]=sticks[i];
      h.pressure=pressure[i];
      h.slip=Math.max(0,h.slip-dt);
      if(h.grip&&pressure[i]<.21)h.grip=null;
      if(h.grip){
        h.x=h.grip.x;h.y=h.grip.y;h.want=h.grip;
      }else{
        let dx=sign*15+ix*39,dy=-18+iy*37;
        const r=Math.max(1,Math.hypot(dx-sign*7,dy+15)/REACH);
        dx=sign*7+(dx-sign*7)/r;dy=-15+(dy+15)/r;
        const x=s.x+dx,y=s.y+dy;
        h.x=ease(h.x,x,18,dt); h.y=ease(h.y,y,18,dt);
        h.want=nearest(h.x,h.y,s.x,s.y,s.hands[1-i].grip,sign);
        if(h.want&&pressure[i]>.47&&h.slip===0){
          h.grip=h.want;h.x=h.grip.x;h.y=h.grip.y;
          dust(h.x,h.y,3);
        }
      }
    }
    const contact=[];
    for(let i=0;i<2;i++){
      const f=s.feet[i],x=s.x+(i===0?-12:12)+sticks[i][0]*3;
      f.hold=footTarget(x,s.y,f.hold,i===1?s.feet[0].hold:null);
      f.x=ease(f.x,f.hold?.x??x,15,dt);
      f.y=ease(f.y,f.hold?.y??Math.min(FLOOR,s.y+25+Math.sin(s.time*7+i)*2),15,dt);
      contact.push(f.hold&&dist(f,f.hold)<5?f.hold:null);
    }
    const active=s.hands.map((h,i)=>h.grip?i:-1).filter(i=>i>=0);
    if(active.length){
      let tx=0,ty=0;
      const braced=contact.filter(Boolean).length;
      for(const i of active){
        const h=s.hands[i],a=h.grip,sign=i===0?-1:1,[ix,iy]=sticks[i];
        // An anchored arm transfers the hip toward its stroke, not the hand.
        tx+=a.x-sign*15+ix*35;
        ty+=a.y+27+iy*24;
      }
      tx/=active.length;ty/=active.length;
      s.vx=ease(s.vx,clamp((tx-s.x)*6.5,-95,95),9,dt);
      s.vy=ease(s.vy,clamp((ty-s.y)*7,-99,99)+(active.length===1&&braced===0?8:0),9,dt);
      let strain=0;
      for(const i of active){
        const h=s.hands[i],a=h.grip,sign=i===0?-1:1;
        const b={x:s.x+sign*7,y:s.y-15}, arm=dist(b,a);
        const lateral=Math.abs(a.x-s.x);
        const burden=active.length===1
          ?clamp((lateral-15)/48,0,1)*.86+clamp((arm-24)/35,0,1)*.4+(braced?0:.19)
          :clamp((arm-35)/24,0,1)*.58;
        strain=Math.max(strain,burden);
        if(burden>.38+h.pressure*.64 || arm>REACH+8){
          h.grip=null;h.slip=.27;s.vy=Math.max(s.vy,35);
          dust(h.x,h.y,6);
        }
      }
      s.strain=ease(s.strain,strain,10,dt);
    }else{
      s.vy=Math.min(179,s.vy+221*dt);
      s.vx=ease(s.vx,(sticks[0][0]+sticks[1][0])*28,3.8,dt);
      s.strain=ease(s.strain,0,9,dt);
    }
    s.x=clamp(s.x+s.vx*dt,98,300);
    s.y=Math.max(59,s.y+s.vy*dt);
    if(s.y>=FLOOR-24){
      if(s.vy>55){s.landed=.27;dust(s.x,FLOOR-4,9);}
      s.y=FLOOR-24;if(s.vy>0)s.vy=0;
    }
    const left=s.hands[0].grip,right=s.hands[1].grip;
    const bearing=left&&!right?-1:right&&!left?1:0;
    const supported=(s.feet[1].hold?1:0)-(s.feet[0].hold?1:0);
    s.load=ease(s.load,bearing,8,dt);
    s.turn=ease(s.turn,clamp(-s.vx*.028+s.load*2+supported*.8,-4,4),7,dt);
    s.cam=ease(s.cam,clamp(s.y-132,0,FLOOR-183),4.3,dt);
  }
  function draw(c){
    const cam=Math.round(s.cam);
    scenery(c,cam);rock(c,cam);
    if(FLOOR-cam<H+12){
      const y=FLOOR-cam;
      ellipse(c,"#636c64",195,y+4,116,8);
      poly(c,"#485961",[[115,y-5],[276,y-5],[288,y+4],[282,y+10],[110,y+10],[103,y+4]]);
      poly(c,"#d39362",[[115,y-7],[276,y-7],[286,y+1],[106,y+1]]);
      rect(c,"#8a6158",108,y+2,177,6);
      rect(c,"#eab47f",119,y-6,153);
      rect(c,"#60757a",190,y-6,4,8);
      for(const x of [126,257])rect(c,"#5a5a61",x,y+5,18,2);
    }
    for(const h of holds){
      const y=h.y-cam;
      if(y<-7||y>H+7)continue;
      const w=h.w*.5, cut=h.shape*.68, active=s.hands.find(hand=>hand.grip===h), hover=s.hands.find(hand=>!hand.grip&&hand.want===h);
      poly(c,"#48504f",[[h.x-w-2,y+1],[h.x+w+2,y+1],[h.x+w-cut,y+4],[h.x-w+2,y+5]]);
      poly(c,["#989486","#858579","#a49785"][h.tone],[[h.x-w,y],[h.x-w+3+cut,y-2],[h.x+w-2,y-2-cut*.3],[h.x+w,y+1],[h.x+w-cut,y+3],[h.x-w+2,y+2]]);
      line(c,active?"#e9d8b7":hover?"#e6d9ba":"#b9ae98",1,h.x-w+3+cut,y-2,h.x+w-2,y-2-cut*.3);
      if(h.shape%2===0)rect(c,"#7f8275",h.x-w,y+1,3,1);
      if(active||hover){rect(c,active?"#f1e5ca":"#d4c5a1",h.x-w,y-4,2,1);rect(c,"#e6d5b5",h.x+w-2,y-4,2,1);}
    }
    const x=s.x,y=s.y-cam+Math.sin(s.landed/.27*Math.PI)*4;
    const tilt=clamp((s.hands[0].y-s.hands[1].y)*.095+s.turn*.48,-5,5);
    const torso=x+s.turn, hips=x-s.turn*.44;
    c.save(); c.globalAlpha=.32;
    ellipse(c,"#343c42",torso+5,y-7,11,20);
    for(const h of s.hands)line(c,"#343c42",3,torso+5,y-15,h.x+4,h.y-cam+3);
    c.restore();
    for(let i=0;i<2;i++){
      const sign=i===0?-1:1, f=s.feet[i], fx=f.x,fy=f.y-cam;
      const hx=hips+sign*5,hy=y-3,dx=fx-hx,dy=fy-hy-1,span=Math.max(1,Math.hypot(dx,dy));
      const bend=Math.sqrt(Math.max(0,14*14-Math.min(span,28)**2*.25));
      const kx=(hx+fx)*.5+sign*dy/span*bend,ky=(hy+fy)*.5-sign*dx/span*bend;
      line(c,"#263644",6,hx,hy,kx,ky,fx,fy-2);
      line(c,i===0?"#647989":"#4d667a",3,hx,hy-1,kx,ky-1,fx,fy-3);
      line(c,"#87908c",1,hx-2,hy,kx-2,ky-1);
      const toe=sign*(f.hold?4:2);
      line(c,f.hold||f.y>FLOOR-1?"#c77d58":"#715949",3,fx-1,fy-4,fx+toe,fy-2);
      line(c,"#25353c",2,fx-2,fy,fx+toe+sign,fy);
      if(f.hold)rect(c,"#d4ad80",fx+toe-1,fy-2,3,1);
    }
    for(let i=0;i<2;i++){
      const sign=i===0?-1:1,h=s.hands[i],hx=h.x,hy=h.y-cam;
      const sx=torso+sign*7,sy=y-16+sign*tilt;
      const d=Math.hypot(hx-sx,hy-sy);
      const bend=Math.sqrt(Math.max(0,17*17-Math.min(d,34)**2*.25))*.76;
      const ex=(hx+sx)*.5+sign*bend,ey=(hy+sy)*.5+bend*.66;
      line(c,"#694c4c",5,sx,sy,ex,ey,hx,hy);
      line(c,"#d99c78",3,sx,sy-1,ex,ey-1,hx,hy);
      rect(c,h.grip?"#eddebd":"#dfa987",hx-2,hy-2,h.grip?5:4,h.grip?4:3);
      if(h.grip){
        for(let finger=0;finger<3;finger++)rect(c,"#b17f65",hx-2+finger*2,hy+1,1,2);
        rect(c,"#fff1c8",hx-2,hy-2,4,1);
      }else rect(c,"#ad7763",hx-1+sign,hy,2,1);
    }
    poly(c,"#51373f",[[torso-10,y-19-tilt],[torso+9,y-19+tilt],[hips+6,y-2],[hips-6,y-2]]);
    poly(c,"#a35750",[[torso-8,y-18-tilt],[torso+7,y-18+tilt],[hips+5,y-5],[hips-5,y-5]]);
    poly(c,"#c37562",[[torso-8,y-18-tilt],[torso-1,y-17],[hips-2,y-6],[hips-5,y-5]]);
    line(c,"#de8264",2,torso-7,y-17-tilt,torso+5,y-17+tilt);
    line(c,"#87505a",1,torso+3,y-14,hips+3,y-7);
    rect(c,"#313d48",hips-6,y-7,12,4);
    rect(c,"#b9a784",hips-3,y-7,4,2);
    const neck=torso+s.load;
    rect(c,"#362f3a",neck-4,y-24,8,8);
    rect(c,"#b58468",neck-3,y-22,6,5);
    rect(c,"#d8a779",neck-5,y-25,10,4);
    rect(c,"#f0bf88",neck-3,y-26,6,2);
    rect(c,"#7d635b",neck-4,y-21,8,1);
    line(c,"#4f5c5b",1,hips+4,y-8,hips+7,y-3);
    rect(c,"#5a6161",hips+5,y-6,5,6);
    rect(c,"#d3bf99",hips+6,y-7,3,2);
    for(const d of s.dust)rect(c,d.t>.25?"#e8dbc1":"#aea795",d.x,d.y-cam,1+d.t,1);
  }
  return {state:s,step,draw,sensation:()=>clamp(s.strain*.28+s.dust.length*.016,0,1)};
}

export const climb={
  id:"arrampicata",title:"Arrampicata",
  description:"Un masso, due mani. Aggancia la roccia, sposta il peso e cerca da solo la prossima presa.",
  controls:"LS / RS muovi ciascuna mano · L2 / R2 stringi · Levetta con mano agganciata: sposta il peso",
  create:createClimb,
};
