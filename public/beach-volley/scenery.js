/** Original low-resolution art for the beachfront title screen. */
export function mountBeachScenery(canvas) {
  const c=canvas.getContext("2d",{alpha:false});
  if(!c)return ()=>{};
  const plate=document.createElement("canvas"), g=plate.getContext("2d",{alpha:false});
  const motion=matchMedia("(prefers-reduced-motion: reduce)");
  const rng=(seed)=>()=>((seed=Math.imul(seed,1664525)+1013904223)|0)>>>0;
  let W=480,H=270,horizon=133,beach=194,sunX=365,sunY=101,sunR=36,ballX=370,ballY=231;
  let id=0,previous=0,visible=true,dirty=true,last=0;
  const rect=(layer,x,y,w,h,fill)=>{
    layer.fillStyle=fill;layer.fillRect(Math.floor(x),Math.floor(y),Math.max(1,Math.floor(w)),Math.max(1,Math.floor(h)));
  };
  function poly(layer,points,fill){
    layer.beginPath();
    for(let i=0;i<points.length;i++){
      const [x,y]=points[i];
      if(i)layer.lineTo(Math.round(x),Math.round(y));else layer.moveTo(Math.round(x),Math.round(y));
    }
    layer.closePath();layer.fillStyle=fill;layer.fill();
  }
  function disk(layer,x,y,rx,ry,fill){
    for(let dy=-ry;dy<=ry;dy++){
      const dx=Math.round(rx*Math.sqrt(1-(dy/ry)**2));
      rect(layer,x-dx,y+dy,dx*2+1,1,fill);
    }
  }
  function coast(x){
    return beach-9*(x/W)+6*Math.sin(x/W*Math.PI*1.1-.6);
  }
  function paintPlate(){
    const random=rng(20921);
    const sky=["#25163d","#342051","#462656","#5a2c65","#723771","#884079","#a34b7d","#b95480","#ce627e","#e07278","#f18277","#f99978"];
    for(let y=0;y<horizon;y++){
      const a=y/horizon*(sky.length-1), i=Math.floor(a);
      // A tiny interleaved halftone along the dusk color bands.
      rect(g,0,y,W,1,sky[i]);
      if(y%2===0&&a-i>.82)for(let x=y%4;x<W;x+=4)rect(g,x,y,1,1,sky[i+1]);
    }

    // Long stepped wisps leave the sun and its reflection uncluttered.
    const cloudSets=[
      [.07,.25,.28], [.38,.34,.52], [.68,.19,.91], [.49,.44,.60], [.84,.39,.99],
      [.31,.12,.43], [.57,.29,.70], [.20,.47,.34],
    ];
    cloudSets.forEach(([a,b,d],i)=>{
      const x=a*W,y=b*horizon,w=(d-a)*W,h=i%3+3;
      poly(g,[[x,y],[x+w*.21,y],[x+w*.29,y-h],[x+w*.65,y-h],[x+w*.73,y-h+1],[x+w*.91,y-h+1],[x+w,y+1],[x+w*.69,y+3],[x+w*.21,y+3]],i%2?"#b65c87":"#7f487a");
      rect(g,x+w*.24,y+3,w*.51,1,i%3?"#d57791":"#a86086");
    });
    for(let i=0;i<65;i++){
      const x=random()%W,y=random()%Math.max(1,Math.floor(horizon*.49));
      if(random()%7<2)rect(g,x,y,1,1,i%4?"#735079":"#d38b9f");
    }

    const sun=["#fff0aa","#ffe7a0","#ffce90","#ffb285","#fc8c88","#f77388"];
    for(let j=-sunR;j<=sunR;j++){
      const y=sunY+j;
      if(y>=horizon)break;
      const x=Math.floor(Math.sqrt(sunR*sunR-j*j));
      if(j>sunR*.15&&((j+sunR)%7===0||(j>sunR*.55&&(j+sunR)%7===1)))continue;
      rect(g,sunX-x,y,x*2+1,1,sun[Math.min(5,Math.floor((j+sunR)/(sunR*2+1)*6))]);
    }

    // Far shore: low dunes and silhouettes, leaving an uninterrupted sun path.
    const headland=[[0,horizon-14]];
    for(let x=0;x<W*.5;x+=Math.max(3,Math.floor(W/52))){
      headland.push([x,horizon-2-(Math.sin(x*.067)+2.4)*Math.max(0,12-x/W*32)]);
    }
    headland.push([W*.53,horizon],[0,horizon]);
    poly(g,headland,"#64355f");
    rect(g,0,horizon-1,W,2,"#f49b89");

    const sea=["#614568","#5c537a","#525e83","#426784","#397082","#327789","#37818b","#408d95"];
    for(let y=horizon+1;y<H;y++){
      const v=Math.floor((y-horizon)/(beach-horizon)*sea.length);
      rect(g,0,y,W,1,sea[Math.min(sea.length-1,v)]);
    }

    const sand=["#d99a91","#cf8b88","#c57f80","#b97579","#ac6a72","#a35f6e","#985766","#8e5163","#814a60"];
    for(let x=0;x<W;x++){
      const edge=coast(x);
      rect(g,x,edge-4,1,4,"#587e8d");
      rect(g,x,edge,1,5,"#a29096");
      rect(g,x,edge+3,1,4,"#bb8d94");
      for(let y=Math.ceil(edge+6);y<H;y++){
        const span=H-edge-6, j=Math.min(sand.length-1,Math.floor((y-edge-6)/span*sand.length));
        rect(g,x,y,1,1,sand[j]);
      }
    }
    for(let i=0;i<Math.floor(W*H*.016);i++){
      const x=random()%W,y=random()%H,edge=coast(x);
      if(y<edge+6)continue;
      const w=1+(random()%4===0?Math.floor(1+(y-edge)/13):0);
      rect(g,x,y,w,1,["#965870","#d69a88","#aa6b78","#c38580","#d2998a","#8e5362"][random()%6]);
      if(i%43===0)rect(g,x+1,y-1,w,1,"#e4ad90");
    }

    // Grasses and the odd sun-bleached shell at the edge of frame.
    for(let j=0;j<6;j++){
      const x=j<3?8+j*19:W-15-(j-3)*13,y=H-2-(j%3)*3;
      const points=[[x-5,y],[x-11,y-13],[x-3,y-6],[x-6,y-19],[x,y-8],[x+5,y-14],[x+3,y-7],[x+10,y-7],[x+5,y]];
      poly(g,points,j%2?"#533650":"#613c54");
    }
    for(const [a,b] of [[.58,.91],[.95,.87],[.69,.75],[.56,.81]]){
      const x=W*a,y=H*b;
      rect(g,x,y,5,2,"#a36278");rect(g,x+1,y-1,4,1,"#d4aaa2");rect(g,x+2,y-2,2,1,"#f3c3a6");
    }
  }
  function waves(t){
    // Broken horizontal streaks; rows grow and drift very gently near shore.
    for(let i=0;i<108;i++){
      const k=(i*89)%113, depth=(k/113)**1.68;
      const x=(((i*97)%431)/431*W+Math.sin(t*.47+i*.37)*(1+7*depth)+W)%W;
      const y=horizon+3+depth*(beach-horizon+7)+Math.sin(t*.72+i*.39)*depth*1.2;
      if(y>=coast(x)-3)continue;
      const color=["#866789","#75698a","#6d7f95","#638896","#84979e"][i%5];
      rect(c,x,y,3+depth*(5+i%13),1,color);
    }
    for(let i=0;i<51;i++){
      const y=horizon+2+i*.93;if(y>=coast(sunX)-5)break;
      const depth=i/51;
      const span=5+Math.pow(depth,.82)*sunR*1.65;
      const dx=Math.sin(i*1.67+t*1.05)*span*.63;
      const w=(2+((i*73)%17)/17*span*.86)*(Math.sin(i*.68+t*.93)*.18+.82);
      rect(c,sunX+dx-w*.5,y,w,1,["#f2a28f","#df8f94","#edac91","#b4849a","#d49f9e"][i%5]);
    }
    for(let j=0;j<3;j++){
      const phase=t*.17+j/3, a=phase%1, off=3+a*12;
      for(let x=0;x<W;x+=2){
        if(((x*13+j*43)|0)%37<7||Math.sin(x*.089+phase*6.28)<-.83)continue;
        const y=coast(x)-off+1.6*Math.sin(x*.047+t*.77);
        rect(c,x,y,2,1,a>.61?"#c8bbc2":"#a3abb7");
        if(a>.73&&x%8===0)rect(c,x+1,y+1,2,1,"#d8c3c4");
      }
    }
  }
  function volleyball(x,y){
    disk(c,x+2,y+2,18,4,"#6e4662");disk(c,x+2,y+1,13,3,"#80516a");
    const cy=y-10,r=12;
    disk(c,x,cy,r,r,"#503956");
    disk(c,x,cy-1,r-1,r-1,"#f5cb91");
    poly(c,[[x-11,cy-5],[x-7,cy-10],[x-3,cy-11],[x,cy-8],[x-3,cy-3],[x-5,cy+4],[x-4,cy+10],[x-8,cy+7],[x-11,cy+2]],"#f4ebcc");
    poly(c,[[x-3,cy-11],[x+2,cy-11],[x+6,cy-9],[x+10,cy-5],[x+10,cy-2],[x+4,cy-2],[x,cy-5],[x,cy-8]],"#92b5c5");
    poly(c,[[x-5,cy+4],[x,cy+1],[x+6,cy+1],[x+11,cy-1],[x+10,cy+5],[x+6,cy+8],[x+2,cy+10],[x-4,cy+10]],"#d79091");
    poly(c,[[x-4,cy+5],[x,cy+4],[x+4,cy+4],[x+9,cy+2],[x+8,cy+6],[x+4,cy+9],[x-3,cy+10]],"#9f648a");
    rect(c,x-7,cy-8,3,2,"#fff8dd");rect(c,x-9,cy-5,3,1,"#fff3d4");
    rect(c,x-2,cy-2,1,4,"#c28b82");rect(c,x+1,cy+1,5,1,"#c78c80");
    rect(c,x-13,y+1,8,1,"#c78d8c");rect(c,x+8,y+3,11,1,"#a87480");
  }
  function gull(t){
    const cycle=t%9.8;
    const outward=cycle<1.6, homeward=cycle>6.9&&cycle<8.5;
    const local=outward?cycle/1.6:homeward?(cycle-6.9)/1.6:0;
    const step=Math.floor(local*3), swing=local*3-step;
    const stride=(step+swing*swing*(3-2*swing))/3;
    const steps=outward?stride:homeward?1-stride:cycle>=8.5?0:1;
    const x=ballX+31+steps*17,y=ballY-7+steps*1.6;
    const hop=(outward||homeward)?Math.sin(swing*Math.PI)*5:0;
    const face=cycle>2.65&&cycle<4.2||cycle>6.9?-1:1;
    const bob=Math.round(Math.sin(cycle*2.7)*.75);
    const points=(a)=>a.map(([u,v])=>[x+u*face,y-hop+v]);
    const d=(a,color)=>poly(c,points(a),color);
    const foot=(u,v)=>[x+u*face,y-hop+v];
    disk(c,x+1,y+2,12-Math.floor(hop/2),2,"#81556c");
    for(const [u,v] of [[-2,0],[3,1]]){
      const [a,b]=foot(u,v);
      rect(c,a,b-5,1,5,"#9f657e");rect(c,a-(face<0?2:0),b,3,1,"#d89993");
    }
    d([[-14,-9],[-8,-9],[-5,-12],[4,-15],[9,-14],[11,-13],[11,-8],[8,-5],[2,-4],[-6,-6]],"#57445e");
    d([[-12,-9],[-6,-9],[-3,-12],[4,-13],[9,-13],[10,-12],[10,-8],[7,-6],[2,-5],[-5,-6]],"#e8cfba");
    d([[-12,-9],[-6,-11],[1,-13],[4,-12],[3,-10],[-3,-7],[-7,-7]],"#7d7996");
    d([[-13,-9],[-10,-9],[-6,-8],[-7,-7],[-10,-7]],"#5b536f");
    d([[-6,-10],[-2,-11],[2,-11],[-1,-10],[-4,-9]],"#a6a4b5");
    d([[6,-13],[6,-17+bob],[8,-20+bob],[12,-21+bob],[15,-19+bob],[16,-16+bob],[14,-14+bob],[11,-12],[9,-9]],"#655068");
    d([[7,-13],[7,-17+bob],[9,-20+bob],[12,-20+bob],[15,-18+bob],[15,-16+bob],[13,-14+bob],[10,-12],[9,-10]],"#fff2d6");
    d([[14,-17+bob],[18,-17+bob],[21,-16+bob],[17,-15+bob],[14,-15+bob]],"#ebac78");
    const [ex,ey]=foot(13,-18+bob);
    rect(c,ex,ey,1,1,"#48374b");
    rect(c,ex-face,ey-1,1,1,"#fff9de");
  }
  function draw(t){
    c.drawImage(plate,0,0);
    waves(t);
    volleyball(ballX,ballY);
    gull(t);
  }
  function frame(now){
    id=0;
    if(!visible||document.hidden)return;
    const reduced=motion.matches;
    if(dirty||now-previous>=32){
      if(!dirty&&!reduced)last+=Math.min(.08,(now-previous)/1000);
      previous=now;dirty=false;
      draw(reduced?2.2:last);
    }
    if(!reduced||dirty)id=requestAnimationFrame(frame);
  }
  function schedule(){if(!id&&visible&&!document.hidden)id=requestAnimationFrame(frame);}
  function resize(){
    const {width,height}=canvas.getBoundingClientRect();
    if(width<2||height<2)return;
    H=height/width>1?330:270;
    W=Math.max(148,Math.min(700,Math.round(H*width/height)));
    const portrait=width/height<1.02;
    canvas.width=plate.width=W;canvas.height=plate.height=H;
    c.imageSmoothingEnabled=false;g.imageSmoothingEnabled=false;
    horizon=Math.round(H*.467);beach=Math.round(H*.72);
    sunX=Math.round(W*(portrait?.72:.76));sunY=horizon-22;sunR=Math.round(Math.min(W*.135,H*.157));
    ballX=Math.round(portrait?W*.70:W*.76);ballY=Math.round(H*(portrait?.85:.86));
    if(portrait||ballX+61>W)ballX=Math.min(ballX,W-62);
    paintPlate();dirty=true;schedule();
  }
  const observation=new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;if(visible){previous=0;dirty=true;schedule();}
    else if(id){cancelAnimationFrame(id);id=0;}
  });
  const dimensions=new ResizeObserver(resize);
  observation.observe(canvas);dimensions.observe(canvas);
  const wake=()=>{previous=0;dirty=true;schedule();};
  motion.addEventListener("change",wake);
  document.addEventListener("visibilitychange",wake);
  resize();
  return ()=>{
    observation.disconnect();dimensions.disconnect();
    motion.removeEventListener("change",wake);
    document.removeEventListener("visibilitychange",wake);
    if(id)cancelAnimationFrame(id);
  };
}
