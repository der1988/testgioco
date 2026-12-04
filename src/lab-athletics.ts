export const labAthletics={name:"Stadio Atletica",url:"./atletica.html"} as const;

/** A rust-red athletics track rather than the green football pitch. */
export function drawLabAthletics(canvas:HTMLCanvasElement) {
  canvas.width=56; canvas.height=38;
  const g=canvas.getContext("2d");
  if(!g)return;
  const rect=(color:string,x:number,y:number,w:number,h=1)=>{
    g.fillStyle=color;
    g.fillRect(x,y,w,h);
  };
  const oval=(x:number,y:number,w:number,h:number,inset:number,color:string)=>{
    for(let row=0;row<h;row++) {
      const cut=Math.max(0,inset-2*Math.min(row,h-1-row));
      rect(color,x+cut,y+row,w-cut*2);
    }
  };
  oval(1,11,54,24,10,"#202834");
  oval(2,7,52,24,10,"#657a83");
  oval(4,6,48,21,9,"#a5bac1");
  oval(6,7,44,19,8,"#f2dcbc");
  oval(7,8,42,17,7,"#a3544d");
  oval(8,9,40,15,7,"#e89477");
  oval(9,10,38,13,6,"#a3544d");
  oval(10,11,36,11,6,"#e99e80");
  oval(11,12,34,9,5,"#f4c38f");
  oval(13,13,30,7,5,"#546c5c");
  rect("#e7ebd8",23,9,1,4);
  rect("#e7ebd8",23,20,1,4);
  rect("#b5cf9f",23,15,10,3);
  rect("#eac691",31,15,7,3);
  for(let x=14;x<44;x+=4)rect(x%3?"#dce4d9":"#ead6a4",x,28,2);
  rect("#3b4c57",5,3,1,11);rect("#e8e5bd",3,2,6,2);
  rect("#3b4c57",50,3,1,11);rect("#e8e5bd",48,2,6,2);
  rect("#203847",21,29,14,5);rect("#fbe2a0",23,30,10,2);
}
