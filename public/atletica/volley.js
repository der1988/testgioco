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
const CLUBS = [
  {name:"Blu",color:"#347c9b",light:"#75c2c9"},
  {name:"Rosso",color:"#b75454",light:"#ee896f"},
];
function club(options,fallback) {
  return {
    name:typeof options?.name==="string"&&options.name.trim()?options.name.trim():fallback.name,
    color:options?.color||fallback.color,
    light:options?.light||fallback.light,
  };
}
export function createVolley(options={}) {
  const teams=[club(options.home,CLUBS[0]),club(options.away,CLUBS[1])];
  const targetScore=Number.isFinite(options.targetScore)&&options.targetScore>0 ? Math.ceil(options.targetScore) : 11;
  const onMatchEnd=typeof options.onMatchEnd==="function"?options.onMatchEnd:null;
  const practice=options.training===true?"rally":(["rally","receive","spike","serve"].includes(options.training)?options.training:null);
  const practiceName={rally:"Allenamento",receive:"Allenamento · Ricezione",spike:"Allenamento · Schiacciata",serve:"Allenamento · Battuta"}[practice];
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
  let human=players[0];
  const ball={x:0,y:0,z:0,vx:0,vy:0,vz:0};
  const state={
    players,ball,phase:"serve",score:[0,0],receiving:1,contacts:0,expected:2,
    server:practice&&practice!=="serve"?2:0,controlled:0,timeScale:1,t:0,teams,targetScore,practice,pointTimer:0,call:"RS ↑ · Batti",last:null,
    spark:[],tracks:[],lastHit:-1,spin:0
  };
  let armedJump=true, armedSwitch=true, buffer=null, gesture=null, serveReady=false, boost=0, lock=0, cpuServe=1.5, reaction=0, humanAttack=false, airMode=false;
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
    p.jv=p.human?61+18*strength:39+16*strength;
    if(p.human)boost=.17;
    p.pose="block";p.poseTime=.45;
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
    const target=defending===0?human:players[2];
    state.receiving=defending; state.expected=target.id; state.contacts=0;
    state.lastHit=p.id;state.phase="rally";lock=.1;reaction=.08;humanAttack=p.human;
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
    state.phase="point";state.timeScale=1;airMode=false;
    state.rallyEnd=practice?.85:2.1;
    if(practice){
      announce(reason+" · Prossima palla",state.rallyEnd);
      return;
    }
    state.score[winner]++;
    state.last={winner,reason};
    state.server=winner===0?human.id:2;
    state.expected=winner===0?2:human.id;
    const [a,b]=state.score;
    if(Math.max(a,b)>=targetScore && Math.abs(a-b)>=2) {
      state.phase="match";
      const outcome=winner===0?"Set vinto":"Set agli avversari";
      announce(onMatchEnd?outcome:outcome+" · X rimatch",Infinity);
      onMatchEnd?.({winner,score:state.score.slice()});
    } else {
      const team=teams[winner].name===CLUBS[winner].name?teams[winner].name.toLowerCase():teams[winner].name;
      announce(reason+" · Punto "+team,state.rallyEnd);
    }
  }
  function begin() {
    state.phase="serve";state.timeScale=1;state.contacts=0;state.lastHit=-1; airMode=false; lock=0;
    resetPlayers();
    if(practice==="spike"){
      const partner=players[human.id^1];
      Object.assign(human,{x:-25,y:5});
      Object.assign(partner,{x:-38,y:-10});
      Object.assign(ball,{x:partner.x+3,y:partner.y,z:20});
      Object.assign(state,{phase:"rally",receiving:0,contacts:2,expected:human.id,lastHit:partner.id,wind:null,aim:null});
      lock=.12;reaction=.08;humanAttack=false;buffer=null;gesture=null;boost=0;
      partner.pose="set";partner.poseTime=.35;
      launch(-21,5,27,1.48);
      announce("Alzata del compagno · R2 salta",1.24);
      return;
    }
    if(practice)state.server=practice==="serve"?human.id:2;
    if(players[state.server].team===0)state.server=human.id;
    const p=players[state.server];
    p.x=teamSign(p.team)*(BASE+3);p.y=9;
    cpuServe=practice?.72:1.4;buffer=null;gesture=null;serveReady=false;boost=0;state.wind=null;
    serveBall();
    announce(p.human?"RS ↑ · Batti":"RS ↓ · Ricevi la battuta",Infinity);
  }
  function switchPlayer() {
    const old=human;
    old.human=false;
    human=players[old.id^1];
    human.human=true;
    state.controlled=human.id;state.timeScale=1;
    gesture=null;buffer=null;boost=0;
    state.wind=null;state.aim=null;
    if(state.phase==="serve"&&state.server===old.id){
      Object.assign(human,{x:old.x,y:old.y,dx:0,dy:0});
      Object.assign(old,{x:old.homeX,y:old.homeY,dx:0,dy:0});
      state.server=human.id;
      serveReady=false;
      serveBall();
    }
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
  function contactTarget(p,kind,ax=0,ay=0,power=0) {
    const own=p.team, opp=1-own, dir=-teamSign(own), mate=players[p.id^1];
    const passing=state.contacts<2 && kind!=="spike" && kind!=="block";
    const stick=aim(ax,ay);
    if(passing) {
      const first=kind==="bump";
      const autoX=teamSign(own)*(first?28:22);
      // The AI also lifts its second contact high enough for the player's
      // full jump. For the human, the stick's real angle steers the pass.
      const lean=p.human?clamp(ax/Math.max(.15,Math.hypot(ax,ay)),-1,1):0;
      const vertical=p.human?clamp(Math.abs(ay)/Math.max(.15,Math.hypot(ax,ay)),0,1):1;
      const x=clamp(autoX+lean*(first?62:55),own?5:-97,own?97:-5);
      const y=clamp(lerp(mate.y,ball.y,Math.abs(lean)*.48)+(first?1:-1)*10*(1-vertical),-41,41);
      const high=first?power:.20+vertical*.80;
      const endZ=first?lerp(9,15,high):lerp(19,31,high);
      const seconds=first?lerp(.64,1.43,high):lerp(1.05,1.56,high);
      return {x,y,endZ,seconds,receiver:mate,passing,power};
    }
    const receiver=players[opp===0?(p.id%2===0?0:1):(p.id%2===0?2:3)];
    if(!p.human){
      const x=dir*(kind==="spike"?72:61);
      const y=clamp(lerp(receiver.homeY,ay*39,Math.abs(ay)),-39,39);
      return {x,y,endZ:0,seconds:kind==="spike"&&Math.abs(ball.x)<37&&ball.z>24?.99:1.4,receiver,passing};
    }
    const depth=lerp(kind==="spike"?57:58,56+stick.x*dir*38,stick.intent);
    const x=dir*depth;
    const y=lerp(clamp(ball.y*.37,-16,16),stick.y*41,stick.intent);
    // Keep the landing marker exact as charge changes: charge alters speed,
    // the same point is reached on a flatter arc for a stronger contact.
    const seconds=kind==="spike"?(lerp(1.03,.51,power)+depth*.0019+.0018*Math.abs(ball.x))
      :kind==="block"?(1+depth*.0016):1.40;
    const near=players[opp*2], far=players[opp*2+1];
    const marker={x,y};
    return {x,y,endZ:0,seconds:overNet(x,0,seconds),receiver:distance(near,marker)<distance(far,marker)?near:far,passing,power};
  }
  function manualTarget(p,command){
    return contactTarget(p,command.kind,command.ax,command.ay,command.power);
  }
  function hit(p,kind,ax=0,ay=0,power=0) {
    const target=contactTarget(p,kind,ax,ay,power);
    p.hitPower=power;
    p.hitDir=ay;
    p.pose=kind;p.poseTime=.35;state.lastHit=p.id;lock=.21;reaction=.11;humanAttack=p.human;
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
    const inputDt=clamp(dt,0,.05);
    const switchInput=i.l2||0;
    if(switchInput<.12)armedSwitch=true;
    else if(switchInput>=.24&&armedSwitch){armedSwitch=false;switchPlayer();}
    if (i.r2<.35) armedJump=true;
    if (i.r2>.56 && armedJump && state.phase==="rally") {armedJump=false;jump(human,i.r2);}
    // Use one physical clock for the ball, bodies and effects. The sticks
    // are still sampled each real frame, not sampled at the slowed rate.
    const jumping=state.phase==="rally"&&(human.z>0||human.jv>0);
    const wanted=jumping?.80:1;
    state.timeScale=lerp(state.timeScale,wanted,1-Math.exp(-inputDt/(jumping?.052:.070)));
    if(Math.abs(state.timeScale-wanted)<.001)state.timeScale=wanted;
    dt=inputDt*state.timeScale;
    state.t+=dt;
    while(state.tracks.length&&state.t-state.tracks[0].t>TRACK_LIFE)state.tracks.shift();
    const ax=i.rx||0,ay=i.ry||0;
    state.aim=null;state.wind=null;
    const radial=Math.min(1,Math.hypot(ax,ay));
    state.pointTimer=Math.max(0,state.pointTimer-inputDt);
    for(const s of state.spark){s.x+=s.vx*dt;s.z=Math.max(0,s.z+s.vz*dt);s.vz-=50*dt;s.t-=dt;}
    state.spark=state.spark.filter(s=>s.t>0);
    if(state.phase==="match"){
      if(i.ap&&!onMatchEnd){state.score=[0,0];state.server=0;begin();}
      return;
    }
    if(state.phase==="point"){
      state.rallyEnd-=dt;
      if(state.rallyEnd<=0||i.ap)begin();
      return;
    }
    if(human.jv>0&&boost>0&&i.r2>.40){
      const thrust=Math.min(boost,dt);
      human.jv+=thrust*43*i.r2;boost-=thrust;
    }else if(i.r2<.35)boost=0;
    move(human,i.x,i.y,dt);
    if(state.phase==="serve"){
      if(radial<.19)serveReady=true;
      if(state.server===human.id && serveReady && ay<-.42) serve(ax,ay*.25);
      else if(state.server!==human.id&&(cpuServe-=dt)<=0) serve();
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
       distance(human,loc)>46&&distance(defenders.find(p=>p!==human),loc)<36) handler=defenders.find(p=>p!==human);
    for(const p of players){
      if(p===human)continue;
      const assigned=p===handler && playableX && reaction===0;
      const startX=p.team===0?-21:21;
      const getFront=state.contacts===2 && p.team===state.receiving && p!==handler;
      const tx=assigned?loc.x:getFront?startX:p.homeX;
      const ty=assigned?loc.y:getFront?clamp(loc.y,-29,29):p.homeY;
      move(p,clamp((tx-p.x)/12,-1,1),clamp((ty-p.y)/12,-1,1),dt,assigned?(humanAttack&&state.contacts===0?54:82):36);
      if(assigned&&state.contacts===2 && ball.vz<0 && ball.z<36 && ball.z>16 && distance(p,ball)<21 && !p.jv && p.z===0) jump(p,.78);
    }
    const inAir=human.z>3||human.jv>18;
    const available=state.receiving===0&&state.lastHit!==human.id;
    const groundChoice=ay>.25?"bump":ay<-.25?"set":null;
    const inputKind=inAir?"spike":groundChoice;
    if(buffer){buffer.t-=dt;if(buffer.t<=0||!available)buffer=null;}
    if(!available){gesture=null;}
    else if(radial>.24&&(inputKind||gesture?.kind==="spike")){
      if(!gesture||gesture.kind!==inputKind){
        if(!inputKind)gesture=null;
        else gesture={kind:inputKind,ax,ay,held:0,peak:0,power:0};
      }
      if(gesture){
        gesture.held+=inputDt;
        gesture.peak=Math.max(gesture.peak,radial);
        if(gesture.kind==="spike"){
          // The pull is the opposite of the shot, and angle is independent of power.
          gesture.ax=-ax/radial;gesture.ay=-ay/radial;
          gesture.power=clamp((gesture.peak-.22)/.78,0,1);
        }else{
          gesture.ax=ax;gesture.ay=ay;
          gesture.power=clamp((gesture.held-.045)/.58,0,1)*(.68+.32*gesture.peak);
        }
      }
    }else if(gesture&&(radial<.16||!inAir&&gesture.kind==="spike")){
      if((gesture.kind!=="spike"||inAir)&&gesture.held>=inputDt*.9)buffer={...gesture,t:gesture.kind==="spike"?.28:.16};
      gesture=null;
    }
    const candidate=buffer??gesture;
    // Keep the crosshair showing throughout the wind-up, including before the
    // ball enters reach; the point shown is the real ballistic destination.
    if(available&&candidate&&(candidate.kind==="spike"||distance(human,ball)<29)){
      state.aim=manualTarget(human,candidate);state.aim.kind=candidate.kind;
    }
    if(gesture?.kind==="spike")state.wind=gesture;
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
    if(lock>0) return;
    const onHumanSide=ball.x<=2, reach=distance(human,ball);
    const manual=buffer??(gesture?.kind!=="spike"?gesture:null);
    if(manual&&onHumanSide&&available){
      const kind=manual.kind, relative=ball.z-human.z;
      const playable=kind==="spike"
        ?inAir&&reach<21&&relative>11&&relative<32&&ball.vz<22
        :reach<(kind==="set"?17:19)&&ball.vz<6&&ball.z>3&&relative<(kind==="set"?24:15);
      if(playable){
        hit(human,kind,manual.ax,manual.ay,manual.power);
        buffer=null;gesture=null;state.wind=null;state.aim=null;return;
      }
    }
    if(ball.vz>6) return;
    if(!gesture&&!buffer&&human.z>5 && onHumanSide && state.receiving===0 && state.contacts===0 &&
       Math.abs(ball.x)<11 && reach<14 && ball.z>NET-2 && Math.abs(ball.z-(human.z+19))<9){
      hit(human,"block");return;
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
      const {x,y,passing,kind,power}=state.aim,xx=xpix(x,y),yy=ypix(y);
      const spike=kind==="spike", color=passing?"#2d7283":"#8c321f";
      if(spike){
        ink(c,"#ffe6a9",xx-7,yy-5,15,11);
        ink(c,"#dfad70",xx-6,yy-4,13,9);
        for(let segment=0;segment<5;segment++){
          ink(c,segment<power*5?"#fbcc69":"#8c5433",xx-7+segment*3,yy+7,2,2);
        }
      }
      for(const side of [-1,1]){
        ink(c,color,xx+side*5-1,yy-1,2,3);
        ink(c,color,xx-1,yy+side*3,3,1);
      }
      ink(c,"#fff0c8",xx,yy,1,1);
    }
    const actor=p=>{
      const x=xpix(p.x,p.y),y=ypix(p.y,p.z),s=p.face;
      const {color:suit,light}=teams[p.team];
      const skin=["#e5a078","#c78965","#f3bd82","#9a6454"][p.id];
      const stride=Math.abs(p.dx)+Math.abs(p.dy)>6?Math.round(Math.sin(p.phase)*3):0;
      const bent=p.poseTime>0 && p.pose==="bump"?3:0;
      const tension=p.human?state.wind:null;
      const swung=p.pose==="spike"&&p.poseTime>.12&&p.z>1;
      const lean=tension?-Math.round(1+tension.power*2):swung?Math.round(1+(p.hitPower||0)*2):0;
      const poseX=x+s*lean;
      const up=p.z>1||p.poseTime>0&&(p.pose==="set"||p.pose==="spike"||p.pose==="block");
      line(c,skin,x-2,y-7,x-3-stride-(tension?3:0),y-(tension?4:1),2);
      line(c,skin,x+2,y-7,x+2+stride+(tension?2:0),y-(tension?2:1),2);
      ink(c,"#4f4d57",x-3,y-9+bent,7,4);
      line(c,suit,x,y-10+bent,poseX,y-15+bent,7);
      ink(c,light,poseX+s*2-1,y-14+bent,2,4);
      ink(c,skin,poseX+s-2,y-21+bent,6,6);ink(c,p.id===2?"#b17f4b":"#564544",poseX+s-2,y-22+bent,6,2);
      ink(c,"#5e4d4a",poseX+s*3,y-19+bent,1,1);
      // Two fixed-length segments. Power changes body lean, not reach.
      function arm(shoulder,sy,upper,lower,width){
        const ex=shoulder+s*Math.cos(upper)*5,ey=sy+Math.sin(upper)*5;
        const hx=ex+s*Math.cos(lower)*4,hy=ey+Math.sin(lower)*4;
        line(c,skin,shoulder,sy,ex,ey,width);
        line(c,skin,ex,ey,hx,hy,1);
      }
      if(tension){
        arm(poseX-s*2,y-14,-2.62,-1.30,2);
        arm(poseX+s*2,y-14,-.96,-1.20,1);
      }else if(swung){
        const a=-.70+clamp(p.hitDir||0,-1,1)*.21;
        arm(poseX+s*2,y-15,a-.10,a+.19,2);
        arm(poseX-s*2,y-14,1.90,1.15,1);
      }else{
        arm(poseX+s*3,y-13+bent,up?-1.35:bent?.24:1.04,up?-1.43:bent?.12:.42,2);
        arm(poseX-s*2,y-13+bent,up?-1.78:bent?.81:1.78,up?-1.15:bent?.27:.45,1);
      }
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
    const heading=practice?practiceName:`${teams[0].name} ${state.score[0]} : ${state.score[1]} ${teams[1].name}`;
    return heading+(state.pointTimer>0?" · "+state.call:"");
  }
  begin();
  return {state,step,draw,status};
}

export const volley = [{
  id:"beach-volley",title:"Beach volley",
  description:"Due contro due al tramonto. Disegna il passaggio, cerca le righe o piazza la schiacciata appena oltre la rete.",
  controls:"LS muovi · L2 cambia giocatore · RS ↓ bagher (tieni per alzare), ↑ alzata/battuta · R2 salto · In aria: tira RS dalla parte opposta alla mira, poi rilascia",
  create:createVolley,
}];
