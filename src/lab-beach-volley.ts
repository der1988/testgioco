export const labBeachVolley={name:"Beach Volley",url:"./beach-volley.html"} as const;

/** The cart label is its own tiny sunset, not a crop of the Athletics preview. */
export function drawLabBeachVolley(canvas:HTMLCanvasElement) {
  canvas.width=72; canvas.height=42;
  const g=canvas.getContext("2d");
  if(!g)return;
  const rect=(c:string,x:number,y:number,w:number,h=1)=>{
    if(w<=0)return;
    g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),Math.round(w),h);
  };
  const oval=(c:string,x:number,y:number,rx:number,ry:number)=>{
    for(let i=-ry;i<=ry;i++){
      const n=Math.floor(rx*Math.sqrt(1-(i/ry)**2));
      rect(c,x-n,y+i,n*2+1);
    }
  };
  rect("#282143",0,0,72,42);
  for(const [y,h,c] of [[4,4,"#3d2856"],[8,4,"#67336b"],[12,3,"#a84e80"],[15,5,"#e87983"],[20,10,"#306f83"],[30,12,"#d98c7f"]] as const)rect(c,0,y,72,h);
  oval("#fed191",48,17,10,9);
  for(const [y,c] of [[18,"#e88485"],[21,"#5da8a3"],[24,"#559d9d"]] as const)rect(c,36,y,32);
  rect("#49516c",0,25,72,4);
  rect("#63a7a5",17,24,32);rect("#70b0aa",8,28,33);rect("#f6beb0",0,30,72);
  for(let i=0;i<18;i++)rect(i%3?"#c4797b":"#f2a58c",(i*i*31+i*7)%71,32+(i*19)%10,1+i%3);
  const post="#3d3657",line="#ffe1c1";
  rect(post,7,9,2,27);rect(post,37,8,2,23);
  rect(line,9,11,28,1);
  for(let u=10;u<36;u+=3)rect("#c19cac",u,12,1,7);
  rect("#f2c1ae",9,15,28);rect("#edbbaf",9,18,28);
  oval("#a15f77",56,36,9,2);
  oval("#efe2bd",55,29,6,6);
  rect("#f6d79e",52,24,4,2);rect("#efa76e",50,27,5,3);
  rect("#58a8ad",55,26,5,5);rect("#557d9d",54,31,5,3);
  rect("#ffecc8",53,26,2,3);rect("#f0ba79",51,30,3,3);
}
