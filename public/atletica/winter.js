const W=384,H=216, TAU=2*Math.PI;
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const ease=(v,w,k,t)=>w+(v-w)*Math.exp(-k*t);
const mod=(n,d)=>((n%d)+d)%d;
const rect=(c,color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));};
function line(c,color,w,...p) {
  c.strokeStyle=color;c.lineWidth=w;c.lineCap='square';c.lineJoin='bevel';c.beginPath();
  c.moveTo(Math.round(p[0]),Math.round(p[1]));
  for(let n=2;n<p.length;n+=2)c.lineTo(Math.round(p[n]),Math.round(p[n+1]));
  c.stroke();
}
function poly(c,color,...p) {
  c.fillStyle=color;c.beginPath();c.moveTo(Math.round(p[0]),Math.round(p[1]));
  for(let n=2;n<p.length;n+=2)c.lineTo(Math.round(p[n]),Math.round(p[n+1]));
  c.closePath();c.fill();
}
function dot(c,color,x,y,r) {
  c.fillStyle=color;c.beginPath();c.ellipse(Math.round(x),Math.round(y),r,Math.max(1,r*.48),0,0,TAU);c.fill();
}
const noise=n=>mod(Math.sin(n*127.1+4.7)*43758.5453,1);
function snowy(c,cam,night=false,forest=false) {
  rect(c,night?'#252d51':'#86bfd1',0,0,W,H);
  rect(c,night?'#3e4c69':'#b0d1d6',0,46,W,110);
  rect(c,night?'#60738f':'#e0e5d6',0,86,W,90);
  rect(c,night?'#ffd4ae':'#fff1c8',298,22,18,18);
  for(let i=0;i<5;i++){
    const x=mod(i*113-cam*.14,565)-82,y=39+noise(i)*21;
    rect(c,night?'#526583':'#bfdce0',x,y,48,3);
    rect(c,night?'#526583':'#bfdce0',x+11,y-3,23,3);
  }
  for(let j=0;j<2;j++){
    const z=cam*(.21+j*.14),start=Math.floor(z/115)-1;
    for(let i=start;i<start+6;i++){
      const x=i*115-z,y=86+j*22-noise(i+j*110)*31;
      poly(c,j?'#849db5':night?'#53657d':'#87a9bf',x-78,153,x,y,x+87,153);
      poly(c,j?'#bad0da':'#d7e6e9',x-35,y+31,x,y,x+34,y+33,x+11,y+20,x+4,y+29,x-8,y+18);
    }
  }
  if(forest){
    const shift=cam*.6,first=Math.floor(shift/26)-1;
    for(let n=first;n<first+18;n++){
      const x=n*26-shift+noise(n)*7,h=15+noise(n+65)*28,y=136+noise(n+4)*8;
      pine(c,x,y,h,n%3?'#3c6475':'#4c7986');
    }
  }
}
function pine(c,x,y,h,color) {
  rect(c,'#576479',x-1,y-h/2,2,h/2+3);
  for(let j=0;j<3;j++){
    const k=j/3,a=x-h*.26*(1+k),b=x+h*.26*(1+k),s=y-h+j*h*.23;
    poly(c,color,x,s,a,s+h*.39,b,s+h*.39);
    line(c,'#d7e5df',1,x,s+2,a+3,s+h*.33);
  }
}
function snowGround(c,cam,ground) {
  c.beginPath();c.moveTo(0,H);
  for(let x=0;x<=W;x+=2)c.lineTo(x,Math.round(ground(x+cam)));
  c.lineTo(W,H);c.fillStyle='#e3eceb';c.fill();
  for(let x=2;x<W;x+=2){
    const y=ground(x+cam),prev=ground(x-2+cam);
    line(c,'#8baabc',1,x-2,prev+2,x,y+2);
    line(c,'#fcf8e9',1,x-2,prev,x,y);
  }
  const i0=Math.floor(cam/13);
  for(let i=i0;i<i0+31;i++){
    const x=i*13-cam+noise(i)*11,y=ground(x+cam)+11+noise(i+2)*43;
    rect(c,i%3===0?'#f8f6e8':'#c3d6dc',x,y,i%3+2,1);
  }
}
function skiPerson(c,x,y,{pitch=0,k1=.2,k2=.2,open=0,phase=0,poles=0,coat='#ee6e55'}={}){
  c.save();c.translate(Math.round(x),Math.round(y));c.rotate(pitch);
  const a=Math.sin(phase), knee=(k1+k2)*.5, heel=7*knee;
  line(c,'#54768d',2,-14,0-open*4,11,-open*2,15,-2-open*2);
  line(c,'#ec9d54',2,-16,2+open*4,13,2+open*2,17,open*2);
  line(c,'#35506a',3,-3+a*5,-1,-1+4*k2+a*3,-6,-5-heel,-12+4*knee);
  line(c,'#22354c',3,4-a*6,1,6+5*k1-a*4,-5,-5-heel,-12+4*knee);
  line(c,coat,6,-5-heel,-12+4*knee,1+heel,-19+3*knee);
  line(c,'#f8b776',2,-4-heel,-14+4*knee,1+heel,-18+3*knee);
  const hx=5+heel, hy=-23+3*knee;
  rect(c,'#26364d',hx-3,hy-3,6,6);rect(c,'#f5c5a5',hx+1,hy-1,4,3);
  rect(c,'#f3d9b2',hx-3,hy-4,6,2);rect(c,'#34445c',hx+2,hy,3,1);
  const handX=8+heel+Math.sin(phase)*5+(poles?2:0),handY=-12+Math.cos(phase)*3;
  line(c,coat,3,1+heel,-18+3*knee,6+heel,-13,handX,handY);
  if(poles){
    line(c,'#536782',1,handX,handY,-11+Math.sin(phase)*8,3);
    line(c,'#536782',1,handX-6,handY-2,-15-Math.sin(phase)*6,2);
  }
  c.restore();
}
function flakes(c,u,t){
  for(let n=0;n<21;n++){
    const x=mod(noise(n+27)*W-n*.61*t-u*.11,W);
    const y=mod(noise(n+98)*H+t*(7+n%5),H-22);
    rect(c,n%5?'#e7eee6':'#fff9e8',x,y,n%5?1:2,1);
  }
}
function sign(c,x,y,key){
  line(c,'#5e6f80',2,x,y,x,y-14);rect(c,'#a85249',x-4,y-15,9,7);
  rect(c,'#ffe9c6',x-2+(key%3),y-13,3,2);
}
const jumpGround=x=>x<152?63+x*.32:x<195?111-(x-152)*.20:Math.min(186,102+(x-195)*.35);
function skiJump(){
  const s={x:65,y:jumpGround(65),vy:0,v:24,pitch:.25,open:0,phase:'ramp',land:0,mark:null,time:0};
  function reset(){
    Object.assign(s,{x:65,y:jumpGround(65),v:24,vy:0,pitch:.25,open:0,phase:'ramp',land:0,mark:null});
  }
  return {state:s,status:()=>s.mark===null?'':`${Math.max(0,(s.mark-195)*.28).toFixed(1)} m · ${s.phase==='glide'?'Atterraggio pulito':'Atterraggio scomposto'} · ✕ Riprova`,step(dt,i){
    s.time+=dt;
    const target=clamp(i.ry*.72+i.x*.35-.03,-.83,.8);
    s.open=ease(s.open,clamp((i.rx+1)*.38,0,1),5,dt);
    if(s.phase==='ramp') {
      s.v+=dt*(56-19*Math.abs(i.ry));s.x+=s.v*dt;s.y=jumpGround(s.x);
      s.pitch=ease(s.pitch,s.x<152?.32:-.2,12,dt);
      if(s.x>=195||i.ap&&s.x>145){
        s.phase='air';s.vy=-24-35*i.r2-(s.x>178?15:0);s.land=0;
      }
    } else if(s.phase==='air') {
      s.pitch=ease(s.pitch,target,5,dt);
      const lift=(72-80*Math.abs(s.pitch-.06))*(.36+.64*s.open)*clamp(s.v/70,0,1.35);
      s.vy+=(123-lift)*dt;s.v=ease(s.v,94-20*Math.abs(s.pitch),.7,dt);
      s.x+=s.v*dt;s.y+=s.vy*dt;
      if(s.x>197&&s.y>=jumpGround(s.x)){
        s.mark=s.x;s.y=jumpGround(s.x);s.phase=Math.abs(s.pitch-.3)<.45&&s.vy<145&&i.r2>.18?'glide':'tumble';
        s.land=1.6;
      }
    } else {
      s.x+=s.v*dt;s.v=ease(s.v,0,s.phase==='tumble'?4:2,dt);s.y=jumpGround(s.x);
      s.pitch=ease(s.pitch,s.phase==='tumble'?2.1:0,4,dt);
      s.land-=dt;
      if(s.land<0&&i.ap)reset();
    }
  },draw(c){
    const cam=Math.max(0,s.x-139);
    snowy(c,cam);snowGround(c,cam,jumpGround);
    for(let n=0;n<8;n++){
      const x=57+n*14,y=jumpGround(x);
      line(c,'#627e92',1,x-cam,y,x-cam,Math.max(44,y-9));line(c,'#f4e3bf',1,x-cam,y-9,x-cam+12,y-5);
    }
    sign(c,191-cam,jumpGround(191)-2,2);
    if(s.mark!==null){
      line(c,'#e88162',1,s.mark-cam,jumpGround(s.mark),s.mark-cam+21,jumpGround(s.mark+21)+4);
    }else if(s.phase==='air') {
      dot(c,'#8faebc',s.x-cam,jumpGround(s.x)+4,7);
      rect(c,'#f5edce',s.x-cam-17,s.y-18,2,1);
    }
    skiPerson(c,s.x-cam,s.y-1,{pitch:s.pitch,k1:.2,k2:s.phase==='glide'?.85:.22,open:s.phase==='air'?s.open:0});
    flakes(c,cam,s.time);
  }};
}
const bump=x=>145+15*Math.sin(x/47)-8*Math.cos(x/8)+3*Math.sin(x/4);
function moguls(){
  const s={x:20,z:0,vz:0,v:23,pitch:0,k1:0,k2:0,time:0,spray:[],tracks:[],last:0,lane:0};
  return {state:s,step(dt,i){
    s.time+=dt;s.k1=ease(s.k1,i.l2,12,dt);s.k2=ease(s.k2,i.r2,12,dt);
    const damp=clamp(s.k1*(.5-s.lane*.32)+s.k2*(.5+s.lane*.32),0,1),inc=(bump(s.x+3)-bump(s.x-3))/6;
    s.lane=ease(s.lane,i.x,4.6,dt);
    s.v=ease(s.v,57-23*Math.abs(s.lane)+inc*12,2,dt);
    const old=bump(s.x);s.x+=s.v*dt;const shift=bump(s.x)-old;
    const crest=(bump(s.x+6)+bump(s.x-6)-2*bump(s.x))/36;
    if(s.z<.1&&crest>.055&&damp<.58) s.vz=Math.max(s.vz,Math.min(49,crest*s.v*6)*(1-damp));
    s.vz-=115*dt;
    s.z+=s.vz*dt+shift;
    if(s.z<=0){
      if(s.vz<-17&&s.time-s.last>.05){
        s.last=s.time;
        for(let n=0;n<5;n++)s.spray.push({x:s.x,y:bump(s.x)-2,vx:-14-noise(n)*39,vy:-9-noise(n+2)*17,t:.42});
      }
      s.z=0;s.vz=Math.max(0,(Math.abs(s.vz)-11)*(1-damp)*.19);
    }
    s.pitch=ease(s.pitch,s.z>2?i.x*.29:Math.atan(inc)*.74+(s.k2-s.k1)*.33,7,dt);
    if(!s.tracks.length||s.x-s.tracks.at(-1).x>5){
      if(s.z<1)s.tracks.push({x:s.x,lane:s.lane});
      if(s.tracks.length>44)s.tracks.shift();
    }
    for(const f of s.spray){f.t-=dt;f.x+=f.vx*dt;f.y+=f.vy*dt;f.vy+=44*dt;}
    s.spray=s.spray.filter(f=>f.t>0);
  },draw(c){
    const cam=s.x-123;snowy(c,cam,true,true);snowGround(c,cam,bump);
    const k0=Math.floor(cam/68);
    for(let k=k0;k<k0+7;k++)sign(c,k*68-cam,bump(k*68)+10,k);
    for(let n=1;n<s.tracks.length;n++){
      const a=s.tracks[n-1],b=s.tracks[n];
      if(b.x-a.x>8)continue;
      line(c,'#a9c5d2',1,a.x-cam,bump(a.x)+4+a.lane*2,b.x-cam,bump(b.x)+4+b.lane*2);
    }
    for(const f of s.spray)rect(c,'#fff9e8',f.x-cam,f.y,2,2);
    dot(c,'#a1bdc8',125,bump(s.x)+5,8);
    skiPerson(c,123,bump(s.x)-s.z-1,{pitch:s.pitch,k1:s.k1,k2:s.k2,phase:s.time*3,coat:'#e77a62'});
    flakes(c,cam,s.time);
  }};
}
const bend=d=>.65*Math.sin(d/117)+.22*Math.sin(d/47)+.13*Math.sin(d/23);
function bobsled(){
  const s={d:0,v:52,x:0,vx:0,rattle:0,shove:0,flash:0,time:0,sparks:[]};
  return {state:s,step(dt,i){
    s.time+=dt;
    s.shove=ease(s.shove,i.x,5,dt);
    const curve=bend(s.d+23);
    s.v=ease(s.v,126+15*i.y-15*(Math.abs(s.shove))-(Math.abs(s.x)>.91?43:0),1.2,dt);
    s.d+=s.v*dt;
    s.vx+=dt*(s.shove*.96-curve*s.v*.009)*2.1;
    s.vx*=Math.exp(-2.2*dt);s.x+=s.vx*dt;
    s.flash=Math.max(0,s.flash-dt);
    if(Math.abs(s.x)>1){
      s.rattle=Math.min(1,Math.abs(s.vx)*1.1+.22);
      if(!s.flash){s.sparks.push({sign:Math.sign(s.x),t:.35});s.flash=.1;}
      s.vx*=-.23;s.x=Math.sign(s.x);
    }
    for(const f of s.sparks)f.t-=dt;s.sparks=s.sparks.filter(f=>f.t>0);
    s.rattle=ease(s.rattle,0,4,dt);
  },draw(c){
    snowy(c,s.d*.42,true);
    const horizon=87, bank=bend(s.d+27);
    const project=z=>{
      const scale=53/(z+39),near=1/(z*.012+1);
      const far=bend(s.d+z)*z*.85/(1+z*.007);
      return {x:192+(far-s.x*62)*near, y:horizon+103*scale*.72,w:148*scale*.66,h:28*scale, tilt:bank*14*scale};
    };
    for(let z=224;z>=0;z-=4){
      const f=project(z+4),n=project(z),stripe=mod(Math.floor((s.d+z)/15),2)===0;
      poly(c,stripe?'#b8cbd8':'#abc4d6',f.x-f.w,f.y-f.tilt,f.x+f.w,f.y+f.tilt,n.x+n.w,n.y+n.tilt,n.x-n.w,n.y-n.tilt);
      poly(c,stripe?'#e5ece8':'#d2dee0',f.x-f.w,f.y-f.tilt-f.h,f.x-f.w,f.y-f.tilt,n.x-n.w,n.y-n.tilt,n.x-n.w,n.y-n.tilt-n.h);
      poly(c,stripe?'#8aa3bd':'#95b0c1',f.x+f.w,f.y+f.tilt-f.h,f.x+f.w,f.y+f.tilt,n.x+n.w,n.y+n.tilt,n.x+n.w,n.y+n.tilt-n.h);
      if(z%12===0){
        line(c,'#f5efe0',1,f.x-f.w,f.y-f.tilt-f.h,n.x-n.w,n.y-n.tilt-n.h);
        line(c,'#e1d9bf',1,f.x+f.w,f.y+f.tilt-f.h,n.x+n.w,n.y+n.tilt-n.h);
      }
    }
    const shake=Math.sin(s.time*108)*s.rattle*3;
    c.save();c.translate(192+shake,216);c.rotate(s.shove*.1-bank*.06);
    poly(c,'#472e43',-115,8,-87,-45,-52,-58,52,-58,87,-45,115,8);
    poly(c,'#a43d45',-104,4,-78,-44,-46,-60,46,-60,78,-44,104,4);
    poly(c,'#eb6958',-76,-36,-46,-56,46,-56,76,-36,38,-42,-38,-42);
    poly(c,'#202e45',-53,-10,-42,-32,42,-32,53,-10,49,9,-49,9);
    line(c,'#f2b074',2,-51,-53,-42,-57,41,-57,54,-52);
    rect(c,'#e7d7a6',-6,-56,12,32);
    rect(c,'#515979',-20,-17,40,16);
    c.restore();
    for(let n=0;n<s.sparks.length;n++){
      const f=s.sparks[n];
      for(let j=0;j<6;j++)rect(c,j%2?'#f7d58b':'#f6efe0',192+f.sign*(95+(1-f.t)*41+noise(j)*17),160+j*4,3,1);
    }
  }};
}
function rink(c,d,indoor=false){
  if(indoor){
    rect(c,'#303a5c',0,0,W,H);rect(c,'#414d70',0,26,W,49);rect(c,'#566285',0,42,W,25);
    for(let n=0;n<11;n++){
      const x=n*37-4;
      rect(c,'#727f92',x,41,2,27);rect(c,n%3?'#b9d1da':'#f4dbb1',x+7,49,20,1);
    }
    poly(c,'#8da6bf',7,70,376,70,384,87,0,87);
    poly(c,'#c7e4ea',0,86,384,86,384,H,0,H);
    line(c,'#f8e8d0',3,1,82,383,82);
  }else{
    snowy(c,d*.35,true);
    rect(c,'#425c77',0,80,W,27);rect(c,'#7f91ae',0,91,W,10);
    for(let n=0;n<45;n++){
      const x=n*9-mod(d*.34,9),y=84+noise(n)*11;
      rect(c,['#e7c39f','#ac6c71','#7da9ba','#e2e8de'][n%4],x,y,3,4);
    }
    rect(c,'#eae2d0',0,102,W,5);rect(c,'#add2dc',0,107,W,H);
    rect(c,'#d4e4e6',0,155,W,3);rect(c,'#d7e6e7',0,194,W,2);
    const i0=Math.floor(d/48);
    for(let n=i0;n<i0+10;n++){
      const x=n*48-d;
      line(c,'#9bbacb',1,x-8,207,x,107);
      rect(c,'#83a3b8',x-4,178,4,1);
    }
  }
  for(let n=0;n<55;n++){
    rect(c,indoor?'#d8edef':'#c3dce2',mod(noise(n+57)*W-d,W),112+noise(n+6)*103,2+noise(n)*9,1);
  }
}
function bladeSkater(c,x,y,{cycle=0,lean=.25,push=0,turn=0,spin=0,arms=.5,coat='#c74e6c',lift=0}={}){
  const k=Math.cos(turn),f=Math.sin(cycle),head=-24+lean*5;
  c.save();c.translate(Math.round(x),Math.round(y-lift));c.scale(k<-.08?-1:1,1);
  let profile=.44+.56*Math.abs(k);
  c.scale(profile,1);
  line(c,'#667b9e',2,-6+f*10,1,1+f*10,1);
  line(c,'#ecf2e7',2,3-f*11,2,10-f*11,2);
  line(c,'#374f72',3,-3,-9,-5+f*5,-5,-3+f*10,-1);
  line(c,'#253951',3,3,-9,7-f*5,-4,7-f*11,0);
  line(c,coat,5,0,-10,lean*15,-18);
  line(c,'#f4b39b',2,lean*15,-18,lean*15+4,-19);
  const aa=Math.cos(spin)*arms*12,ab=Math.sin(spin)*arms*5;
  line(c,coat,2,lean*15,-17,lean*15-4-aa,-13+ab,lean*15-6-aa,-12+ab);
  line(c,coat,2,lean*15,-17,lean*15+4+aa,-14-ab,lean*15+6+aa,-12-ab);
  rect(c,'#303753',lean*15-2,head-3,6,5);
  rect(c,'#f8c79c',lean*15+1,head,4,3);
  rect(c,'#f1e2b9',lean*15-3,head-4,6,2);
  c.restore();
}
function speedSkating(){
  const s={d:0,v:0,edge:0,armed:[true,true],glide:0,cycle:0,lean:0,time:0,ghost:45,interval:0,paths:[]};
  return {state:s,step(dt,i){
    s.time+=dt;s.interval+=dt;
    for(const j of [0,1]){
      const v=j===0?i.l2:i.r2;
      if(v<.18)s.armed[j]=true;
      if(v>.43&&s.armed[j]){
        s.armed[j]=false;
        const cadence=clamp((s.interval-.18)*3.1,0,1);
        s.v+=1.3+(s.edge!==j+1?cadence*15.8:0);
        if(s.edge!==j+1)s.interval=0;
        s.edge=j+1;s.glide=.49;
        s.cycle=j===0?Math.PI/2:Math.PI*1.5;
      }
    }
    s.glide-=dt;s.v=ease(s.v,0,s.glide>0?.48:1.04,dt);
    const abrasion= i.l2>.45&&i.r2>.45;
    if(abrasion)s.v=ease(s.v,0,.62,dt);
    s.lean=ease(s.lean,i.x,6,dt);
    s.cycle=ease(s.cycle,s.edge===1?2.54:s.edge===2?5.68:0,3.8,dt);
    s.ghost+=(32+Math.sin(s.time*.65)*11)*dt;
    s.d+=s.v*dt;
    if(!s.paths.length||s.d-s.paths.at(-1).d>4){
      s.paths.push({d:s.d,l:s.lean+s.edge*.07});if(s.paths.length>36)s.paths.shift();
    }
    if(i.ap) Object.assign(s,{d:0,v:0,edge:0,glide:0,ghost:45,paths:[]});
  },draw(c){
    rink(c,s.d);
    for(let z=1;z<s.paths.length;z++){
      const a=s.paths[z-1],b=s.paths[z];
      line(c,'#90b8ca',1,119+a.d-s.d,181+a.l*5,119+b.d-s.d,181+b.l*5);
    }
    const other=119+s.ghost-s.d;
    if(other>-20&&other<410){
      dot(c,'#88adbd',other,139,8);
      bladeSkater(c,other,139,{cycle:s.time*7,lean:.53,arms:.12,coat:'#5576ad'});
    }
    dot(c,'#8cafbf',119,181+s.lean*5,10);
    bladeSkater(c,119,180+s.lean*5,{cycle:s.cycle,lean:.54,arms:s.glide>0?.14:.24});
    if(s.v>55) for(let j=0;j<6;j++)rect(c,'#e7eff0',107-noise(j+s.time)*24,181+j%3,2,1);
  }};
}
function freeSkating(){
  const s={x:192,y:160,theta:.4,v:0,angle:0,spin:0,z:0,vz:0,time:0,arms:1,crouch:0,tracks:[]};
  return {state:s,step(dt,i){
    s.time+=dt;
    const len=Math.hypot(i.x,i.y),onIce=s.z<.01;
    const aim=len>.08?Math.atan2(i.y,i.x):s.theta;
    const turn=Math.atan2(Math.sin(aim-s.theta),Math.cos(aim-s.theta));
    const armTarget=1-.87*(i.l2+i.r2)/2;
    s.arms=ease(s.arms,armTarget,9,dt);
    s.crouch=ease(s.crouch,i.a?.75:0,8,dt);
    if(onIce){
      s.theta+=clamp(turn,-2.4,2.4)*dt*(1.9-.83*clamp(s.v/100,0,1));
      s.v=ease(s.v,88*clamp(len,0,1)*(1-.28*Math.abs(turn)/Math.PI),len>.08?2.44:.64,dt);
      const torque=i.rx*(s.v*.019+1.62)+(i.r2-i.l2)*.73;
      s.spin=ease(s.spin,torque,3.5,dt);
      if(i.ap){s.vz=65+s.v*.3;s.z=.1;}
    }
    s.angle=mod(s.angle+s.spin/(.35+s.arms*.75)*dt,TAU);
    if(s.z>0){
      s.z+=s.vz*dt;s.vz-=175*dt;
      if(s.z<0){s.z=0;s.vz=0;s.v*=.87;}
    }
    const localTurn=onIce?i.rx*.18:0;
    s.x+=Math.cos(s.theta+localTurn)*s.v*dt;
    s.y+=Math.sin(s.theta+localTurn)*s.v*.47*dt;
    const px=clamp(s.x,14,W-14),py=clamp(s.y,104,201);
    if(px!==s.x||py!==s.y){s.v*=.87;s.x=px;s.y=py;}
    const old=s.tracks.at(-1);
    if(onIce&&(!old||Math.hypot(s.x-old.x,s.y-old.y)>2.1)){
      s.tracks.push({x:s.x,y:s.y,t:s.time});
      if(s.tracks.length>190)s.tracks.shift();
    }
  },draw(c){
    rink(c,0,true);
    const rinkMark=(color,x,y,rx,ry)=>{
      c.strokeStyle=color;c.lineWidth=1;c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.stroke();
    };
    rinkMark('#a0c6d8',192,151,50,24);rinkMark('#aecbd7',77,120,28,11);rinkMark('#aecbd7',307,120,28,11);
    line(c,'#dfbfc8',1,183,86,201,216);
    for(let n=1;n<s.tracks.length;n++){
      const a=s.tracks[n-1],b=s.tracks[n];
      if(s.time-a.t>7||b.t-a.t>.16)continue;
      line(c,'#a4c4d2',1,a.x,a.y,b.x,b.y);
    }
    dot(c,'#8caebe',s.x,s.y+2,9);
    const spinFactor=clamp(Math.abs(s.spin)*2,0,1);
    bladeSkater(c,s.x,s.y,{cycle:s.time*5*(1-spinFactor),lean:.08+s.crouch*.46,arms:s.arms,turn:s.theta*(1-spinFactor)+s.angle*spinFactor,spin:s.angle,lift:s.z,coat:'#af518d'});
  }};
}
const xcGround=x=>151+19*Math.sin(x/72)+8*Math.sin(x/32);
function woodland(){
  const s={x:20,v:0,time:0,over:[false,false],droops:[0,0],phase:0,imprints:[],cadence:0};
  return {state:s,step(dt,i){
    s.time+=dt;s.cadence+=dt;
    const grade=(xcGround(s.x+4)-xcGround(s.x-4))/8;
    const pushes=[];
    for(const j of [0,1]){
      const v=j===0?i.l2:i.r2;
      if(v>.40&&!s.over[j]){s.over[j]=true;pushes.push(j);s.droops[j]=1;}
      if(v<.22)s.over[j]=false;
      s.droops[j]=ease(s.droops[j],.24*v,5,dt);
    }
    if(pushes.length){
      const double=pushes.length===2||s.cadence<.12;
      const gain=double?16+grade*19:11-grade*10;
      s.v+=Math.max(3,gain)*(s.cadence<.12&&!double?.32:1);
      s.cadence=0;
    }
    const skating=i.x*(1+s.v*.019);
    s.v=clamp(s.v+dt*(grade*36+skating*2.7),0,102);
    s.v=ease(s.v,0,(grade>.17?.27:.62)+(i.y<-.3?.92:0),dt);
    s.x+=s.v*dt;s.phase+=s.v*dt*.14;
    if(!s.imprints.length||s.x-s.imprints.at(-1)>7){s.imprints.push(s.x);if(s.imprints.length>35)s.imprints.shift();}
  },draw(c){
    const cam=s.x-122;snowy(c,cam,false,true);snowGround(c,cam,xcGround);
    const first=Math.floor(cam/59)-1;
    for(let i=first;i<first+9;i++){
      const xx=i*59+noise(i+4)*29,ly=xcGround(xx);
      const ht=17+noise(i+73)*32;
      pine(c,xx-cam,ly+5,ht,i%2?'#527984':'#678d93');
      if(i%4===0)sign(c,xx-cam+18,ly+4,i);
    }
    for(const x of s.imprints){
      rect(c,'#a6c1ca',x-cam-4,xcGround(x)+4,7,1);
      rect(c,'#b3c9ce',x-cam,xcGround(x)+8,6,1);
    }
    const tilt=Math.atan((xcGround(s.x+2)-xcGround(s.x-2))/4);
    skiPerson(c,122,xcGround(s.x)-1,{pitch:tilt,k1:s.droops[0],k2:s.droops[1],phase:s.phase,poles:1,coat:'#dd985a'});
    const near=Math.floor(cam/71)-1;
    for(let i=near;i<near+8;i++){
      const x=i*71+noise(i)*47;
      if(x-cam<100||x-cam>147) pine(c,x-cam,xcGround(x)+57,19+noise(i+73)*35,'#406c78');
    }
    flakes(c,cam,s.time);
  }};
}
export const winter=[
  {id:'trampolino',title:'Trampolino',description:'Entra in volo sulle Alpi, distendi gli sci e assorbi il contatto con la neve.',controls:'✕ Stacco/Riprova · LS/RS y Assetto · RS x Apertura sci · R2 Ginocchia',create:skiJump},
  {id:'gobbe',title:'Freestyle sulle gobbe',description:'Scendi in un pendio ondulato. Le due ginocchia fanno la differenza tra rimbalzo e presa.',controls:'LS Sposta il peso · L2 Ginocchio sinistro · R2 Ginocchio destro',create:moguls},
  {id:'bob',title:'Bob',description:'Entra nella curva con la slitta, cerca un appoggio alto e lasciati riportare in basso.',controls:'LS Sposta il peso / inclina',create:bobsled},
  {id:'pattinaggio-velocita',title:'Pattinaggio di velocità',description:'Spingi e lascia scorrere una lama sola. Colpi alternati e glissate lunghe danno velocità.',controls:'L2/R2 Spinte alternate · LS Trasferisci peso · ✕ Riprova',create:speedSkating},
  {id:'pattinaggio-libero',title:'Pattinaggio libero',description:'Una pista vuota per tirare linee sul ghiaccio. Braccia chiuse per stringere il giro; aperte per smorzarlo.',controls:'LS Lama · RS Rotazione · L2/R2 Stringi le braccia · ✕ Salta',create:freeSkating},
  {id:'fondo',title:'Fondo nel bosco',description:'Alterna i bastoncini nella salita, poi spingi insieme in discesa e lascia correre gli sci.',controls:'L2/R2 Bastoncini · LS x Passo · LS ↑ Frena',create:woodland}
];
