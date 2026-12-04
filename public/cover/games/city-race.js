const W=384,H=216,TAU=Math.PI*2;
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const turn=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const mod=(n,m)=>((n%m)+m)%m;
const fract=n=>n-Math.floor(n);
const rand=n=>fract(Math.sin(n*127.1+311.7)*43758.5453);
const fade=(x,t,k,dt)=>t+(x-t)*Math.exp(-k*dt);
const rect=(c,col,x,y,w=1,h=1)=>{c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)))};
function poly(c,col,points){
  c.beginPath();c.moveTo(...points[0]);for(const p of points.slice(1))c.lineTo(...p);c.closePath();c.fillStyle=col;c.fill();
}
function stroke(c,col,w,points){
  c.beginPath();c.moveTo(...points[0]);for(const p of points.slice(1))c.lineTo(...p);
  c.strokeStyle=col;c.lineWidth=w;c.lineJoin="round";c.lineCap="round";c.stroke();
}
function text(c,col,s,x,y,n=9){
  c.font="bold "+n+"px monospace";c.textBaseline="top";c.fillStyle=col;c.fillText(s,x,y);
}
function fx(input,name){input.sfx?.(name)}
function particles(s,x,y,colors,n,power=1){
  for(let i=0;i<n;i++){
    const r=rand(s.time*1892+i*41.7),v=rand(s.time*9121+i*31.4);
    s.particles.push({x,y,vx:(r-.5)*95*power,vy:-(19+v*65)*power,t:.25+v*.45,col:colors[i%colors.length],dim:1+i%3});
  }
  if(s.particles.length>220)s.particles.splice(0,s.particles.length-220);
}
function updateParticles(s,dt,gravity=100){
  for(const p of s.particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=gravity*dt;p.t-=dt;}
  s.particles=s.particles.filter(p=>p.t>0);
}
function drawParticles(c,s){for(const p of s.particles)rect(c,p.col,p.x,p.y,p.dim,p.dim>2?2:1);}
const city=[
  {name:"Deposito delle sveglie",sky:["#273044","#303a55","#51465e","#78525e","#94645e","#bc8265"],
    blocks:[[39,60,78],[150,70,111],[271,67,86]],time:76,palette:["#656479","#9c777d","#d19586"],drone:.72},
  {name:"Officine del temporale",sky:["#27243e","#39334f","#58516b","#655e72","#847475","#a68380"],
    blocks:[[19,58,98],[120,56,127],[221,62,107],[312,55,78]],time:92,palette:["#5e657b","#758da0","#afb0ab"],drone:.90},
  {name:"La fabbrica che russava",sky:["#222239","#342f4b","#494362","#6b5368","#895a69","#af7467"],
    blocks:[[22,64,115],[119,59,135],[211,59,103],[305,62,132]],time:96,palette:["#555c74","#9a6781","#ce8b82"],drone:1.04},
];
const STREET=184;
export function createRampage(){
  const s={phase:"play",stage:1,score:0,time:0,clock:0,starts:0,energy:100,combo:0,comboUntil:0,
    x:113,y:STREET,vx:0,vy:0,dir:1,attached:null,punch:0,stagger:0,inv:0,particles:[],blocks:[],drones:[],nextDrone:0,clearAt:0,bump:false,jumpLock:0};
  const scene=()=>city[s.stage-1];
  function init(){
    s.x=105;s.y=STREET;s.vx=0;s.vy=0;s.dir=1;s.attached=null;s.punch=0;s.stagger=0;
    s.clock=scene().time;s.particles.length=0;s.drones.length=0;s.nextDrone=s.time+4;
    s.clearAt=0;s.jumpLock=0;s.combo=0;s.comboUntil=0;s.inv=0;s.bump=false;
    s.blocks=scene().blocks.map(([x,w,height],i)=>{
      const rows=Math.floor(height/16),top=STREET-rows*16;
      return {id:i,x,w,top,rows,fall:0,gone:false,cells:Array.from({length:rows*3},(_,j)=>({
        x:x+Math.floor(w*(j%3)/3),y:top+Math.floor(j/3)*16,w:Math.ceil(w/3),life:j%7===2?2:1,
      }))};
    });
  }
  init();
  function end(phase,input){s.phase=phase;s.attached=null;fx(input,phase==="won"?"win":"lose");}
  function locate(){
    return s.blocks.find(b=>!b.gone&&!b.fall&&s.x>b.x-12&&s.x<b.x+b.w+12&&s.y>b.top-8);
  }
  function damage(b,target,input){
    if(!target||target.life<=0)return;
    target.life--;
    s.combo=s.time<s.comboUntil?s.combo+1:1;s.comboUntil=s.time+1.9;
    s.score+=target.life?6:20+Math.min(s.combo-1,8)*3;
    particles(s,target.x+target.w*.5,target.y+8,["#ddae85","#ac7785","#514657","#e5b198"],target.life?7:14);
    fx(input,target.life?"hit":"point");
    if(b.cells.every(cell=>!cell.life)){
      b.fall=.001;s.score+=140;s.attached=null;s.vy=Math.min(s.vy,12);
      particles(s,b.x+b.w/2,b.top,["#665a66","#c28c79","#e9ac82"],26,1.3);
      fx(input,"hit");
    }
  }
  function punch(input){
    if(s.punch>0||s.stagger>0)return;
    s.punch=.25;
    const b=s.attached??locate();
    if(b){
      const py=s.y-11, px=clamp(s.x+s.dir*9,b.x+2,b.x+b.w-2);
      let closest=null, best=Infinity;
      for(const q of b.cells)if(q.life>0){
        const d=Math.hypot((q.x+q.w/2-px)*.82,q.y+8-py);
        if(d<best){best=d;closest=q;}
      }
      if(best<28)damage(b,closest,input);
    }
    for(const d of s.drones)if(Math.hypot(d.x-s.x-s.dir*11,d.y-s.y+13)<24){
      d.gone=true;s.score+=35;particles(s,d.x,d.y,["#ffbe87","#667e9a","#d7ddd0"],12);
      fx(input,"point");
    }
  }
  function step(raw,input={}){
    const dt=clamp(Number(raw)||0,0,.05);
    if(!(dt>0)||s.phase!=="play")return;
    s.time+=dt;s.jumpLock=Math.max(0,s.jumpLock-dt);s.punch=Math.max(0,s.punch-dt);s.stagger=Math.max(0,s.stagger-dt);s.inv=Math.max(0,s.inv-dt);
    updateParticles(s,dt);
    for(const b of s.blocks)if(b.fall>0&&!b.gone){
      b.fall+=dt;
      if(Math.floor(s.time*22)!==Math.floor((s.time-dt)*22))
        particles(s,b.x+rand(s.time*71)*b.w,STREET-5,["#bd8b7f","#d5a28a","#8e7281"],3,.8);
      if(b.fall>.8)b.gone=true;
    }
    if(s.blocks.every(b=>b.gone)){
      if(!s.clearAt){s.clearAt=s.time+1.05;s.score+=Math.ceil(s.clock)*2;fx(input,"win");}
      if(s.time>=s.clearAt){
        if(s.stage===city.length)end("won",input);
        else{s.stage++;s.energy=Math.min(100,s.energy+28);init();}
      }
      return;
    }
    s.clock=Math.max(0,s.clock-dt);
    if(!s.clock||s.energy<=0){end("lost",input);return;}
    const x=clamp(input.x||0,-1,1),y=clamp(input.y||0,-1,1);
    if(Math.abs(x)>.15)s.dir=Math.sign(x);
    if(!s.stagger){
      if((input.bp||input.b&&!s.bump)&&(s.y>=STREET-.1||s.attached)){
        s.attached=null;s.jumpLock=.24;s.vy=-101;s.y-=1;s.vx=s.dir*52;fx(input,"boost");
      }
      if(s.attached&&(s.attached.fall||s.attached.gone||s.y>=STREET&&y>.16))s.attached=null;
      if(!s.attached&&s.jumpLock===0&&y<-.18)s.attached=locate()??null;
      if(s.attached){
        s.vx=fade(s.vx,x*66,14,dt);s.vy=fade(s.vy,y*62,14,dt);
        s.x=clamp(s.x+s.vx*dt,s.attached.x-7,s.attached.x+s.attached.w+7);
        s.y=clamp(s.y+s.vy*dt,s.attached.top+4,STREET);
        if(s.x<=s.attached.x-6&&x<-.65||s.x>=s.attached.x+s.attached.w+6&&x>.65)s.attached=null;
      }else{
        s.vx=fade(s.vx,x*81,9,dt);s.vy=Math.min(149,s.vy+232*dt);
        s.x=clamp(s.x+s.vx*dt,12,W-12);s.y=Math.min(STREET,s.y+s.vy*dt);
        if(s.y>=STREET)s.vy=0;
      }
    }else{
      s.x=clamp(s.x+s.vx*dt,12,W-12);s.y=Math.min(STREET,s.y+s.vy*dt);s.vy=Math.min(155,s.vy+245*dt);
      if(s.y>=STREET)s.vy=0;
    }
    if(input.ap||input.a)punch(input);
    s.bump=Boolean(input.b);
    if(s.time>s.nextDrone&&s.drones.length<3){
      const sign=rand(s.time*911)>.5?1:-1;
      s.drones.push({x:sign>0?-13:W+13,y:Math.max(36,s.y-23),sign,a:0,gone:false,mark:0,vu:0});
      s.nextDrone=s.time+8/scene().drone;
    }
    for(const d of s.drones){
      if(d.gone)continue;
      d.a+=dt;
      d.x+=d.sign*scene().drone*63*dt;
      d.y=fade(d.y,clamp(s.y-12+Math.sin(d.a*4)*10,37,STREET-12),.9,dt);
      if(d.x<-25||d.x>W+25){d.gone=true;continue;}
      if(!s.inv&&Math.hypot(d.x-s.x,d.y-s.y+10)<12){
        s.energy=Math.max(0,s.energy-18);s.inv=1.6;s.stagger=.29;s.attached=null;s.vx=d.sign*58;s.vy=-53;
        particles(s,s.x,s.y-13,["#f2c38a","#e28b82"],14);
        d.gone=true;fx(input,"hit");
        if(s.energy<=0){end("lost",input);return;}
      }
    }
    s.drones=s.drones.filter(d=>!d.gone);
  }
  function block(c,b,zone){
    if(b.gone)return;
    const slide=b.fall?Math.floor(b.fall*b.fall*120):0,shake=b.fall?Math.sin(s.time*46)*3:0;
    const X=b.x+shake,T=b.top+slide, height=STREET-b.top;
    rect(c,"#2d293b",X+b.w,T+4,7,height-slide);
    rect(c,zone.palette[0],X,T,b.w,height-slide);
    rect(c,zone.palette[1],X,T,b.w-5,3);
    rect(c,zone.palette[2],X+1,T-3,b.w-2,3);
    for(let i=0;i<b.rows;i++)rect(c,"#4f4a61",X,T+i*16+15,b.w-5,1);
    for(const q of b.cells){
      const x=q.x+shake,y=q.y+slide;
      if(y>STREET-3)continue;
      if(q.life){
        rect(c,zone.palette[1],x+2,y+2,q.w-4,Math.min(12,STREET-y-1));
        rect(c,"#303751",x+5,y+4,q.w-10,Math.min(8,STREET-y-2));
        if((q.x*5+q.y*2)%9<4)rect(c,"#e3ac78",x+6,y+5,q.w-13,4);
        else rect(c,"#647c93",x+6,y+5,q.w-13,3);
        rect(c,zone.palette[2],x+5,y+12,q.w-10,1);
      }else{
        poly(c,"#352c3f",[[x+2,y+2],[x+q.w-4,y+1],[x+q.w-1,y+8],[x+q.w-5,y+14],[x+2,y+13]]);
        rect(c,"#b97975",x+5,y+9,4,2);rect(c,"#a47780",x+q.w-7,y+6,3,2);
      }
    }
    rect(c,"#453c52",X-1,T-4,Math.max(0,b.w+2),2);
    rect(c,"#c18a83",X+3,T-5,b.w-4,1);
  }
  function draw(c){
    const zone=scene();
    for(let i=0;i<6;i++)rect(c,zone.sky[i],0,i*31,W,32);
    rect(c,"#d39477",309,25,24,16);rect(c,"#e8ae83",314,20,14,26);
    for(let i=0;i<15;i++){
      const x=i*27.4,y=105+rand(i+9)*44;
      rect(c,"#4d485f",x,y,21,STREET-y);
      rect(c,"#65596b",x+2,y-2,17,3);
      if(i%3===0)rect(c,"#8a6c76",x+7,y-7,1,6);
      for(let j=0;j<4;j++)if(rand(i*4+j)>.42)rect(c,"#a08384",x+5+j%2*9,y+8+Math.floor(j/2)*10,3,2);
    }
    for(const b of s.blocks)block(c,b,zone);
    rect(c,"#73606b",0,STREET-2,W,4);rect(c,"#443e55",0,STREET+2,W,H-STREET);
    rect(c,"#aaa083",0,STREET+4,W,1);rect(c,"#353248",0,STREET+17,W,12);
    for(let i=0;i<19;i++){rect(c,"#756575",i*21,STREET+7,11,1);rect(c,"#b69082",i*21+5,STREET+25,8,2);}
    for(const d of s.drones){
      const x=d.x,y=d.y;
      rect(c,"#403957",x-8,y-2,16,6);rect(c,"#7b9ba0",x-5,y-4,10,7);
      rect(c,"#eee2b2",x-3,y-3,6,2);rect(c,"#d37d78",x+d.sign*7,y,3,2);
      const blade=Math.round(9+Math.sin(s.time*64)*5);
      rect(c,"#d5bbad",x-blade,y-6,blade*2,1);rect(c,"#a99299",x-1,y-6,1,4);
    }
    if(s.inv<=0||Math.floor(s.time*15)%2===0){
      const x=s.x,y=s.y,jig=Math.round(Math.sin(s.time*12)*2*clamp(Math.abs(s.vy+s.vx)/30,0,1));
      const d=s.dir,p=s.punch>0?Math.round(Math.sin(s.punch/.25*Math.PI)*9):0;
      rect(c,"#54455b",x-11,y+1,23,2);
      rect(c,"#2b2a46",x-8,y-22,16,20);
      rect(c,"#835e8c",x-7,y-20,14,16);
      rect(c,"#bb8fb0",x-5,y-15,10,9);
      rect(c,"#553b67",x-7,y-7-jig,5,7+jig);rect(c,"#553b67",x+2,y-7+jig,5,7-jig);
      rect(c,"#ddb494",x-6,y-2-jig,4,2);rect(c,"#ddb494",x+3,y-2+jig,4,2);
      rect(c,"#503b69",x+d*(8+p/2)-3,y-16-jig,6+p,5);
      rect(c,"#e3aa95",x+d*(10+p)-2,y-15-jig,4,4);
      rect(c,"#75527d",x-d*8-2,y-15+jig,5,7);
      rect(c,"#523a60",x-7,y-29,14,10);
      rect(c,"#a976a4",x-6,y-29,12,8);rect(c,"#c990b3",x-5,y-30,7,2);
      rect(c,"#efd6a9",x+d*3-2,y-26,3,2);rect(c,"#251e36",x+d*3,y-26,1,2);
      rect(c,"#e1a98e",x+d*4-2,y-23,5,3);
      if(p>3)rect(c,"#e6bb99",x+d*(16+p),y-13-jig,3,1);
    }
    drawParticles(c,s);
    rect(c,"#231f38dd",8,8,130,20);text(c,"#f2d5a6",zone.name,13,12);
    rect(c,"#46344c",12,22,121,3);rect(c,s.energy>32?"#edb68d":"#ee7a85",12,22,Math.max(1,s.energy*1.21),3);
    rect(c,"#231f38dd",308,8,68,17);text(c,"#f2d5a6",Math.ceil(s.clock)+"s · "+s.blocks.filter(b=>b.gone).length+"/"+s.blocks.length,313,12);
    if(s.combo>2&&s.time<s.comboUntil)text(c,"#ffe4ac","x"+s.combo,clamp(s.x+15,4,351),s.y-39);
    if(s.clearAt)text(c,"#ffe2ac",s.stage===city.length?"ULTIMA OFFICINA CHIUSA":"QUARTIERE LIBERATO",131,38,10);
  }
  function status(){return {phase:s.phase,score:s.score,stage:s.stage,
    objective:"Svuota i macchinari del quartiere ("+s.blocks.filter(b=>b.gone).length+"/"+s.blocks.length+")",
    summary:s.phase==="won"?"Città salva dal rumore, un’officina alla volta.":s.phase==="lost"?(!s.clock?"È scaduto il turno.":"Ti hanno fermato i droni di manutenzione."):undefined};}
  return {state:s,step,draw,status};
}
export const rampage={
  id:"rampage",title:"Babbuino Colossale",original:"Rampage",year:1986,
  description:"Scala tre quartieri di officine abbandonate e smontali pezzo per pezzo. È un lavoro da babbuino gigante.",
  controls:"LS muovi / ↑ arrampicati · ✕ colpisci · ○ salta o staccati",
  create:createRampage,
};

