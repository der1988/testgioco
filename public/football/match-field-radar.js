export function createFieldRadar(canvas) {
  const g=canvas.getContext("2d");
  let next=0;
  function paint(engine,selected,now) {
    if(now<next||!g)return;
    next=now+50;
    const left=8, top=8, width=104, height=128, mid=top+height/2;
    const xy=i=>{
      const packed=engine._football_lab_match_radar(i);
      if(packed<0)return null;
      return [left+(packed&1023)/1023*width,top+(packed>>10)/1023*height];
    };
    g.clearRect(0,0,120,144);
    g.fillStyle="#182a29e8";g.fillRect(0,0,120,144);
    g.fillStyle="#395848d4";g.fillRect(left,top,width,height);
    g.strokeStyle="#9fbd9e";g.lineWidth=1;
    g.strokeRect(left,top,width,height);
    g.strokeRect(left+32,top,40,16);
    g.strokeRect(left+32,top+height-16,40,16);
    g.beginPath();g.moveTo(left,mid);g.lineTo(left+width,mid);g.stroke();
    g.beginPath();g.arc(60,mid,10,0,Math.PI*2);g.stroke();
    const cam=xy(23);
    if(cam){
      g.save();g.beginPath();g.rect(left,top,width,height);g.clip();
      const w=width*640/856,h=height*360/1078;
      g.fillStyle="#e9f2d520";g.fillRect(cam[0]-w/2,cam[1]-h/2,w,h);
      g.strokeStyle="#e3ebbf40";g.setLineDash([2,4]);g.strokeRect(cam[0]-w/2,cam[1]-h/2,w,h);g.restore();
    }
    for(let i=0;i<22;i++){
      const point=xy(i);
      if(!point)continue;
      const [x,y]=point;
      g.beginPath();g.arc(x,y,i===selected?4.8:3.1,0,Math.PI*2);
      g.fillStyle=i<11?"#f3767d":"#82adff";g.fill();
      g.lineWidth=i===selected?1.8:1;g.strokeStyle=i===selected?"#ffe09e":"#19232c";g.stroke();
    }
    const ball=xy(22);
    if(ball){
      g.beginPath();g.arc(...ball,2.4,0,Math.PI*2);
      g.fillStyle="#fff6d8";g.fill();g.strokeStyle="#262935";g.lineWidth=1.2;g.stroke();
    }
  }
  return {paint};
}
