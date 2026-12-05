export function createFieldRadar(canvas) {
  const g=canvas.getContext("2d");
  let next=0;
  function paint(engine,selected,now,local=null) {
    if(now<next||!g)return;
    next=now+50;
    const W=canvas.width, H=canvas.height;
    const left=8, top=8, width=W-2*left, height=H-2*top;
    const midX=W/2, midY=H/2;
    const xy=i=>{
      const packed=engine._football_lab_match_radar(i);
      if(packed<0)return null;
      // Rotate the whole pitch clockwise: up on the field is right on the radar.
      return [left+(1-(packed>>10)/1023)*width,top+(packed&1023)/1023*height];
    };
    g.clearRect(0,0,W,H);
    g.fillStyle="#182a2999";g.fillRect(0,0,W,H);
    g.fillStyle=local?["","#685d6589","#397a6c89","#57724889","#80694f89"][local.ground]:"#39584889";
    g.fillRect(left,top,width,height);
    g.strokeStyle="#b6d2b6b0";g.lineWidth=1.2;
    g.strokeRect(left,top,width,height);
    for(const goalX of [left,left+width]){
      const inward=goalX===left?1:-1;
      g.strokeRect(inward>0?goalX:goalX-27,midY-24,27,48);
      g.strokeRect(inward>0?goalX:goalX-11,midY-11,11,22);
      g.strokeRect(inward>0?goalX-5:goalX,midY-7,5,14);
    }
    g.beginPath();g.moveTo(midX,top);g.lineTo(midX,top+height);g.stroke();
    g.beginPath();g.ellipse(midX,midY,14,9,0,0,Math.PI*2);g.stroke();
    const cam=xy(23);
    if(cam){
      g.save();g.beginPath();g.rect(left,top,width,height);g.clip();
      const w=width*360/(local?740*.88:1078),h=height*640/(local?520*.88:856);
      g.fillStyle="#e9f2d520";g.fillRect(cam[0]-w/2,cam[1]-h/2,w,h);
      g.strokeStyle="#e3ebbf80";g.setLineDash([3,4]);g.strokeRect(cam[0]-w/2,cam[1]-h/2,w,h);g.restore();
    }
    // Draw the selected player last so its gold ring remains visible in clusters.
    const drawPlayer=i=>{
      const point=xy(i);
      if(!point)return;
      const [x,y]=point;
      g.beginPath();g.arc(x,y,i===selected?5.7:3.6,0,Math.PI*2);
      g.fillStyle=local?.colors[i<11?0:1]??(i<11?"#f3767d":"#82adff");g.fill();
      g.lineWidth=i===selected?2:1.2;g.strokeStyle=i===selected?"#ffe09e":"#19232c";g.stroke();
    };
    for(let i=0;i<22;i++)if(i!==selected)drawPlayer(i);
    if(selected>=0&&selected<22)drawPlayer(selected);
    const ball=xy(22);
    if(ball){
      g.beginPath();g.arc(...ball,2.8,0,Math.PI*2);
      g.fillStyle="#fff6d8";g.fill();g.strokeStyle="#262935";g.lineWidth=1.2;g.stroke();
    }
  }
  return {paint};
}
