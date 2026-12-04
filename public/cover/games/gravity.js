const W=384,H=216,TAU=Math.PI*2;
const clip=(v,a,b)=>Math.max(a,Math.min(v,b));
const amt=v=>clip(Number(v)||0,0,1);
const theta=a=>Math.atan2(Math.sin(a),Math.cos(a));
const noise=n=>{const x=Math.sin(n*234.31+12.43)*8476.221;return x-Math.floor(x);};
const rect=(c,color,x,y,w=1,h=1)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));};
function poly(c,color,points){
  c.beginPath();c.moveTo(...points[0].map(Math.round));
  for (const p of points.slice(1))c.lineTo(...p.map(Math.round));
  c.closePath();c.fillStyle=color;c.fill();
}
function line(c,color,w,...points){
  c.strokeStyle=color;c.lineWidth=w;c.lineCap="butt";c.beginPath();c.moveTo(...points[0].map(Math.round));
  for(const p of points.slice(1))c.lineTo(...p.map(Math.round));c.stroke();
}
function label(c,ink,x,y,copy){c.fillStyle=ink;c.font="bold 8px monospace";c.textBaseline="top";c.fillText(copy,x,y);}
function surface(points,x){
  x=clip(x,0,W);
  for(let i=1;i<points.length;i++){
    const [b,v]=points[i], [a,u]=points[i-1];
    if(x<=b)return u+(v-u)*(x-a)/(b-a);
  }
  return points.at(-1)[1];
}
function sky(c,t,stage,palette){
  for(let i=0;i<6;i++)rect(c,palette[i],0,i*36,W,36);
  for(let i=0;i<69;i++){
    const x=noise(i*13+2)*W,y=noise(i*41+70)*165,glow=(Math.sin(t*1.3+i*8)+1)*.5;
    rect(c,i%9===0&&glow>.74?"#ccc2a5":i%3===0?"#788594":"#58677d",x,y,i%17===0?2:1,1);
  }
  const px=302-stage*19,py=57+stage*5;
  for(let y=-20;y<=20;y++){
    const w=Math.sqrt(400-y*y);
    rect(c,y<-9?"#b6a898":y<7?"#928189":"#605f75",px-w,py+y,2*w+1,1);
    if(w>12&&y%5===0)rect(c,"#a08b8c",px-w+4,py+y,2*w-10,1);
  }
}
function terrain(c,points,base,rim,highlight,up=false){
  poly(c,base,[...points,[W,up?0:H],[0,up?0:H]]);
  for(let i=1;i<points.length;i++){
    const [a,y]=points[i-1],[b,v]=points[i],off=up?-1:1;
    poly(c,i%2?rim:highlight,[[a,y],[b,v],[b,v+off*(9+noise(i)*8)],[a,y+off*(5+noise(i+4)*7)]]);
    line(c,highlight,1,[a,y],[b,v]);
  }
  for(let i=0;i<79;i++){
    const x=noise(i*19+3)*W,y=surface(points,x)+(up?-1:1)*(7+noise(i*8)*26);
    rect(c,i%5===0?highlight:rim,x,y,i%7===0?5:1,1);
  }
}
function capsule(c,s,t,tow){
  const co=Math.cos(s.angle),si=Math.sin(s.angle);
  const at=(x,y)=>[s.x+co*x-si*y,s.y+si*x+co*y];
  if(s.power>.02){
    const l=7+s.power*(9+(Math.sin(t*47)+1)*3);
    poly(c,"#b65954",[at(-3,4),at(0,l),at(3,4)]);
    poly(c,"#f2a76e",[at(-2,4),at(0,l*.74),at(2,4)]);
    poly(c,"#fff0a8",[at(-1,4),at(0,l*.5),at(1,4)]);
  }
  if(!tow){
    for(const k of [-1,1]){
      line(c,"#272432",3,at(k*3,2),at(k*6,7));
      line(c,"#d1b294",1,at(k*3,2),at(k*6,7),at(k*9,7));
    }
  }
  poly(c,"#202331",[at(-6,4),at(-5,-5),at(0,-9),at(5,-5),at(6,4),at(0,6)]);
  poly(c,tow?"#d39b66":"#d6b392",[at(-5,3),at(-4,-5),at(0,-8),at(4,-5),at(5,3)]);
  poly(c,"#547b8e",[at(-3,-3),at(0,-6),at(3,-3),at(0,0)]);
  line(c,"#c0d0c0",1,at(-1,-4),at(1,-5));
  line(c,"#664e61",2,at(-3,4),at(3,4));
}
function spark(s){
  s.bits=Array.from({length:22},(_,i)=>({x:s.ship.x,y:s.ship.y,dx:(noise(i*17)-.5)*97,dy:(noise(i+74)-.5)*77,t:.28+noise(i*38)*.7}));
}
function updateBits(s,dt){
  for(const b of s.bits){b.x+=b.dx*dt;b.y+=b.dy*dt;b.dy+=32*dt;b.t-=dt;}
  s.bits=s.bits.filter(b=>b.t>0);
}
function drawBits(c,s){for(const b of s.bits)rect(c,b.t>.34?"#ffd49b":"#bd6c61",b.x,b.y,b.t>.42?2:1,1);}
function shipAt(x,y,vx=0,vy=0){return {x,y,vx,vy,angle:0,w:0,power:0};}
function steer(s,dt,i,g,thrust,extra=0){
  const p=s.ship, k=clip((Number(i.x)||0)+(Number(i.rx)||0)*.8,-1,1);
  const desired=k*(extra?3.1:2.55);
  p.w=desired+(p.w-desired)*Math.exp(-dt*13);
  p.angle=theta(p.angle+p.w*dt);
  const request=Math.max(amt(i.r2),i.a&&!extra?1:0,amt(-(i.y||0)));
  const burn=request*(extra?5.4:9.6)*dt, power=burn>0&&s.fuel>0?request:0;
  if(power>.30&&p.power<.18&&s.time>(s.nextThrustSound??0)){
    i.sfx?.("boost");s.nextThrustSound=s.time+.65;
  }
  s.fuel=Math.max(0,s.fuel-burn);
  p.power=power;
  p.vx+=Math.sin(p.angle)*thrust*power*dt;
  p.vy+=(g-Math.cos(p.angle)*thrust*power)*dt;
  const drag=Math.exp(-dt*.045);
  p.vx=clip(p.vx*drag,-145,145);p.vy=clip(p.vy*drag,-145,145);
  p.x+=p.vx*dt;p.y+=p.vy*dt;
}
function lose(s,i){
  if(s.delay>0)return;
  spark(s);s.lives--;s.delay=1.05;s.reset=true;
  s.ship.power=0;i.sfx?.("hit");
  if(s.lives===0){s.phase="lost";i.sfx?.("lose");}
}
function advance(s,dt,load){
  if(s.delay<=0)return false;
  s.delay=Math.max(0,s.delay-dt);
  if(!s.delay&&s.phase==="play"){s.index+=s.reset?0:1;load();}
  return true;
}
function footer(c,s,more){
  rect(c,"#221e30",8,8,W-16,15);
  rect(c,"#885f6c",8,22,W-16,1);
  label(c,"#f1d2b3",14,12,`CARBURANTE ${String(Math.floor(s.fuel)).padStart(3)}`);
  rect(c,"#54424d",104,14,55,4);
  rect(c,s.fuel<20?"#df8573":"#e7b874",104,14,55*clip(s.fuel/(s.fuelMax??100),0,1),4);
  label(c,"#d1bec4",168,12,more);
  label(c,"#edccad",327,12,`NAVI ${s.lives}`);
}
const lunarFields=[
  {name:"Mare di Rame",g:27,fuel:100,launch:[116,42,12,3],map:[[0,146],[30,130],[56,154],[82,173],[112,173],[136,167],[164,179],[223,179],[254,159],[276,164],[303,164],[330,176],[353,157],[384,162]],pads:[[164,223,179,1],[276,303,164,2]]},
  {name:"Cratere delle Lanterne",g:32,fuel:89,launch:[300,36,-16,4],map:[[0,162],[28,156],[47,143],[62,146],[88,192],[121,192],[150,178],[176,186],[226,186],[247,151],[278,169],[322,169],[350,155],[384,130]],pads:[[176,226,186,1],[88,121,192,2]]},
  {name:"Cresta Terminatore",g:36,fuel:80,launch:[89,40,25,10],map:[[0,154],[32,181],[64,181],[87,139],[103,139],[125,104],[149,106],[169,147],[188,158],[211,170],[251,170],[280,180],[308,172],[347,172],[370,184],[384,173]],pads:[[308,347,172,1],[211,251,170,2],[32,64,181,3]]},
];
const lunarPalette=["#161c32","#1e233e","#35304a","#4a3c54","#65475b","#795567"];
function lunarCreate(){
  const s={phase:"play",index:0,score:0,lives:3,time:0,delay:0,reset:false,bits:[],fuel:100,ship:null};
  const field=()=>lunarFields[s.index];
  function load(){s.ship=shipAt(...field().launch);s.fuel=s.fuelMax=field().fuel;s.reset=false;s.bits=[];}
  load();
  function step(raw,input={}){
    const dt=clip(raw,0,.033);s.time+=dt;updateBits(s,dt);
    if(s.phase!=="play"||advance(s,dt,load))return;
    const f=field(),p=s.ship;
    steer(s,dt,input,f.g,85);
    if(input.bp&&s.fuel>=14){
      s.fuel-=14;p.vy=Math.min(p.vy-43,-21);p.vx*=.55;p.angle*=.37;input.sfx?.("boost");
    }
    const pad=f.pads.find(([a,b,y])=>p.x>=a+8&&p.x<=b-8&&p.y+7>=y-1);
    if(pad&&Math.abs(p.vx)<=18&&p.vy>=0&&p.vy<28&&Math.abs(p.angle)<.31){
      p.x=clip(p.x,pad[0]+8,pad[1]-8);p.y=pad[2]-7;p.vx=p.vy=p.angle=p.power=0;
      s.score+=Math.round((240+s.fuel*1.8)*pad[3]);
      if(s.index===lunarFields.length-1){s.phase="won";input.sfx?.("win");}
      else {s.delay=1.12;input.sfx?.("point");}
    }else if(p.x<5||p.x>W-5||p.y<-27||
      Array.from([-7,0,7]).some(dx=>p.y+7>=surface(f.map,p.x+dx)))lose(s,input);
  }
  function draw(c){
    const f=field(),p=s.ship;
    sky(c,s.time,s.index,lunarPalette);
    const range=[[0,155],[33,143],[58,149],[85,130],[116,136],[147,123],[178,146],[208,139],[240,155],[268,129],[291,132],[328,120],[358,141],[384,150]];
    terrain(c,range,"#373047","#514158","#614b61");
    terrain(c,f.map,"#473845","#665061","#a18587");
    for(const [a,b,y,m] of f.pads){
      rect(c,"#211f2f",a-2,y-2,b-a+4,6);
      rect(c,m>1?"#c88770":"#cfaf8a",a,y-2,b-a,2);
      for(let x=a+3;x<b-3;x+=7)rect(c,"#7b625c",x,y+1,3,2);
      for(const x of [a,b]){rect(c,"#372d3e",x-1,y-7,3,6);rect(c,s.time*3%2>1?"#fff1c1":"#d7ad81",x-1,y-8,3,2);}
      label(c,"#fff0bd",Math.round((a+b)/2)-7,y+6,`×${m}`);
    }
    if(!s.reset)capsule(c,p,s.time,false);
    drawBits(c,s);
    footer(c,s,`VY ${Math.round(p.vy)}  VX ${Math.round(p.vx)}`);
    label(c,"#ddc9c3",13,28,f.name.toUpperCase());
    if(s.delay&&!s.reset)label(c,"#fcdda9",147,102,"CONTATTO MORBIDO");
  }
  return {state:s,step,draw,status:()=>({phase:s.phase,score:s.score,stage:s.index+1,
    objective:`${field().name} · Atterra piano e in asse. Piazzole strette: più punti.`,
    summary:s.phase==="won"?"Tre atterraggi riusciti.":s.phase==="lost"?"Hai esaurito le capsule.":undefined})};
}
const thrustFields=[
  {name:"Miniera delle Lune",g:24,mass:1.55,launch:[70,58],pod:[136,167],exit:[323,308,348],fuel:114,
   floor:[[0,184],[55,175],[91,191],[124,176],[153,176],[182,189],[218,172],[246,186],[281,151],[328,165],[384,153]],
   roof:[[0,29],[52,36],[83,20],[134,28],[184,47],[223,32],[265,49],[289,29],[307,17],[350,17],[367,28],[384,24]],jets:[]},
  {name:"Sfiatatoi di Cenere",g:30,mass:1.95,launch:[319,60],pod:[77,175],exit:[313,289,337],fuel:126,
   floor:[[0,187],[51,184],[109,184],[133,166],[167,144],[195,162],[229,186],[264,176],[308,179],[355,197],[384,169]],
   roof:[[0,24],[38,49],[71,44],[97,65],[128,43],[170,31],[213,61],[249,67],[277,41],[291,19],[337,19],[362,32],[384,28]],
   jets:[[180,153,16,0],[249,181,14,1.9]]},
  {name:"La Faglia Viola",g:35,mass:2.35,launch:[59,63],pod:[311,176],exit:[69,42,96],fuel:135,
   floor:[[0,157],[42,161],[68,149],[94,161],[135,182],[170,155],[205,121],[232,136],[265,167],[289,185],[333,185],[363,171],[384,171]],
   roof:[[0,27],[24,33],[43,19],[97,19],[117,35],[152,42],[182,64],[212,36],[250,66],[290,54],[321,72],[350,45],[384,35]],
   jets:[[134,181,15,.9],[236,139,17,2.1]]},
];
const cavePalette=["#121e30","#1d253c","#2a314c","#3e3b52","#533e55","#5a4357"];
function cargoCreate(){
  const s={phase:"play",index:0,score:0,lives:3,time:0,delay:0,reset:false,bits:[],fuel:100,
    ship:null,pod:null,tether:false,shield:0,stroke:0,scrape:0};
  const field=()=>thrustFields[s.index];
  function load(){
    const f=field();
    s.ship=shipAt(...f.launch);s.pod={x:f.pod[0],y:f.pod[1],vx:0,vy:0,asleep:true};
    s.fuel=s.fuelMax=f.fuel;s.tether=false;s.reset=false;s.shield=0;s.scrape=0;s.bits=[];
  }
  load();
  const bounds=(f,p,r)=>p.x<r||p.x>W-r||
    p.y+r>surface(f.floor,p.x)||p.y-r<surface(f.roof,p.x);
  const vent=(m,j,t)=>{
    let [x,y,w,phase]=j;const strength=Math.max(0,Math.sin(t*2.15+phase));
    const dx=m.x-x,dy=y-m.y;
    if(Math.abs(dx)>=w||dy<0||dy>70)return 0;
    return strength*Math.max(0,1-Math.abs(dx)/w)*(1-dy/84);
  };
  function step(raw,input={}){
    const dt=clip(raw,0,.033);s.time+=dt;updateBits(s,dt);
    if(s.phase!=="play"||advance(s,dt,load))return;
    const f=field(),p=s.ship,q=s.pod;
    if(input.ap&&!s.tether&&Math.hypot(p.x-q.x,p.y-q.y)<39&&Math.hypot(p.vx-q.vx,p.vy-q.vy)<52){
      s.tether=true;q.asleep=false;s.stroke=.36;input.sfx?.("grab");
    }
    if(input.bp&&s.tether){s.tether=false;s.stroke=.26;}
    s.shield=s.fuel>0?amt(input.l2):0;s.fuel=Math.max(0,s.fuel-s.shield*5*dt);
    s.stroke=Math.max(0,s.stroke-dt);s.scrape=Math.max(0,s.scrape-dt);
    steer(s,dt,input,f.g,130+s.index*9,true);
    if(!q.asleep){
      q.vy+=f.g*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;
      for(const j of f.jets)q.vy-=104*vent(q,j,s.time)*dt;
    }
    for(const j of f.jets){
      const gust=vent(p,j,s.time)*(1-s.shield*.88);
      p.vy-=120*gust*dt;p.vx+=Math.sin(s.time*8+f.g)*29*gust*dt;
    }
    if(s.tether){
      const dx=q.x-p.x,dy=q.y-p.y,len=Math.hypot(dx,dy),nx=dx/Math.max(1,len),ny=dy/Math.max(1,len);
      if(len>22){
        const away=(q.vx-p.vx)*nx+(q.vy-p.vy)*ny;
        const move=(len-22)*.45;
        p.x+=nx*move;p.y+=ny*move;q.x-=nx*move*.69;q.y-=ny*move*.69;
        const pull=clip((len-22)*9+Math.max(0,away)*.70,0,290)*dt;
        p.vx+=nx*pull*f.mass;p.vy+=ny*pull*f.mass;q.vx-=nx*pull;q.vy-=ny*pull;
      }
    }
    if(bounds(f,q,7)&&!q.asleep){
      let impact=0;
      const roof=surface(f.roof,q.x)+7, floor=surface(f.floor,q.x)-7;
      if(q.y>=floor){q.y=floor;impact=Math.abs(q.vy);q.vy=-Math.abs(q.vy)*.28;q.vx*=.79;}
      if(q.y<=roof){q.y=roof;impact=Math.max(impact,Math.abs(q.vy));q.vy=Math.abs(q.vy)*.33;}
      if(q.x<=7||q.x>=W-7){impact=Math.max(impact,Math.abs(q.vx));q.vx*=-.35;q.x=clip(q.x,7,W-7);}
      if(impact>64){lose(s,input);return;}
      if(impact>15&&s.scrape===0){input.sfx?.("hit");s.scrape=.24;}
      if(!s.tether&&Math.hypot(q.vx,q.vy)<5&&q.y===floor){q.asleep=true;q.vy=q.vx=0;}
    }
    const [exit,left,right]=f.exit, outY=surface(f.roof,exit)+60;
    if(s.tether&&q.x>left&&q.x<right&&q.y<=outY&&p.x>left-4&&p.x<right+4&&p.y<outY+3){
      s.score+=Math.round(500+s.fuel*3);p.power=0;
      if(s.index===thrustFields.length-1){s.phase="won";input.sfx?.("win");}
      else {s.delay=1.13;input.sfx?.("point");}
      return;
    }
    if(bounds(f,p,7))lose(s,input);
  }
  function draw(c){
    const f=field(),p=s.ship,q=s.pod;
    sky(c,s.time,s.index,cavePalette);
    const [exit,a,b]=f.exit,roof=surface(f.roof,exit);
    const gate=[a,roof+3,b-a,59];
    rect(c,"#3d5264",...gate);
    for(let n=0;n<11;n++)rect(c,n%2?"#496378":"#516b7a",a,roof+4+n*5,b-a,2);
    for(const x of [a-2,b-2]){
      rect(c,"#1d2131",x,roof+2,4,60);rect(c,"#b98670",x,roof+3,4,3);
      rect(c,"#ffe2ac",x,roof+60,4,2);
    }
    label(c,"#fff0bb",exit-12,roof+14,"BASE");
    terrain(c,f.roof,"#3b3042","#524156","#8d6672",true);
    terrain(c,f.floor,"#473746","#6c4e60","#a38485");
    for(const j of f.jets){
      const [x,y,w,phase]=j, strength=Math.max(0,Math.sin(s.time*2.15+phase));
      rect(c,"#402b3b",x-4,y-2,9,4);
      for(let n=0;n<19;n++){
        const py=y-(s.time*54+n*4)%72, px=x+(noise(n*72)-.5)*w*1.76;
        if(strength>.18&&n/19<strength)rect(c,n%2?"#b98482":"#d6a887",px,py,n%6===0?2:1,1);
      }
    }
    if(!s.reset){
      const dx=q.x-p.x,dy=q.y-p.y;
      if(s.tether)line(c,"#c0beaa",1,[p.x,p.y],[p.x+dx*.5,p.y+dy*.5+Math.max(0,21-Math.hypot(dx,dy))*.45],[q.x,q.y]);
      const k=1+Math.round(.8+Math.sin(s.time*4));
      poly(c,"#302c40",[[q.x-7,q.y-3],[q.x-3,q.y-7],[q.x+5,q.y-6],[q.x+7,q.y+3],[q.x+4,q.y+7],[q.x-6,q.y+6]]);
      rect(c,"#af785a",q.x-5,q.y-4,10,9);rect(c,"#d1a878",q.x-4,q.y-5,8,2);
      rect(c,"#f8e09a",q.x-k,q.y-k,2*k,2*k);
      if(s.shield>.2){
        const ring=Array.from({length:10},(_,i)=>[p.x+Math.cos(i*TAU/10)*12,p.y+Math.sin(i*TAU/10)*12]);
        line(c,"#8cb7b5",1,...ring,ring[0]);
      }
      capsule(c,p,s.time,true);
    }
    drawBits(c,s);
    footer(c,s,s.tether?"CAVO IN TENSIONE":"CAVO LIBERO");
    label(c,"#ead1c1",13,28,f.name.toUpperCase());
  }
  return {state:s,step,draw,status:()=>({phase:s.phase,score:s.score,stage:s.index+1,
    objective:`${field().name} · ${s.tether?"Porta il nucleo dentro la base illuminata.":"Avvicinati al nucleo e aggancialo con ✕."}`,
    summary:s.phase==="won"?"Tutti e tre i nuclei sono in salvo.":s.phase==="lost"?"Hai esaurito le navi di soccorso.":undefined})};
}
export const lunarLander={id:"lunar-lander",title:"Lune di rame",original:"Lunar Lander",year:1979,
  description:"Tre allunaggi, una riserva limitata. Le piazzole più strette valgono di più.",
  controls:"LS ←/→ ruota · R2 spinta · ○ emergenza",create:lunarCreate};
export const thrust={id:"thrust",title:"Peso delle stelle",original:"Thrust",year:1986,
  description:"Estrai nuclei pesanti da tre miniere. Il carico oscilla, ti trascina e non passa attraverso la roccia.",
  controls:"LS ←/→ ruota · R2 spinta · ✕ aggancia · ○ sgancia · L2 scudo",create:cargoCreate};
