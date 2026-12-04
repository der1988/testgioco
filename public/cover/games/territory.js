const W=384,H=216, C=42,R=22, TILE=7, X=45,Y=30, N=C*R;
const cap=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const cell=(x,y)=>y*C+x;
const text=(c,t,x,y,color="#ede5be",size=8,align="left")=>{
  c.fillStyle=color;c.font="bold "+size+"px monospace";c.textAlign=align;c.textBaseline="top";
  c.fillText(t,Math.round(x),Math.round(y));
};
const box=(c,col,x,y,w,h)=>{
  c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));
};
function stroke(c,col,w,points){
  c.strokeStyle=col;c.lineWidth=w;c.lineCap="square";c.lineJoin="bevel";
  c.beginPath();c.moveTo(...points[0]);for(const p of points.slice(1))c.lineTo(...p);c.stroke();
}
function poly(c,col,points){
  c.fillStyle=col;c.beginPath();c.moveTo(...points[0]);for(const p of points.slice(1))c.lineTo(...p);c.closePath();c.fill();
}
const qLevels=[
  {name:"Vasca di rame",goal:.69,ticks:76,cores:[[13,9,3.8,2.4]],guards:1},
  {name:"Doppia coltura",goal:.70,ticks:84,cores:[[12,8,4.35,2.7],[29,14,-3.3,3.05]],guards:1},
  {name:"Camera al plasma",goal:.76,ticks:96,cores:[[10,13,4.8,-2.8],[29,8,-4.05,3.3]],guards:2},
];
const perimeter=[];
for(let x=0;x<C;x++)perimeter.push([x,0]);
for(let y=1;y<R;y++)perimeter.push([C-1,y]);
for(let x=C-2;x>=0;x--)perimeter.push([x,R-1]);
for(let y=R-2;y>0;y--)perimeter.push([0,y]);
function createQix(){
  const s={phase:"play",stage:1,score:0,lives:3,t:0,boards:[],claimed:0};
  let timer=0, grace=0, switchAt=0, dir={x:0,y:0};
  function boot(){
    const spec=qLevels[s.stage-1], field=new Uint8Array(N);
    for(const [x,y] of perimeter)field[cell(x,y)]=1;
    // The later chambers contain safe starter ribs, open at both ends.
    if(s.stage===2)for(let y=1;y<6;y++)field[cell(9,y)]=1;
    if(s.stage===3){
      for(let y=1;y<6;y++)field[cell(17,y)]=1;
      for(let y=R-6;y<R-1;y++)field[cell(23,y)]=1;
    }
    Object.assign(s,{field,x:Math.floor(C/2),y:R-1,trail:[],origin:null,claimed:0,clock:spec.ticks,
      cores:spec.cores.map(([x,y,vx,vy],i)=>({x,y,vx,vy,i})),
      guards:Array.from({length:spec.guards},(_,i)=>({u:i*42+8,v:(i%2?-1:1)*(3.1+s.stage*.38)})),
    });
    timer=0;grace=.85;dir={x:0,y:0};switchAt=0;
  }
  boot();
  function collide(input, why){
    for(const [x,y] of s.trail)s.field[cell(x,y)]=0;
    [s.x,s.y]=s.origin??[Math.floor(C/2),R-1];
    s.trail=[];s.origin=null;s.why=why;s.lives--;s.score=Math.max(0,s.score-25);
    input.sfx?.(s.lives<=0?"lose":"hit");
    grace=1.35;timer=0;
    if(s.lives<=0)s.phase="lost";
    if(s.clock<=0)s.clock=16;
  }
  function seal(input){
    for(const [x,y] of s.trail)s.field[cell(x,y)]=1;
    const visited=new Uint8Array(N), queue=[];
    const visit=(x,y)=>{
      if(x<0||x>=C||y<0||y>=R)return;
      const i=cell(x,y);if(visited[i]||s.field[i]!==0)return;
      visited[i]=1;queue.push(i);
    };
    for(const e of s.cores){
      const x=Math.round(e.x), y=Math.round(e.y);
      if(s.field[cell(x,y)]===0)visit(x,y);
      else {
        const offsets=[[1,0],[-1,0],[0,1],[0,-1]], escape=offsets.find(([dx,dy])=>s.field[cell(x+dx,y+dy)]===0);
        if(escape){e.x=x+escape[0];e.y=y+escape[1];visit(e.x,e.y);}
      }
    }
    for(let i=0;i<queue.length;i++){
      const n=queue[i],x=n%C,y=(n-x)/C;
      visit(x-1,y);visit(x+1,y);visit(x,y-1);visit(x,y+1);
    }
    let gained=0,total=0;
    for(let y=1;y<R-1;y++)for(let x=1;x<C-1;x++){
      const i=cell(x,y);
      if(s.field[i]===0&&!visited[i]){s.field[i]=2;gained++;}
      if(s.field[i]!==0)total++;
    }
    s.score+=gained*2+s.trail.length*3;
    s.claimed=total/((C-2)*(R-2));
    s.trail=[];s.origin=null;input.sfx?.("point");
    if(s.claimed>=qLevels[s.stage-1].goal){
      s.boards.push(s.claimed);s.score+=Math.ceil(s.clock)*2+120;
      if(s.stage===qLevels.length){s.phase="won";input.sfx?.("win");}
      else {switchAt=s.t+1.35;input.sfx?.("grab");}
    }
  }
  function move(dx,dy,draw,input){
    const x=s.x+dx,y=s.y+dy;
    if(x<0||x>=C||y<0||y>=R)return;
    const n=cell(x,y),tile=s.field[n];
    if(tile===3){collide(input,"Hai incrociato il tuo filo.");return;}
    if(tile===0){
      if(!s.trail.length&&!draw)return;
      if(!s.trail.length){s.origin=[s.x,s.y];input.sfx?.("grab");}
      s.trail.push([x,y]);s.field[n]=3;
    }
    s.x=x;s.y=y;
    if(tile===1||tile===2){if(s.trail.length)seal(input);}
  }
  function coreMotion(e,dt,input){
    const x=e.x+e.vx*dt, y=e.y+e.vy*dt;
    const oldX=Math.round(e.x),oldY=Math.round(e.y),nx=Math.round(x),ny=Math.round(y);
    let horiz=s.field[cell(nx,oldY)],vert=s.field[cell(oldX,ny)],both=s.field[cell(nx,ny)];
    if(horiz===3||vert===3||both===3){collide(input,"Il plasma ha toccato il filo.");e.vx*=-1;e.vy*=-1;return;}
    if(horiz!==0)e.vx*=-1;else e.x=x;
    if(vert!==0||both!==0&&horiz===0)e.vy*=-1;else e.y=y;
  }
  function step(dt,i={}){
    if(s.phase!=="play")return;
    dt=cap(dt,0,.048);s.t+=dt;
    if(switchAt){if(s.t>=switchAt){s.stage++; boot();}return;}
    s.clock-=dt;grace=Math.max(0,grace-dt);
    if(s.clock<=0){collide(i,"Tempo esaurito.");return;}
    for(const e of s.cores){coreMotion(e,dt,i);if(s.phase!=="play")return;}
    for(const e of s.guards){
      e.u=(e.u+e.v*dt+perimeter.length)%perimeter.length;
      const [x,y]=perimeter[Math.floor(e.u)];
      if(grace===0&&Math.hypot(s.x-x,s.y-y)<.9){collide(i,"Un guardiano ti ha raggiunto.");return;}
    }
    const a=Number(i.x)||0,b=Number(i.y)||0;
    if(Math.max(Math.abs(a),Math.abs(b))>.30){
      const next=Math.abs(a)>Math.abs(b)?{x:Math.sign(a),y:0}:{x:0,y:Math.sign(b)};
      if(next.x!==dir.x||next.y!==dir.y){dir=next;timer=0;}
      timer-=dt;
      if(timer<=0){timer=s.trail.length?.084:.071;move(dir.x,dir.y,i.a||i.r2>.34,i);}
    }else{timer=0;dir={x:0,y:0};}
  }
  function draw(c){
    box(c,"#101a2b",0,0,W,H);box(c,"#1b2c3b",39,23,306,169);
    box(c,"#bc815b",39,23,306,2);box(c,"#5e4d56",39,190,306,2);
    box(c,"#151f31",X,Y,C*TILE,R*TILE);
    for(let y=0;y<R;y++)for(let x=0;x<C;x++){
      const v=s.field[cell(x,y)],px=X+x*TILE,py=Y+y*TILE;
      if(v===0){
        if((x+y)%2===0)box(c,"#19263a",px,py,TILE,TILE);
        if(y%4===0&&x%4===0)box(c,"#304050",px+3,py+3,1,1);
      }else if(v===1){
        box(c,"#477b84",px,py,TILE,TILE);box(c,"#88b2a1",px,py,TILE,1);
      }else if(v===2){
        box(c,["#3e5a71","#444e71","#315e68"][s.stage-1],px,py,TILE,TILE);
        box(c,"#6b8f91",px+1,py+1,1,1);
      }else {
        box(c,"#e4a462",px,py,TILE,TILE);box(c,"#ffeb98",px+2,py+2,3,3);
      }
    }
    for(const e of s.cores){
      const ex=X+(e.x+.5)*TILE, ey=Y+(e.y+.5)*TILE;
      for(let n=4;n>=0;n--){
        const p=s.t*5-n*.42+e.i*1.6;
        stroke(c,e.i?(n?"#76569c":"#f1acd1"):(n?"#b76d57":"#ffe39c"),n?1:2,[
          [ex+Math.cos(p)*8,ey+Math.sin(p)*7],[ex+Math.cos(p+1.8)*10,ey+Math.sin(p+1.8)*8],
          [ex+Math.cos(p+3.4)*7,ey+Math.sin(p+3.4)*7],
        ]);
      }
      box(c,"#fff4cb",ex-1,ey-1,3,3);
    }
    for(const e of s.guards){
      const [x,y]=perimeter[Math.floor(e.u)], px=X+x*TILE+3,py=Y+y*TILE+3;
      poly(c,"#e57868",[[px,py-5],[px+5,py],[px,py+5],[px-5,py]]);
      box(c,"#ffe5ac",px-1,py-1,3,3);
    }
    if(!grace||Math.floor(s.t*12)%2===0){
      const x=X+s.x*TILE+3,y=Y+s.y*TILE+3;
      box(c,"#192a35",x-4,y-4,9,9);box(c,"#f4e3a9",x-3,y-3,7,7);
      box(c,"#528a7c",x-1,y-1,3,3);
    }
    text(c,qLevels[s.stage-1].name.toUpperCase(),43,8,"#f3d09b",9);
    text(c,s.lives+" STABILITÀ",342,8,"#b5d8c9",8,"right");
    text(c,`AREA ${Math.floor(s.claimed*100)}% / ${Math.round(qLevels[s.stage-1].goal*100)}%`,44,199);
    text(c,`${Math.ceil(s.clock)}s   BANCO ${s.stage}/3`,342,199,"#9fb5c0",8,"right");
    if(switchAt||s.phase!=="play"){
      box(c,"#172332",103,83,178,38);box(c,"#cb9766",103,83,178,2);
      text(c,switchAt?"CAMERA STABILE":s.phase==="won"?"PLASMA CONTENUTO":"CAMERA PERDUTA",192,98,"#ffdf9a",11,"center");
    }
  }
  return {state:s,step,draw,status:()=>({phase:s.phase,score:s.score,stage:s.stage,
    objective:`Sigilla il ${Math.round(qLevels[s.stage-1].goal*100)}% del banco.`,
    summary:s.phase==="won"?"Le tre camere sono stabili.":s.phase==="lost"?s.why:undefined})};
}
const orders=[
 {title:"Turno di prova",tickets:[[.3,1],[1.8,2],[3.3,0],[4.4,3],[6.3,1],[7.8,0],[9,2],[9.9,3],[11.3,1]],speed:12},
 {title:"Pausa laboratorio",tickets:[[.2,0],[.9,2],[1.7,1],[2.5,3],[4,2,2],[4.8,1],[5.3,3],[6.3,0,2],[7.2,2],[8,1],[9,3,2],[10.5,1],[11.5,0]],speed:15},
 {title:"Notte bianca",tickets:[[.2,2],[.55,1],[1.06,3],[1.38,0],[2.7,1,2],[3.5,2],[4.6,0,2],[5.45,3,2],[6.3,2,2],[7.1,1],[7.8,3],[8.6,0,2],[9.2,1,2],[10,2],[10.7,3,2],[11.3,0]],speed:18},
];
const laneY=(i)=>44+i*39;
function createTapper(){
 const s={phase:"play",stage:1,score:0,lives:3,t:0,turnTime:0,lane:1,tickets:0,served:0,customers:[],cups:[],message:"",clock:0};
 let index=0, moveLatch=0, moveAt=0, shotAt=0, readyAt=0, messageUntil=0, invuln=0;
 function load(){
   Object.assign(s,{turnTime:0,tickets:orders[s.stage-1].tickets.length,served:0,customers:[],cups:[],lane:1,message:""});
   index=0;moveLatch=0;moveAt=0;shotAt=0;readyAt=0;messageUntil=0;invuln=0;
 }
 load();
 function hit(msg,i){
   s.message=msg;messageUntil=s.t+1.6;
   if(s.t<invuln)return;
   invuln=s.t+.74;s.lives--;s.score=Math.max(0,s.score-25);
   if(s.lives===0)s.phase="lost";
   i.sfx?.(s.phase==="lost"?"lose":"hit");
 }
 function step(dt,i={}){
   if(s.phase!=="play")return;
   dt=cap(dt,0,.048);s.t+=dt;
   if(s.t>=messageUntil)s.message="";
   if(readyAt){
     if(s.t>=readyAt){s.stage++;load();}
     return;
   }
   s.turnTime+=dt;
   const shift=i.y<-.32?-1:i.y>.32?1:0;
   if(shift&&(shift!==moveLatch||s.t>=moveAt)){
     s.lane=cap(s.lane+shift,0,3);moveAt=s.t+(shift===moveLatch?.14:.24);
   }
   moveLatch=shift;
   const spec=orders[s.stage-1];
   while(index<spec.tickets.length&&spec.tickets[index][0]<=s.turnTime){
     const [,lane,need=1]=spec.tickets[index];
     s.customers.push({id:index,x:39,lane,need,stun:0});index++;
   }
   if((i.ap||i.a||i.r2>.43)&&s.t>=shotAt){
     s.cups.push({lane:s.lane,x:303,phase:"serve",vx:-164,delay:0});
     i.sfx?.("grab");shotAt=s.t+.33;
   }
   const removeCustomers=new Set(), removeCups=new Set();
   for(const p of s.customers){
     p.stun=Math.max(0,p.stun-dt);
     if(!p.stun)p.x+=(spec.speed+p.id%3*1.4)*dt;
     if(p.x>311){removeCustomers.add(p);hit("Un cliente ha raggiunto il banco.",i);}
   }
   for(const cup of s.cups){
     const current=cup.x;
     if(cup.delay>0){cup.delay=Math.max(0,cup.delay-dt);continue;}
     cup.x+=cup.vx*dt;
     if(cup.phase==="serve"){
       const match=s.customers.filter(p=>!removeCustomers.has(p)&&p.lane===cup.lane&&p.x>=cup.x-2&&p.x<=current+4)
         .sort((a,b)=>b.x-a.x)[0];
       if(match){
         cup.phase="return";cup.vx=103+s.stage*7;cup.x=match.x+5;cup.delay=.51+.09*(match.id%4);
         match.need--;match.stun=.38;s.score+=35;
         if(!match.need){removeCustomers.add(match);s.served++;s.score+=55;}
         else match.x=Math.max(30,match.x-29);
         i.sfx?.("point");
       }else if(cup.x<30){removeCups.add(cup);hit("Un bicchiere pieno è caduto.",i);}
     }else {
       if(cup.x>=304&&s.lane===cup.lane){removeCups.add(cup);s.score+=25;i.sfx?.("point");}
       else if(cup.x>328){removeCups.add(cup);hit("Hai mancato un bicchiere vuoto.",i);}
     }
   }
   s.customers=s.customers.filter(p=>!removeCustomers.has(p));s.cups=s.cups.filter(p=>!removeCups.has(p));
   if(s.phase==="play"&&index===spec.tickets.length&&!s.customers.length&&!s.cups.length){
     if(s.stage===orders.length){s.phase="won";i.sfx?.("win");}
     else{readyAt=s.t+1.4;s.score+=130;i.sfx?.("point");}
   }
 }
 function draw(c){
   box(c,"#172131",0,0,W,H);box(c,"#253341",14,24,356,158);
   for(let x=14;x<369;x+=17)box(c,"#303a45",x,25,1,152);
   text(c,"DEPOSITO 04   /   BIBITE DEL LAB",20,8,"#edc290",9);
   text(c,"♥ "+s.lives,359,9,"#f1997c",9,"right");
   for(let lane=0;lane<4;lane++){
     const y=laneY(lane);
     box(c,"#101a23",20,y-12,314,15);
     box(c,"#435357",21,y-12,312,2);
     box(c,"#b47a54",28,y-1,299,8);box(c,"#dea06e",28,y-1,299,2);
     box(c,"#593f43",28,y+7,299,6);box(c,"#80513f",30,y+7,294,2);
     for(let x=36;x<323;x+=23){box(c,"#a16a4d",x,y+3,12,1);box(c,"#997365",x+5,y+11,5,1);}
     box(c,"#354550",333,y-11,23,24);box(c,"#a58a69",336,y-9,15,3);
     box(c,lane===s.lane?"#ffcd85":"#60858a",347,y-3,5,5);
     text(c,String(lane+1),22,y+15,"#a6bbaa",8);
   }
   for(const p of s.customers){
     const x=p.x,y=laneY(p.lane),bob=p.stun?0:Math.sin(s.t*12+p.id)*.7;
     const coats=["#5b9294","#805b81","#b88651","#597084","#8f6755"], coat=coats[p.id%coats.length];
     box(c,"#282839",x-5,y-12+bob,11,11);box(c,coat,x-4,y-10+bob,9,8);
     box(c,"#3d3743",x-4,y-20+bob,9,8);box(c,"#d7a47e",x-2,y-18+bob,7,5);
     box(c,"#edc396",x+1,y-17+bob,4,2);box(c,"#263944",x+3,y-17+bob,1,1);
     if(p.need>1){box(c,"#f5d894",x-3,y-24,2,2);box(c,"#f5d894",x+1,y-24,2,2);}
   }
   for(const cup of s.cups){
     const y=laneY(cup.lane)-4;
     box(c,"#34404d",cup.x-4,y-4,9,8);box(c,"#b6d2c7",cup.x-3,y-4,7,6);
     box(c,cup.phase==="serve"?"#da9a55":"#527b7e",cup.x-2,y-3,5,4);
     if(cup.phase==="serve")box(c,"#ffe7b0",cup.x-2,y-4,5,1);
     else box(c,"#d4dfcb",cup.x-2,y+2,5,1);
   }
   const y=laneY(s.lane), lean=s.t+0.12<shotAt?-6:0;
   box(c,"#1d2933",317,y-18,15,22);box(c,"#5b9c9b",319,y-11,12,14);
   box(c,"#d7d5b8",320,y-8,8,7);box(c,"#c89776",316+lean,y-5,10,3);
   box(c,"#665060",319,y-22,11,5);box(c,"#dfa979",320,y-18,9,6);
   box(c,"#353849",321,y-16,1,1);
   box(c,"#e9ad77",333,y-14,2,28);
   text(c,specText(s.stage),20,188,"#b3c9b9",8);
   text(c,`SERVIZI ${s.served}/${s.tickets}    TURNO ${s.stage}/3`,363,188,"#efcc9a",8,"right");
   text(c,s.message,20,201,"#ed9a76",8);
   if(readyAt||s.phase!=="play"){
     box(c,"#152330",89,84,206,36);box(c,"#bb8b63",89,84,206,2);
     text(c,readyAt?"TURNO COMPLETATO":s.phase==="won"?"ULTIMO GIRO SERVITO":"BANCO CHIUSO",192,98,"#ffdf9a",11,"center");
   }
 }
 return {state:s,step,draw,status:()=>({phase:s.phase,score:s.score,stage:s.stage,
   objective:"Servi tutte le corsie e riprendi i vuoti.",
   summary:s.phase==="won"?"Tre turni serviti.":s.phase==="lost"?s.message:undefined})};
}
const specText=(n)=>orders[n-1].title.toUpperCase();
export const qix={id:"qix",title:"Plasma in fuga",original:"Qix",year:1981,
 description:"Isola il plasma cucendo il pavimento di tre camere. I guardiani corrono sui bordi; le scariche possono spezzare un filo aperto.",
 controls:"LS / WASD muovi · ✕ / H o R2 / E inizia il filo · Richiudilo su una zona sicura",
 create:createQix};
export const tapper={id:"tapper",title:"Soda di mezzanotte",original:"Tapper",year:1983,
 description:"Quattro banconi e tre turni nel laboratorio. Fai scivolare le bibite ai clienti, poi torna in corsia per riprendere i vuoti.",
 controls:"LS ↑↓ / W S cambia corsia · ✕ / H o R2 / E servi · Stai in corsia per riprendere i vuoti",
 create:createTapper};
