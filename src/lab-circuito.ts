/** A separate map landmark. Its native click box is clear of every existing pin. */
export const circuitLandmark={x:322,y:60,width:54,height:34,url:"./circuito.html"} as const;
type Point=readonly [number,number];

/** The racing layout is made of integer pixel strips, including the little paddock. */
export function drawLabCircuit(canvas:HTMLCanvasElement) {
  const g=canvas.getContext("2d");
  if(!g) return;
  canvas.width=circuitLandmark.width;
  canvas.height=circuitLandmark.height;
  g.imageSmoothingEnabled=false;
  g.clearRect(0,0,canvas.width,canvas.height);
  const px=(ink:string,x:number,y:number,w=1,h=1)=>{g.fillStyle=ink;g.fillRect(x,y,w,h);};
  const shape=(ink:string,x:number,y:number,w:number,h:number,corner:number)=>{
    for(let dy=0;dy<h;dy++){
      const cut=Math.max(0,corner-dy,corner-(h-1-dy));
      px(ink,x+cut,y+dy,w-cut*2);
    }
  };
  const oval:readonly Point[]=[[10,20],[8,16],[11,10],[16,8],[24,8],[29,11],[33,11],
    [36,8],[43,8],[46,12],[44,19],[38,22],[27,22],[24,19],[18,19],[15,22],[12,22],[10,20]];
  function track(ink:string,width:number,dash=false) {
    for(let n=1;n<oval.length;n++){
      const [x,y]=oval[n-1],[X,Y]=oval[n];
      const count=Math.max(1,Math.abs(X-x),Math.abs(Y-y));
      for(let i=0;i<=count;i++) if(!dash || (i+n)%4<2)
        px(ink,Math.round(x+(X-x)*i/count-width/2),Math.round(y+(Y-y)*i/count-width/2),width,width);
    }
  }
  shape("#283334",2,4,50,27,6);
  shape("#68574c",2,3,50,24,7);
  shape("#859072",3,3,48,23,6);
  track("#e4bf87",7);
  track("#53545b",5);
  track("#98958a",1,true);
  // Pit lane and two garage doors, with a bright checkerboard start.
  px("#544250",18,24,22,4);px("#c5a57a",18,24,22);
  px("#b88a72",21,25,5,3);px("#b88a72",30,25,5,3);
  px("#685263",21,25,4,2);px("#685263",30,25,4,2);
  for(let dy=0;dy<3;dy++)for(let dx=0;dx<4;dx++)
    px((dx+dy)%2?"#ede0b0":"#5f5a66",28+dx,19+dy);
  px("#b16c61",15,17,3,2);px("#e3af85",15,17,1);
  px("#b8c786",39,7,3,2);px("#e8e4a5",41,7,1);
  px("#483944",47,6,1,6);px("#e3c991",46,6,3,2);
  px("#b78b7b",14,25,1,2);px("#9abb91",40,24,1,2);
}

export function circuitMapTarget(cursor:{x:number;y:number}) {
  const x=(cursor.x-circuitLandmark.x)/(circuitLandmark.width*.43);
  const y=(cursor.y-circuitLandmark.y)/(circuitLandmark.height*.38);
  return x*x+y*y<=1;
}