const courses=[
  {name:"L’anello di rame",points:[[72,55],[309,55],[334,77],[336,153],[310,169],[74,169],[45,146],[46,78]],
    oil:[[303,166]], asphalt:"#454d5d", curb:"#ca7377", field:"#3a5361", laps:3},
  {name:"La Esse dei condensatori",points:[[67,48],[295,48],[335,77],[335,130],[302,159],[226,160],[191,111],[158,108],[128,165],[65,165],[45,127],[45,75]],
    oil:[[323,140],[194,120]],asphalt:"#45475a",curb:"#d79a77",field:"#415a56",laps:3},
  {name:"Il pegno del tornante",points:[[75,45],[310,45],[340,75],[340,118],[299,151],[258,141],[246,110],[217,110],[199,164],[64,172],[42,134],[42,80]],
    oil:[[297,147],[81,170]],asphalt:"#4b4961",curb:"#c2878c",field:"#414e65",laps:4},
];
function shapeCourse(config){
  let points=config.points;
  for(let n=0;n<3;n++)points=points.flatMap((p,i)=>{
    const q=points[(i+1)%points.length];
    return [[p[0]*.75+q[0]*.25,p[1]*.75+q[1]*.25],[p[0]*.25+q[0]*.75,p[1]*.25+q[1]*.75]];
  });
  let length=0;
  const segments=points.map(([x,y],i)=>{
    const [u,v]=points[(i+1)%points.length],dx=u-x,dy=v-y,l=Math.hypot(dx,dy), from=length;
    length+=l;return {x,y,dx,dy,l,from,angle:Math.atan2(dy,dx)};
  });
  function at(t){
    const arc=mod(t,length),p=segments.find(v=>arc<v.from+v.l)??segments.at(-1),q=(arc-p.from)/p.l;
    return {x:p.x+p.dx*q,y:p.y+p.dy*q,angle:p.angle,arc};
  }
  function nearest(x,y){
    let best=Infinity, result;
    for(const p of segments){
      const f=clamp(((x-p.x)*p.dx+(y-p.y)*p.dy)/(p.l*p.l),0,1),X=p.x+p.dx*f,Y=p.y+p.dy*f,dist=(x-X)**2+(y-Y)**2;
      if(dist<best){best=dist;result={x:X,y:Y,arc:mod(p.from+f*p.l,length),angle:p.angle,distance:0};}
    }
    result.distance=Math.sqrt(best);return result;
  }
  const startArc=36;
  const gates=Array.from({length:10},(_,i)=>at(startArc+i*length/10));
  const crate=at(startArc+length*.46);
  return {...config,points,segments,length,at,nearest,gates,startArc,crate};
}
const tracks=courses.map(shapeCourse);
function crossing(car,gate){
  const u=Math.cos(gate.angle),v=Math.sin(gate.angle);
  const a=(car.px-gate.x)*u+(car.py-gate.y)*v,b=(car.x-gate.x)*u+(car.y-gate.y)*v;
  if(a>=0||b<0||b-a<.00001)return false;
  const t=-a/(b-a);
  return Math.abs(-(car.px+(car.x-car.px)*t-gate.x)*v+(car.py+(car.y-car.py)*t-gate.y)*u)<=14.8;
}
function makeCar(i,t){
  const lane=i%2===0?-5:5,p=t.at(t.startArc-11-Math.floor(i/2)*15);
  return {id:i,x:p.x-Math.sin(p.angle)*lane,y:p.y+Math.cos(p.angle)*lane,angle:p.angle,
    px:p.x,py:p.y,vx:0,vy:0,speed:0,steer:0,arc:p.arc,gate:1,laps:0,finish:null,
    col:["#f3bb72","#dc7e87","#80c6d0","#b1c084"][i],lapTime:0,oil:0};
}
export function createSuperSprint(){
  const s={phase:"play",stage:1,score:0,clock:0,time:0,countdown:2.1,cars:[],particles:[],bolts:0,
    nextBolt:0,boost:0,heat:0,rank:1,clearAt:0,bump:false,skips:0};
  const track=()=>tracks[s.stage-1];
  function init(){
    s.countdown=2.1;s.clock=0;s.nextBolt=0;s.boost=0;s.rank=1;s.clearAt=0;s.particles.length=0;
    s.cars=Array.from({length:4},(_,i)=>makeCar(i,track()));s.heat=0;
  }
  init();
  function integrate(c,dt,command,t){
    const p=t.nearest(c.x,c.y),road=p.distance<13;
    const wet=road&&t.oil.some(([x,y])=>Math.hypot(c.x-x,(c.y-y)*1.25)<8);
    c.oil=fade(c.oil,wet?1:0,wet?14:2,dt);
    const fx=Math.cos(c.angle),fy=Math.sin(c.angle),speed=Math.hypot(c.vx,c.vy);
    const u=c.vx*fx+c.vy*fy,v=c.vy*fx-c.vx*fy;
    const active=c.id===0&&s.boost>0;
    const cap=(c.id===0?105:90+c.id*2)+(active?29:0);
    const engine=command.gas*(active?158:105)*(road?1:.56);
    const brake=command.brake*(u>2?150:0);
    const next=clamp(u+(engine-u*(road?.50:1.75)-brake)*dt,0,road?cap:cap*.52);
    c.steer=fade(c.steer,command.steer,15,dt);
    c.angle+=c.steer*(2.45+clamp(speed/43,0,1)*.84)*clamp(speed/20,.20,1)*(1-c.oil*.44)*dt;
    const xx=Math.cos(c.angle),yy=Math.sin(c.angle);
    const lateral=fade(v,0,(road?13:8)*(1-c.oil*.86),dt)-c.steer*speed*(.20+c.oil*.31)*dt;
    c.vx=xx*next-yy*lateral;c.vy=yy*next+xx*lateral;
    c.px=c.x;c.py=c.y;
    c.x=clamp(c.x+c.vx*dt,12,W-12);c.y=clamp(c.y+c.vy*dt,27,H-23);
    c.speed=Math.hypot(c.vx,c.vy);
    if(wet&&Math.floor(s.time*20)!==Math.floor((s.time-dt)*20))particles(s,c.x,c.y,["#3a354b","#74677a"],2,.5);
  }
  function cpu(c,t){
    const near=t.nearest(c.x,c.y), speed=c.speed;
    const target=t.at(near.arc+10+speed*.11);
    const far=t.at(near.arc+22+speed*.28);
    const k=Math.abs(turn(near.angle,far.angle));
    let lane=[0,3,-3,1][c.id];
    for(const o of s.cars){
      if(o===c||o.finish!==null)continue;
      const along=(o.x-c.x)*Math.cos(c.angle)+(o.y-c.y)*Math.sin(c.angle);
      const side=-(o.x-c.x)*Math.sin(c.angle)+(o.y-c.y)*Math.cos(c.angle);
      if(along>3&&along<17&&Math.abs(side)<7)lane+=side>0?-4:4;
    }
    lane=clamp(lane,-6,6);
    const wish=Math.atan2(target.y+Math.cos(target.angle)*lane-c.y,target.x-Math.sin(target.angle)*lane-c.x);
    const delta=turn(c.angle,wish);
    const want=clamp(72+c.id*2+(s.stage-1)*2-k*32-Math.abs(delta)*13,25,79);
    return {steer:clamp(delta*2.35,-1,1),gas:clamp((want-speed)*.047+.37,.12,1),
      brake:speed>want+9?clamp((speed-want-9)*.035,0,.50):0};
  }
  function step(raw,input={}){
    const dt=clamp(Number(raw)||0,0,.05);
    if(!(dt>0)||s.phase!=="play")return;
    s.time+=dt;
    updateParticles(s,dt,25);
    if(s.countdown>0){
      s.countdown=Math.max(0,s.countdown-dt);
      if(s.countdown===0)fx(input,"point");
      return;
    }
    if(s.clearAt>0){
      if(s.time>=s.clearAt){
        if(s.stage===tracks.length){s.phase="won";fx(input,"win");}
        else{s.stage++;init();}
      }
      return;
    }
    s.clock+=dt;
    if(s.clock>130){s.phase="lost";fx(input,"lose");return;}
    s.boost=Math.max(0,s.boost-dt);
    s.heat=Math.max(0,s.heat-dt);
    if((input.ap||input.a&&!s.bump)&&s.bolts>0&&!s.boost){
      s.bolts--;s.boost=.95;fx(input,"boost");
    }
    s.bump=Boolean(input.a);
    const t=track();
    for(const c of s.cars)if(c.finish===null){
      const command=c.id===0?{steer:clamp(input.x||0,-1,1),gas:clamp(input.r2||0,0,1),brake:clamp(input.l2||0,0,1)}:cpu(c,t);
      integrate(c,dt,command,t);
      if(crossing(c,t.gates[c.gate])){
        if(c.gate===0){c.laps++;c.lapTime=s.clock;if(c.id===0)fx(input,"point");}
        c.gate=(c.gate+1)%t.gates.length;
        if(c.laps>=t.laps)c.finish=s.clock;
      }
    }
    for(let i=0;i<4;i++)for(let j=i+1;j<4;j++){
      const a=s.cars[i],b=s.cars[j];
      if(a.finish!==null||b.finish!==null)continue;
      const dx=a.x-b.x,dy=a.y-b.y,len=Math.hypot(dx,dy);
      if(len<7.4&&len>.03){
        const x=dx/len,y=dy/len,k=(7.4-len)*.51;
        a.x+=x*k;a.y+=y*k;b.x-=x*k;b.y-=y*k;
        const vel=(a.vx-b.vx)*x+(a.vy-b.vy)*y;
        if(vel<0){
          a.vx-=x*vel*.54;a.vy-=y*vel*.54;b.vx+=x*vel*.54;b.vy+=y*vel*.54;
          if(i===0&&vel<-23&&s.heat===0){s.heat=.45;particles(s,a.x,a.y,["#ffba80","#f4ddbc"],6,.65);fx(input,"hit");}
        }
      }
    }
    const p=s.cars[0];
    if(s.clock>s.nextBolt&&Math.hypot(p.x-t.crate.x,p.y-t.crate.y)<7){
      s.bolts=Math.min(3,s.bolts+1);s.nextBolt=s.clock+13;s.score+=35;fx(input,"grab");
    }
    for(const c of s.cars){
      const loc=t.nearest(c.x,c.y), start=mod(loc.arc-t.startArc,t.length);
      const gate=c.gate===0?t.length:c.gate*t.length/t.gates.length;
      const latest=gate-t.length/t.gates.length;
      c.arc=c.laps*t.length+(start>t.length*.85&&c.gate===1?-8:clamp(start,latest,gate-.03));
    }
    const order=s.cars.slice().sort((a,b)=>a.finish!==null||b.finish!==null?
      (a.finish??Infinity)-(b.finish??Infinity)||a.id-b.id:b.arc-a.arc);
    s.rank=order.indexOf(p)+1;
    if(p.finish!==null){
      if(s.rank<=2){s.clearAt=s.time+1.35;s.score+=(s.rank===1?500:330)+Math.ceil(Math.max(0,84-s.clock));fx(input,"win");}
      else {s.phase="lost";fx(input,"lose");}
    }
  }
  function paintTrack(c,t){
    rect(c,"#242b45",0,0,W,H);rect(c,"#536279",8,22,368,172);rect(c,t.field,13,26,358,164);
    for(let i=0;i<135;i++){
      const x=14+rand(i*3+9)*354,y=27+rand(i*7+1)*161;
      rect(c,i%3?"#475763":"#566677",x,y,1+i%4,1);
    }
    for(let i=0;i<14;i++){
      const x=14+i*26;
      rect(c,i%2?"#66718a":"#7d718b",x,22,20,7);rect(c,"#293b53",x+1,24,17,2);
      for(let j=0;j<7;j++)rect(c,["#ae8490","#c1a08f","#aad1cb"][j%3],x+j*2+2,23+j%3,1,1);
    }
    const path=[...t.points,t.points[0]];
    stroke(c,"#302b44",34,path);stroke(c,"#879797",30,path);stroke(c,t.asphalt,25,path);
    for(let arc=0;arc<t.length;arc+=8){
      const q=t.at(arc),u=Math.cos(q.angle),v=Math.sin(q.angle);
      for(const side of [-1,1]){
        const x=q.x-v*side*13.4,y=q.y+u*side*13.4;
        stroke(c,Math.floor(arc/8)%2? t.curb:"#e3c2a0",2.0,[[x-u*2.5,y-v*2.5],[x+u*2.5,y+v*2.5]]);
      }
    }
    for(const [x,y] of t.oil){
      poly(c,"#373348",[[x-9,y],[x-5,y-4],[x+5,y-5],[x+9,y-2],[x+7,y+4],[x-4,y+4]]);
      rect(c,"#80758b",x-3,y-3,5,1);rect(c,"#625371",x+2,y,4,1);
    }
    const g=t.gates[0], ca=Math.cos(g.angle),sa=Math.sin(g.angle);
    for(let i=0;i<8;i++)for(let j=0;j<2;j++)rect(c,(i+j)%2?"#30233a":"#f0d7b6",g.x-sa*(i*3-11)+ca*(j*3-2),g.y+ca*(i*3-11)+sa*(j*3-2),3,3);
    rect(c,"#777688",14,189,356,2);
    for(let i=0;i<10;i++)rect(c,"#6b5c77",16+i*35,197,17,2);
    text(c,"#e4b996","MICRO SPRINT   /   "+t.name.toUpperCase(),15,201);
  }
  function draw(c){
    const t=track();
    paintTrack(c,t);
    if(s.clock>s.nextBolt){
      const {x,y}=t.crate;
      rect(c,"#6d4d69",x-4,y-4,9,9);rect(c,"#ffe0a2",x-2,y-2,5,5);rect(c,"#b68372",x-1,y-1,3,3);
    }
    for(const car of s.cars){
      const u=Math.cos(car.angle),v=Math.sin(car.angle);
      const p=(a,b)=>[Math.round(car.x+a*u-b*v),Math.round(car.y+a*v+b*u)];
      poly(c,"#2c2742",[p(-6,-3.8),p(6,-3.7),p(6,3.8),p(-6,3.8)]);
      poly(c,car.col,[p(-5,-2.8),p(5,-2.3),p(5,2.3),p(-5,2.8)]);
      poly(c,"#363854",[p(-1.5,-1.8),p(2,-1.6),p(2,1.6),p(-1.5,1.8)]);
      rect(c,"#f1deb3",...p(4,0),2,1);
      if(car.id===0){
        if(s.boost>0&&car.finish===null)stroke(c,"#ef986f",2,[p(-8,0),p(-13+Math.sin(s.time*63)*3,0)]);
        const x=car.x,y=car.y-9;
        poly(c,"#f9d9a1",[[x-3,y-3],[x+3,y-3],[x,y+1]]);
      }
    }
    drawParticles(c,s);
    text(c,"#f0d6aa","GIRO "+Math.min(t.laps,s.cars[0].laps+1)+"/"+t.laps,15,8);
    text(c,"#c0d3ca","NITRO "+s.bolts,172,8);
    text(c,"#f0d6aa",s.rank+"° / 4",326,8);
    if(s.countdown>0||s.clearAt>0){
      rect(c,"#251e37e8",151,86,82,27);
      text(c,"#fff0c4",s.clearAt>0?"PODIO!":s.countdown>.32?String(Math.ceil(s.countdown)):"VIA!",s.clearAt>0?166:s.countdown>.32?187:174,91,16);
    }
  }
  function status(){return {phase:s.phase,score:s.score,stage:s.stage,objective:"Arriva nei primi due · "+track().name,
    summary:s.phase==="won"?"Tre podi. Il trofeo in rame è tuo.":s.phase==="lost"?"Fuori dai primi due: riprova e sfrutta i nitro.":undefined};}
  return {state:s,step,draw,status,get course(){return track();}};
}
export const superSprint={
  id:"super-sprint",title:"Micro Sprint",original:"Super Sprint",year:1986,
  description:"Quattro bolidi minuscoli e tre piste d’asfalto interamente in vista. Evita l’olio, raccogli nitro e difendi il podio.",
  controls:"LS sterza · R2 accelera · L2 frena · ✕ usa nitro",
  create:createSuperSprint,
};
