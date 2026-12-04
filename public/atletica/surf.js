const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const ease=(lo,hi,t)=>{const a=clamp((t-lo)/(hi-lo),0,1);return a*a*(3-2*a);};
const hash=i=>{const s=Math.sin(i*12.9898+78.233)*43758.5453;return s-Math.floor(s);};
const box=(c,color,x,y,w,h)=>{
  c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));
};
function line(c,color,x0,y0,x1,y1,w=1){
  c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(Math.round(x0)+.5,Math.round(y0)+.5);
  c.lineTo(Math.round(x1)+.5,Math.round(y1)+.5);c.stroke();
}
function poly(c,color,pts){
  c.fillStyle=color;c.beginPath();c.moveTo(Math.round(pts[0][0]),Math.round(pts[0][1]));
  for(let i=1;i<pts.length;i++)c.lineTo(Math.round(pts[i][0]),Math.round(pts[i][1]));
  c.closePath();c.fill();
}
const peak = (x,t) => 151+Math.sin(x*.013+t*.38)*7+Math.sin(x*.041-t*.51)*2;
const faceHeight=(x,t,amount,breaker)=>
  (56+Math.sin(x*.013+t*.55)*9+18*Math.exp(-(((x-breaker-25)/90)**2)))*amount;
const faceY=(x,h,t,amount,breaker)=>peak(x,t)-faceHeight(x,t,amount,breaker)*(h*.92+h*h*.08);
// Position of the whitewater edge; right of it the face is still glassy.
const shoulderX=t=> -14+Math.max(0,t)*21.6;
const edgeTop=(x,t,amount,breaker)=>{
  const d=x-breaker;
  return faceY(x,1,t,amount,breaker)+(1-ease(-115,0,d))*(29+Math.sin(x*.09-t*3)*4);
};
function createSurf(){
  const state={x:170,h:.67,hv:0,speed:45,lean:0,carve:0,crouch:0,t:0,age:0,wave:1,phase:"ride",spray:[],wake:[],lastAt:0,bails:0};
  let nextSpray=0, nextWake=0, recover=0;
  const amount=()=>.84+.16*ease(0,1.7,state.age)-.27*ease(15.1,17.0,state.age);
  function restart(){
    state.x=162;state.h=.71;state.hv=0;state.speed=44;state.lean=0;state.carve=0;
    state.crouch=0;state.age=0;state.wave++;state.phase="ride";state.spray=[];state.wake=[];
  }
  function puff(x,y,num=1,power=1){
    for(let i=0;i<num;i++){
      const n=state.t*73+i*12+state.spray.length;
      const duration=.24+hash(n+3)*.51;
      state.spray.push({x,y,vx:-(17+hash(n)*33)*power,vy:-(3+hash(n+7)*37)*power,life:duration,duration});
    }
  }
  function step(raw,input){
    const dt=clamp(raw,0,.045);
    const s=state;
    s.t+=dt;s.age+=dt;
    for(const p of s.spray){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=95*dt;p.life-=dt;}
    for(const p of s.wake){p.x-=15*dt;p.life-=dt;}
    s.spray=s.spray.filter(p=>p.life>0);s.wake=s.wake.filter(p=>p.life>0);
    if(s.age>=17.25){restart();return;}
    if(s.age>=16.3&&s.phase==="ride"){
      s.phase="wash";puff(s.x,faceY(s.x,s.h,s.t,amount(),shoulderX(s.age)),19,.88);
    }
    if(s.phase==="wash"){
      s.h=lerp(s.h,.09,1-Math.exp(-dt*3));s.x=clamp(s.x+20*dt,13,367);return;
    }
    if(s.phase==="fall"){
      recover-=dt;s.x=clamp(s.x+10*dt,13,340);
      s.h=lerp(s.h,.10,1-Math.exp(-dt*2.7));
      if(recover<=0){restart();}
      return;
    }
    const x=input.x||0,y=input.y||0,rx=input.rx||0,ry=input.ry||0;
    const blend=1-Math.exp(-dt*5.7);
    s.lean=lerp(s.lean,x,blend);s.carve=lerp(s.carve,rx,blend);s.crouch=lerp(s.crouch,Math.max(0,ry),blend);
    const oldH=s.h;
    const drive=-y*.64-s.carve*.16;
    const climbPower=.44+clamp((s.speed-16)/85,0,1)*.64;
    const neutrality=1-Math.min(1,Math.abs(y)*1.5+Math.abs(rx)*.8);
    const drift=(.54-s.h)*.23*neutrality;
    s.hv=lerp(s.hv,(drive>0?drive*climbPower:drive)+drift,blend);
    s.h=clamp(s.h+s.hv*dt,.09,1.02);
    const relief=(oldH-s.h)*70;
    const facePower=clamp((s.h-.16)*19,0,15);
    const drag=(s.speed-(38+facePower+s.crouch*8))*1.12+Math.abs(s.carve)*7;
    s.speed=clamp(s.speed+relief*1.52-drag*dt,14,104);
    const trim=(.35+s.speed/95)*(s.lean*40 + s.carve*14);
    const following=(198-s.x)*.18;
    s.x=clamp(s.x+(trim+(s.speed-49)*.63+following)*dt,23,354);
    const yy=faceY(s.x,s.h,s.t,amount(),shoulderX(s.age));
    if(s.t>=nextWake&&s.speed>24){
      nextWake=s.t+.033;
      s.wake.push({x:s.x-12,y:yy+1,life:.46});
    }
    if(s.t>=nextSpray){
      nextSpray=s.t+(.093-Math.abs(s.carve)*.039);
      if(s.speed>40 || Math.abs(s.carve)>.32)puff(s.x-10,yy,1+Math.round(Math.abs(s.carve)*3),.66+Math.abs(s.carve)*.68);
    }
    const caught=s.x<shoulderX(s.age)-15;
    if((caught&&s.speed<65&&s.age>3.0)||(s.h>.985&&s.hv>.27)||(s.h<.104&&s.hv<-.33&&s.speed>72)){
      s.phase="fall";s.bails++;recover=.82;puff(s.x,yy,23,1.25);
    }
  }

  function draw(c){
    c.imageSmoothingEnabled=false;
    const {t,age}=state, a=amount(), breaker=shoulderX(age);
    for(const [color,y,h] of [["#263553",0,16],["#364362",16,13],["#545476",29,14],["#766585",43,12],["#a57588",55,13],["#d08985",68,13]]){
      box(c,color,0,y,384,h);
    }
    const sunX=281,sunY=65;
    for(let d=-23;d<=23;d+=2){
      const r=Math.floor(Math.sqrt(23**2-d*d));
      if(r>0)box(c,d>13?"#fabb91":d>-2?"#ffd0a1":"#ffe6b5",sunX-r,sunY+d,2*r,2);
    }
    for(let i=0;i<13;i++){
      const xx=Math.floor((hash(i+8)*435+t*(i%3+1)*1.4)%435)-28, yy=20+Math.floor(hash(i+11)*49),len=9+hash(i+2)*32;
      box(c,i%3?"#8b7896":"#bf8898",xx,yy,len,1);
      if(i%2===0)box(c,"#a1859f",xx+4,yy-2,len*.72,1);
    }
    poly(c,"#42485e",[[0,79],[0,71],[15,67],[24,70],[31,65],[44,67],[60,75],[74,77],[83,80]]);
    poly(c,"#55546c",[[296,81],[308,77],[318,73],[326,71],[335,75],[345,71],[359,69],[378,76],[384,75],[384,82]]);
    box(c,"#456979",0,80,384,39);
    box(c,"#476f7e",0,84,384,16);
    for(let i=0;i<49;i++){
      const xx=(hash(i+75)*414+t*(6+hash(i+1)*14))%414-16;
      const yy=83+hash(i+74)*36;
      box(c,i%3?"#648999":"#7d9ca3",xx,yy,4+hash(i+12)*18,1);
    }
    for(let k=0;k<8;k++){
      const xx=240+hash(k+9)*80,yy=84+k*3;
      box(c,k%2?"#b5918f":"#d4a596",xx+Math.sin(t*1.1+k)*4,yy,13+hash(k+5)*24,1);
    }
    const crest=x=>edgeTop(x,t,a,breaker);
    // The deep trough and luminous face have separate paint bands. Each band follows
    // the same contour as the lip, and compresses where the face steepens.
    const bands=[
      [0,"#2f767d"],[.07,"#4faaa8"],[.16,"#43999e"],[.29,"#357f8b"],
      [.48,"#2c637d"],[.67,"#244d6a"],[.82,"#244b65"],[.95,"#2e536b"]
    ];
    for(const [f,color] of bands){
      const pts=[];
      for(let x=0;x<=384;x+=3){
        const y=lerp(crest(x),peak(x,t)+29,f);
        pts.push([x,y]);
      }
      pts.push([384,216],[0,216]);poly(c,color,pts);
    }
    // Soft glass veins stream toward the shoulder instead of cutting through the foam.
    for(let j=0;j<7;j++)for(let k=0;k<39;k++){
      const n=k*97+j*51, x=((k*11+j*17-t*(9+j*2))%411+411)%411-10;
      const f=.17+j*.092+hash(n)*.055;
      if(x<breaker-7 || hash(n+94)<.34)continue;
      const y=lerp(crest(x),peak(x,t)+24,f)+Math.sin(t*2.7+x*.033+j)*2;
      const span=3+hash(n+52)*(12+j*.8);
      line(c,j<2?"#63adb0":j<4?"#478e9d":"#39768d",x,y,x+span,y+(j<3?1:0));
    }
    // The calm face ends exactly where the advancing whitewater begins. The hollow
    // pocket and hooked bright lip share that edge, so drift is visible without a HUD.
    const tube=[];
    for(let q=0;q<28;q++){
      const u=q/27, x=breaker-72+u*115;
      tube.push([x,crest(x)+2+Math.sin(u*Math.PI)*4]);
    }
    for(let q=27;q>=0;q--){
      const u=q/27, x=breaker-73+u*116;
      tube.push([x,crest(x)+5+Math.sin(u*Math.PI)*33]);
    }
    poly(c,"#21485e",tube);
    for(let x=0;x<384;x+=2){
      const d=x-breaker,y=crest(x);
      const thick=2+Math.round(9*Math.exp(-(((d-5)/48)**2)));
      box(c,d>26?"#8bccbf":"#c8ead7",x,y,3,thick);
      if(hash(x+Math.floor(t*8)*23)>.29)
        box(c,d<27?"#f1f0d7":"#c9e8d1",x,y-1,2+hash(x*5)*4,1+(d<22));
      if(d<9){
        // Spilled foam stair-steps down the face, shifting sideways with the spill.
        for(let lane=0;lane<6;lane++){
          const n=x*3+lane*257;
          const slip=(t*(.8+lane*.06)+hash(n))%1;
          const dx=slip*(13+lane*3);
          if(d+dx>10+lane*1.3 || hash(n+7)<.21)continue;
          const dy=slip*(34+lane*5)+6;
          const color=slip<.3?"#dcebd4":slip<.58?"#abd4c7":"#679fa9";
          box(c,color,x+dx,y+dy,1+hash(n+2)*(3+lane*.4),1+hash(n+3)*2);
        }
      }
    }
    for(let i=0;i<94;i++){
      const n=i*15,cycle=(t*(.9+hash(n)*.4)+hash(n+46))%1;
      const x=breaker+(hash(n+27)-.73)*113+cycle*27;
      const yy=crest(x)-5-Math.sin(cycle*Math.PI)*(5+hash(n+13)*22)+cycle*37;
      if(x>-3&&x<388)box(c,cycle>.7?"#80b7bd":cycle>.35?"#a8cdce":"#e7ebd8",x,yy,hash(n+3)*3+1,1+hash(n+5)*2);
    }
    for(let i=0;i<60;i++){
      const x=((hash(i+780)*400-t*23)%400+400)%400;
      const y=176+hash(i+490)*38;
      box(c,i%4?"#3c7187":"#5f98a2",x,y,3+hash(i+17)*13,1);
    }
    for(const p of state.wake)box(c,p.life>.25?"#87c4c6":"#518a9e",p.x,p.y+(1-p.life)*2,2+p.life*6,1);
    const sx=state.x,sy=faceY(sx,state.h,t,a,breaker);
    box(c,"#294d66",sx-12,sy+3,23,2);
    box(c,"#56899c",sx-15,sy+4,9,1);
    if(state.phase==="ride"){
      const banking=(faceY(sx+7,state.h,t,a,breaker)-faceY(sx-7,state.h,t,a,breaker))*.42;
      const slope=clamp((state.hv*16-state.carve*3+banking),-11,11);
      c.save();c.translate(Math.round(sx),Math.round(sy));c.rotate(slope*.034);
      poly(c,"#624e53",[[-14,0],[-10,-2],[9,-2],[15,-4],[13,0],[7,2],[-11,2]]);
      poly(c,"#ef9866",[[-13,-1],[-9,-3],[9,-3],[15,-5],[13,-1],[7,1],[-10,1]]);
      box(c,"#ffcf94",-8,-3,13,1);
      c.restore();
      const f=state.crouch*4+Math.abs(state.carve)*2;
      const hipX=sx-state.lean*2-state.carve*3, hipY=sy-13+f;
      const shoulderX=hipX+state.lean*5+state.carve*3, shoulderY=hipY-9;
      line(c,"#372f4c",sx-7,sy-2,sx-4,sy-8+f*.42,3);
      line(c,"#483450",sx-4,sy-8+f*.42,hipX,hipY,4);
      line(c,"#382f4a",hipX,hipY,sx+3,sy-7+f*.31,4);
      line(c,"#513a50",sx+3,sy-7+f*.31,sx+7,sy-2,3);
      line(c,"#bbb3a2",sx-8,sy-2,sx-5,sy-2);line(c,"#c8af97",sx+6,sy-2,sx+9,sy-2);
      line(c,"#493654",hipX,hipY,shoulderX,shoulderY,5);
      line(c,"#d57469",shoulderX-1,shoulderY+2,hipX-1,hipY-3,3);
      const backX=shoulderX-9-state.carve*5,backY=shoulderY-2+state.carve*6+f*.28;
      const foreX=shoulderX+9-state.carve*3,foreY=shoulderY+1-state.carve*5+f*.22;
      line(c,"#6d4660",shoulderX,shoulderY+2,backX,backY,2);
      line(c,"#b16960",shoulderX,shoulderY+1,foreX,foreY,2);
      box(c,"#ffd1a0",foreX,foreY,2,2);
      box(c,"#dc9578",backX,backY,2,2);
      box(c,"#453650",shoulderX+1,shoulderY-8,6,6);
      box(c,"#edac83",shoulderX+3,shoulderY-6,5,4);
      box(c,"#553a4e",shoulderX+2,shoulderY-8,6,2);
      box(c,"#fbd0a0",shoulderX+7,shoulderY-5,1,1);
    } else {
      line(c,"#df986e",sx-11,sy-6,sx+8,sy-2,3);
      line(c,"#ffd6a7",sx-8,sy-6,sx+5,sy-3,1);
    }
    for(const p of state.spray){
      box(c,p.life/p.duration>.52?"#dcebe1":"#81b5be",p.x,p.y,1+(p.life>.35?1:0),1);
    }
    // Foreground strands bracket the wave like a small diorama.
    for(let i=0;i<5;i++){
      const y=194+i*4;
      for(let x=0;x<384;x+=5){
        const a=Math.sin(x*.038-t*2+i*1.45);
        if(a>.33)box(c,i%2?"#4e8a9b":"#5d9ba4",x,y+a*2,4,1);
      }
    }
  }
  return {state,step,draw,sensation:()=>clamp(.17+state.speed/170+Math.abs(state.carve)*.17+(state.phase==="fall"?.23:0),0,1)};
}
export const surf={
  id:"surf",title:"Surf",
  description:"Un’onda che torna. Scendi lungo la parete per prendere velocità, poi spendila risalendo fino alla cresta.",
  controls:"LS peso sulla tavola · RS spalle, curva e accovacciata",
  create:createSurf
};
