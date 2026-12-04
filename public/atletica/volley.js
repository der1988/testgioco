const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const NET = 27, GRAVITY = 126, BASE = 100, HALF = 43;
const TRACK_LIFE=17, TRACK_LIMIT=200, STRIDE=7.6;
const lerp=(a,b,t)=>a+(b-a)*t;
const aim=(x=0,y=0)=>{
  const radius=Math.min(1,Math.hypot(x,y));
  return {x:clamp(x,-1,1),y:clamp(y,-1,1),intent:radius<.06?0:Math.min(1,radius/.57)};
};
const xpix = (x,y) => Math.round(192 + x*1.40 + y*.32);
const ypix = (y,z=0) => Math.round(143 + y*.58 - z*.93);
const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
const ink = (c, color, x,y,w,h) => {
  c.fillStyle=color;
  c.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));
};
function line(c, color, x1,y1,x2,y2, width=1) {
  c.strokeStyle=color; c.lineWidth=width; c.beginPath();
  c.moveTo(Math.round(x1)+.5,Math.round(y1)+.5);
  c.lineTo(Math.round(x2)+.5,Math.round(y2)+.5); c.stroke();
}
function createVolley() {
  const rand = (() => {
    let n=6803;
    return () => {n=(1664525*n+1013904223)>>>0;return n/4294967296;};
  })();
  const players = [
    {x:-78,y:12,homeX:-70,homeY:15,team:0,human:true},
    {x:-31,y:-14,homeX:-29,homeY:-15,team:0,human:false},
    {x:62,y:16,homeX:64,homeY:17,team:1,human:false},
    {x:30,y:-15,homeX:30,homeY:-16,team:1,human:false},
  ].map((p,id)=>({...p,id,z:0,jv:0,dx:0,dy:0,phase:0,pose:"idle",poseTime:0,face:p.team?-1:1,toStep:STRIDE*.65,foot:id%2?1:-1}));
  const human=players[0], ball={x:0,y:0,z:0,vx:0,vy:0,vz:0};
  const state={
    players,ball,phase:"serve",score:[0,0],receiving:1,contacts:0,expected:2,
    server:0,t:0,pointTimer:0,call:"X · Batti",last:null,
    spark:[],tracks:[],lastHit:-1,spin:0
  };
  let armedJump=true, buffer=null, lock=0, cpuServe=1.5, reaction=0, airMode=false;
  const teamSign=t=>t===0?-1:1;
  const resetPlayers=()=>{
    for(const p of players) Object.assign(p,{x:p.homeX,y:p.homeY,z:0,jv:0,phase:0,poseTime:0,dx:0,dy:0,toStep:STRIDE*.65});
  };
  function serveBall() {
    const p=players[state.server];
    Object.assign(ball,{x:p.x+p.face*3,y:p.y,z:14,vx:0,vy:0,vz:0});
  }

  function announce(s,t=.72) {state.call=s; state.pointTimer=t;}
  function jump(p,strength=1) {
    if(p.z>0 || p.jv>0) return;
    p.jv=39+16*strength;p.pose="block";p.poseTime=.45;
  }
  function launch(dx,dy,landZ,seconds) {
    ball.vx=(dx-ball.x)/seconds;ball.vy=(dy-ball.y)/seconds;
    ball.vz=(landZ-ball.z)/seconds+GRAVITY*seconds/2;
    airMode=true;
  }
  function landing(z=0) {
    const disc=ball.vz**2+2*GRAVITY*(ball.z-z);
    const t=disc<0 ? 0 : (ball.vz+Math.sqrt(disc))/GRAVITY;
    return {x:ball.x+ball.vx*t,y:ball.y+ball.vy*t,t};
  }
  function serve(ax=0,ay=0) {
    const p=players[state.server], defending=1-p.team;
    const target=players[defending===0?0:2];
    state.receiving=defending; state.expected=target.id; state.contacts=0;
    state.lastHit=p.id;state.phase="rally";lock=.1;reaction=.08;
    p.pose="spike";p.poseTime=.38;
    const stick=aim(ax,ay);
    const dir=teamSign(defending);
    const dx=dir*lerp(69,59+stick.x*dir*36,stick.intent);
    const dy=lerp(target.homeY,stick.y*41,stick.intent);
    // Keep the receiver's intended touch above the sand, not the landing itself.
    const seconds=1.53+stick.intent*(Math.abs(dx)*.0015);
    launch(dx,dy,10,overNet(dx,10,seconds));
    announce("Battuta");
  }
  function point(winner,reason) {
    state.score[winner]++;
    state.phase="point";airMode=false;state.last={winner,reason};
    state.server=winner===0?0:2;
    state.expected=winner===0?2:0;
    state.rallyEnd=2.1;
    let [a,b]=state.score;
    if(Math.max(a,b)>=11 && Math.abs(a-b)>=2) {
      state.phase="match";
      announce(winner===0?"Set vinto · X rimatch":"Set agli avversari · X rimatch",Infinity);
    } else announce(reason+" · "+(winner===0?"Punto blu":"Punto rosso"),2.1);
  }
  function begin() {
    state.phase="serve";state.contacts=0;state.lastHit=-1; airMode=false; lock=0;
    resetPlayers();
    const p=players[state.server];
    p.x=teamSign(p.team)*(BASE+3);p.y=9;
    cpuServe=1.4;buffer=null;serveBall();
    announce(p.human?"X · Batti":"Ricevi la battuta",Infinity);
  }
  function overNet(x, endZ, seconds) {
    const f=-ball.x/(x-ball.x);
    if(!(f>0&&f<1)) return seconds;
    // At the net the ballistic height is the interpolation between the contact
    // and destination heights plus the arc. Low and short shots need more arc.
    const needed=NET+3-lerp(ball.z,endZ,f);
    const minTime=Math.sqrt(Math.max(0,2*needed/(GRAVITY*f*(1-f))));
    return Math.max(seconds,minTime);
  }
  function contactTarget(p,kind,ax=0,ay=0) {
    const own=p.team, opp=1-own, dir=-teamSign(own), mate=players[p.id^1];
    const passing=state.contacts<2 && kind!=="spike" && kind!=="block";
    const stick=aim(ax,ay);
    if(passing) {
      const first=kind==="bump";
      const autoX=teamSign(own)*(first?28:22);
      // Aimed passes originate from the exact contact, not a few pixels
      // around the teammate. Neutral stick keeps the simple assisted pass.
      const x=clamp(lerp(autoX,ball.x+stick.x*72,stick.intent),own?5:-97,own?97:-5);
      const y=clamp(lerp(mate.y,ball.y+stick.y*62,stick.intent),-43,43);
      const endZ=first?11:21;
      const seconds=(first?.99:1.04)+stick.intent*.16*clamp(distance({x,y},ball)/100,0,1);
      return {x,y,endZ,seconds,receiver:mate,passing};
    }
    const receiver=players[opp===0?(p.id%2===0?0:1):(p.id%2===0?2:3)];
    if(!p.human){
      const x=dir*(kind==="spike"?72:61);
      const y=clamp(lerp(receiver.homeY,ay*39,Math.abs(ay)),-39,39);
      return {x,y,endZ:0,seconds:kind==="spike"&&Math.abs(ball.x)<37&&ball.z>24?.99:1.4,receiver,passing};
    }
    // RS turns the court into a target: forward = deep, back = short,
    // up/down cover both sidelines independently, even on a diagonal.
    const depth=lerp(kind==="spike"?69:58,56+stick.x*dir*38,stick.intent);
    const x=dir*depth;
    const y=lerp(clamp(ball.y*.37,-16,16),stick.y*41,stick.intent);
    const seconds=kind==="spike"?(.59+depth*.0031+.0026*Math.abs(ball.x))
      :kind==="block"?(1+depth*.0016):1.40;
    const near=players[opp*2], far=players[opp*2+1];
    const marker={x,y};
    return {x,y,endZ:0,seconds:overNet(x,0,seconds),receiver:distance(near,marker)<distance(far,marker)?near:far,passing};
  }
  function hit(p,kind,ax=0,ay=0) {
    const target=contactTarget(p,kind,ax,ay);
    p.pose=kind;p.poseTime=.35;state.lastHit=p.id;lock=.21;reaction=.11;
    for(let i=0;i<5;i++) state.spark.push({x:ball.x,y:ball.y,z:ball.z,vx:(rand()-.5)*35,vz:(rand()-.2)*25,t:.21});
    launch(target.x,target.y,target.endZ,target.seconds);
    state.expected=target.receiver.id;
    if(target.passing) state.contacts++;
    else {
      state.receiving=1-p.team;state.contacts=0;
      if(p.human&&kind==="spike") reaction=.27;
    }
    announce({bump:"Bagher",set:"Palleggio",spike:"Schiacciata",block:"Muro"}[kind]);
  }
  function markFoot(p,x,y,ux,uy,side,landed=false) {
    const wide=landed?2.45:1.85;
    state.tracks.push({x:x-uy*side*wide,y:y+ux*side*wide,ux,uy,t:state.t,landed});
    if(state.tracks.length>TRACK_LIMIT) state.tracks.shift();
  }
  function move(p,dx,dy,dt,speed=56) {
    let l=Math.hypot(dx,dy);
    if(l>1){dx/=l;dy/=l;}
    const ease=1-Math.exp(-dt*(p.z>0?3.5:12));
    p.dx+=(dx*speed-p.dx)*ease;p.dy+=(dy*speed*.89-p.dy)*ease;
    const prevX=p.x,prevY=p.y;
    p.x=clamp(p.x+p.dx*dt,p.team===0?-112:4,p.team===0?-4:112);
    p.y=clamp(p.y+p.dy*dt,-52,52);
    if(Math.abs(p.x-prevX)<.01 && Math.abs(dx)<.1) p.dx*=.76;
    const driftX=p.x-prevX, driftY=p.y-prevY, moved=Math.hypot(driftX,driftY);
    const grounded=p.z<=0&&p.jv<=0;
    p.phase+=moved*.38;
    if(grounded&&moved>.001){
      const ux=driftX/moved,uy=driftY/moved;
      p.trackUx=ux;p.trackUy=uy;
      for(let d=p.toStep;d<=moved;d+=STRIDE){
        markFoot(p,prevX+ux*d,prevY+uy*d,ux,uy,p.foot);
        p.foot*=-1;
      }
      p.toStep-=moved;
      while(p.toStep<=0)p.toStep+=STRIDE;
    }
    if(p.z>0||p.jv>0) {
      p.z+=p.jv*dt; p.jv-=GRAVITY*dt;
      if(p.z<=0){
        p.z=0;p.jv=0;p.toStep=STRIDE*.7;
        for(const side of [-1,1]) markFoot(p,p.x,p.y,p.trackUx??p.face,p.trackUy??0,side,true);
        for(let i=0;i<4;i++)state.spark.push({x:p.x,y:p.y,z:0,vx:(rand()-.5)*18,vz:7+rand()*11,t:.25,sand:true});
      }
    }
    p.poseTime=Math.max(0,p.poseTime-dt);
  }
  function step(dt,i) {
    dt=clamp(dt,0,.05);
    state.t+=dt;
    while(state.tracks.length&&state.t-state.tracks[0].t>TRACK_LIFE)state.tracks.shift();
    const ax=i.rx||0,ay=i.ry||0;
    const aimed=aim(ax,ay).intent>0;
    state.aim=null;
    state.pointTimer=Math.max(0,state.pointTimer-dt);
    for(const s of state.spark){s.x+=s.vx*dt;s.z=Math.max(0,s.z+s.vz*dt);s.vz-=50*dt;s.t-=dt;}
    state.spark=state.spark.filter(s=>s.t>0);
    if(state.phase==="match"){
      if(i.ap){state.score=[0,0];state.server=0;begin();}
      return;
    }
    if(state.phase==="point"){
      state.rallyEnd-=dt;
      if(state.rallyEnd<=0||i.ap)begin();
      return;
    }
    if (i.r2<.35) armedJump=true;
    if (i.r2>.56 && armedJump && state.phase==="rally") {armedJump=false;jump(human,i.r2);}
    move(human,i.x,i.y,dt);
    if(state.phase==="serve"){
      if(state.server===0 && i.ap) serve(ax,ay);
      else if(state.server!==0&&(cpuServe-=dt)<=0) serve();
      else serveBall();
      return;
    }
    lock=Math.max(0,lock-dt);reaction=Math.max(0,reaction-dt);
    const loc=landing(11);
    const defenders=players.filter(p=>p.team===state.receiving);
    const playableX=teamSign(state.receiving)*loc.x>=1;
    // The automatic teammate only takes a human reception if the human is clearly out of position.
    let handler=players[state.expected];
    if(playableX&&handler.human&&state.contacts===0&&loc.t<.70&&
       distance(human,loc)>46&&distance(defenders[1],loc)<36) handler=defenders[1];
    for(const p of players.slice(1)){
      const assigned=p===handler && playableX && reaction===0;
      const startX=p.team===0?-21:21;
      const getFront=state.contacts===2 && p.team===state.receiving && p!==handler;
      const tx=assigned?loc.x:getFront?startX:p.homeX;
      const ty=assigned?loc.y:getFront?clamp(loc.y,-29,29):p.homeY;
      move(p,clamp((tx-p.x)/12,-1,1),clamp((ty-p.y)/12,-1,1),dt,assigned?(state.lastHit===0&&state.contacts===0?54:82):36);
      if(assigned&&state.contacts===2 && ball.vz<0 && ball.z<36 && ball.z>16 && distance(p,ball)<21 && !p.jv && p.z===0) jump(p,.78);
    }
    const inAir=human.z>4||human.jv>13;
    if(i.ap||i.bp) buffer={kind:i.bp?"set":inAir?"spike":"bump",t:.22,ax,ay};
    if(buffer){
      if(aimed){buffer.ax=ax;buffer.ay=ay;}
      buffer.t-=dt;if(buffer.t<0)buffer=null;
    }
    if(aimed&&state.receiving===0&&state.lastHit!==0&&ball.x<3&&distance(human,ball)<34){
      state.aim=contactTarget(human,buffer?.kind??(i.b?"set":inAir?"spike":"bump"),ax,ay);
    }
    if(airMode){
      const oldX=ball.x,oldY=ball.y,oldZ=ball.z;
      ball.x+=ball.vx*dt;ball.y+=ball.vy*dt;ball.z+=ball.vz*dt-.5*GRAVITY*dt*dt;ball.vz-=GRAVITY*dt;
      state.spin+=dt*Math.hypot(ball.vx,ball.vy)*.10;
      if(oldX*ball.x<=0&&oldX!==ball.x){
        const f=clamp(oldX/(oldX-ball.x),0,1);
        const ny=oldY+(ball.y-oldY)*f,nz=oldZ+(ball.z-oldZ)*f;
        if(Math.abs(ny)<HALF+1&&nz<NET+2){
          const owner=state.lastHit<0?1-state.receiving:players[state.lastHit].team;
          ball.x=0;ball.y=ny;ball.z=nz;
          point(1-owner,"Rete");return;
        }
      }
      if(ball.z<=0){
        ball.z=0;
        const owner=state.lastHit<0?1-state.receiving:players[state.lastHit].team;
        const out=Math.abs(ball.x)>BASE||Math.abs(ball.y)>HALF;
        point(out?1-owner:ball.x<0?1:0,out?"Fuori":"A terra");return;
      }
    }
    if(lock>0 || ball.vz>6) return;
    const onHumanSide=ball.x<=2;
    if(human.z>5 && onHumanSide && state.receiving===0 && state.contacts===0 &&
       Math.abs(ball.x)<11 && distance(human,ball)<14 && ball.z>NET-2 && Math.abs(ball.z-(human.z+19))<9){
      hit(human,"block",ax,ay);buffer=null;return;
    }
    if(buffer&&onHumanSide&&state.receiving===0&&state.lastHit!==0&&
      distance(human,ball)<(buffer.kind==="set"?14:17)&&
      ball.z>3&&ball.z<human.z+(buffer.kind==="spike"?27:buffer.kind==="set"?22:15)){
      hit(human,buffer.kind,buffer.ax,buffer.ay);buffer=null;return;
    }
    if(!handler.human&&state.lastHit!==handler.id&&teamSign(handler.team)*ball.x>0&&
     distance(handler,ball)<15&&ball.z>3&&ball.z< (state.contacts===2?24+handler.z:state.contacts===1?22:14)){
      const kind=state.contacts===0?"bump":state.contacts===1?"set":"spike";
      hit(handler,kind,0,handler.team===1?(rand()-.5)*.8:0);
    }
  }

  function draw(c) {
    c.imageSmoothingEnabled=false;
    ink(c,"#f5b488",0,0,384,92);
    ink(c,"#ffd7a0",0,0,384,34);
    ink(c,"#ffc790",0,35,384,18);
    ink(c,"#ffdfaa",292,29,25,4);ink(c,"#ffdfaa",288,33,33,19);ink(c,"#ffdfaa",293,52,22,4);
    for(const [x,y,w] of [[17,36,37],[98,22,53],[228,19,25],[337,47,37]]){
      ink(c,"#ffe7c0",x,y,w,2);ink(c,"#ffe7c0",x+8,y-2,w*.68,2);
    }
    ink(c,"#519c9d",0,62,384,32);ink(c,"#76b6ac",0,68,384,16);ink(c,"#91c3a9",0,79,384,12);
    for(let a=0;a<15;a++){
      const xx=((a*85+state.t*(a%2?7:-5))%414+414)%414-15;
      const yy=68+(a*7)%21;
      ink(c,a%3===0?"#d7e8ba":"#accda9",xx,yy,7+(a*11)%16,1);
    }
    ink(c,"#e7bf83",0,91,384,125);
    ink(c,"#e9c489",0,173,384,43);
    for(let a=0;a<125;a++){
      const xx=(a*137+31)%384,yy=94+((a*a+2*a)*17)%123;
      ink(c,a%3===0?"#efcc92":"#d6a86e",xx,yy,1+(a%5===0?3:0),1);
    }
    const quad=[[-BASE,-HALF],[BASE,-HALF],[BASE,HALF],[-BASE,HALF]];
    const [u,v]=quad[0]; c.fillStyle="#f1ca8c";c.beginPath();c.moveTo(xpix(u,v),ypix(v));
    for(const [x,y] of quad.slice(1))c.lineTo(xpix(x,y),ypix(y));
    c.closePath();c.fill();
    for(const f of state.tracks){
      const age=state.t-f.t,fade=1-clamp((age-5)/(TRACK_LIFE-5),0,1);
      const x=xpix(f.x,f.y),y=ypix(f.y);
      const ux=f.ux*1.40+f.uy*.32,uy=f.uy*.58;
      c.globalAlpha=fade*(f.landed?.65:.53);
      line(c,"#a8794e",x-ux*1.7,y-uy*1.7,x+ux*1.6,y+uy*1.6,2);
      ink(c,"#98704d",x+ux*1.8-1,y+uy*1.8-1,2,2);
      ink(c,"#ffdda0",x-ux*.9,y-uy*.9+1,2,1);
    }
    c.globalAlpha=1;
    for(let k=0;k<4;k++){
      const [x,y]=quad[k], [j,l]=quad[(k+1)%4];
      line(c,"#397883",xpix(x,y),ypix(y)+1,xpix(j,l),ypix(l)+1,2);
      line(c,"#feecd0",xpix(x,y),ypix(y),xpix(j,l),ypix(l),1);
    }
    for(const j of [16,49,330,364]){
      const yy=j%2?101:96;
      ink(c,"#aa815d",j-1,yy-6,2,17);
      ink(c,"#ffc2a3",j-9,yy-9,17,3);ink(c,"#b8645d",j-6,yy-12,11,3);
      ink(c,"#8b7b68",j-7,yy+7,15,2);
    }
    const netFill=()=>{
      const far=-HALF,near=HALF;
      c.globalAlpha=.54;
      for(let y=far;y<=near;y+=4)
        line(c,"#645754",xpix(0,y),ypix(y,NET),xpix(0,y),ypix(y,5));
      for(let z=6;z<NET;z+=4)
        line(c,"#6e5f57",xpix(0,far),ypix(far,z),xpix(0,near),ypix(near,z));
      c.globalAlpha=1;
      line(c,"#fff1c8",xpix(0,far),ypix(far,NET),xpix(0,near),ypix(near,NET),2);
      line(c,"#ad6a61",xpix(0,far),ypix(far,5),xpix(0,near),ypix(near,5));
    };
    const pole=y=>{
      const xx=xpix(0,y),yy=ypix(y);
      ink(c,"#616468",xx-1,yy-33,3,33);
      ink(c,"#fcdeb4",xx-2,yy-33,1,29);
      ink(c,"#bd6560",xx-3,yy-15,7,13);
    };
    const shadow=(x,y,r=5)=>{
      c.globalAlpha=.35;
      ink(c,"#94764e",x-r,y,r*2,2);
      ink(c,"#94764e",x-r+2,y-1,r*2-4,4);
      c.globalAlpha=1;
    };
    for(const p of players)shadow(xpix(p.x,p.y),ypix(p.y),5);
    shadow(xpix(ball.x,ball.y),ypix(ball.y),4);
    if(state.phase==="rally"){
      const land=landing();
      if(Math.abs(land.x)<110&&Math.abs(land.y)<53&&land.t<1.45){
        const xx=xpix(land.x,land.y),yy=ypix(land.y);
        ink(c,"#ae895e",xx-3,yy,2,1);ink(c,"#ae895e",xx+2,yy,2,1);
        ink(c,"#ae895e",xx,yy+2,1,1);
      }
    }
    if(state.aim){
      const {x,y,passing}=state.aim,xx=xpix(x,y),yy=ypix(y);
      const color=passing?"#2d7283":"#ad513c";
      for(const side of [-1,1]){
        ink(c,color,xx+side*5-1,yy-1,2,3);
        ink(c,color,xx-1,yy+side*3,3,1);
      }
      ink(c,"#fff0c8",xx,yy,1,1);
    }
    const actor=p=>{
      const x=xpix(p.x,p.y),y=ypix(p.y,p.z),s=p.face;
      const suit=p.team?"#b75454":"#347c9b",light=p.team?"#ee896f":"#75c2c9";
      const skin=["#e5a078","#c78965","#f3bd82","#9a6454"][p.id];
      const stride=Math.abs(p.dx)+Math.abs(p.dy)>6?Math.round(Math.sin(p.phase)*3):0;
      const bent=p.poseTime>0 && p.pose==="bump"?3:0;
      const up=p.z>1||p.poseTime>0&&(p.pose==="set"||p.pose==="spike"||p.pose==="block");
      line(c,skin,x-2,y-7,x-3-stride,y-1,2);line(c,skin,x+2,y-7,x+2+stride,y-1,2);
      ink(c,"#4f4d57",x-3,y-9+bent,7,4);
      ink(c,suit,x-3,y-15+bent,7,7);ink(c,light,x+s*2-1,y-14+bent,2,4);
      ink(c,skin,x+s-2,y-21+bent,6,6);ink(c,p.id===2?"#b17f4b":"#564544",x+s-2,y-22+bent,6,2);
      ink(c,"#5e4d4a",x+s*3,y-19+bent,1,1);
      line(c,skin,x+s*3,y-13+bent,x+s*(up?5:6),y-(up?23:bent?9:10),2);
      line(c,skin,x-s*2,y-13+bent,x+s*(up?1:4),y-(up?22:bent?9:8),1);
      if(p.human) {ink(c,"#fff3c9",x-2,y-30,5,1);ink(c,"#fff3c9",x-1,y-29,3,1);ink(c,"#fff3c9",x,y-28,1,1);}
    };
    pole(-HALF);
    for(const p of players.filter(p=>p.team===1).sort((a,b)=>a.y-b.y))actor(p);
    netFill();pole(HALF);
    for(const p of players.filter(p=>p.team===0).sort((a,b)=>a.y-b.y))actor(p);
    const xx=xpix(ball.x,ball.y),yy=ypix(ball.y,ball.z);
    ink(c,"#76665d",xx-2,yy-2,5,5);ink(c,"#fff0c8",xx-1,yy-2,3,1);
    ink(c,"#fff0c8",xx-2,yy-1,5,3);
    ink(c,"#e49b62",xx+(Math.sin(state.spin)>0?0:-1),yy-1,1,3);
    for(const s of state.spark)ink(c,s.sand?"#eed397":"#ffedb9",xpix(s.x,s.y),ypix(s.y,s.z),1,1);
  }
  function status() {
    return `Blu ${state.score[0]} : ${state.score[1]} Rosso${state.pointTimer>0 ? " · "+state.call : ""}`;
  }
  begin();
  return {state,step,draw,status};
}

export const volley = [{
  id:"beach-volley",title:"Beach volley",
  description:"Due contro due al tramonto. Disegna il passaggio, cerca le righe o piazza la schiacciata appena oltre la rete.",
  controls:"LS muovi · RS mira libera (corto/lungo, linea/diagonale) · X battuta / bagher / schiacciata in salto · ○ palleggio · R2 salto / muro",
  create:createVolley,
}];
