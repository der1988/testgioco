/** Native 480×270 sprite workshop. Click regions and typography remain DOM. */
import type { LabCatalogKey } from "./lab-catalog";
export type WorkshopStation = LabCatalogKey;
export const workshopStations={
  animali:{x:73,y:82,width:110,height:66},
  atletica:{x:414,y:82,width:100,height:68},
  altro:{x:369,y:173,width:60,height:64},
  motori:{x:441,y:174,width:66,height:65},
  calcio:{x:241,y:183,width:153,height:46},
} as const;
export const workshopMonitor={x:240,y:94.5,width:194,height:103} as const;
export const workshopSign={x:240,y:16.5,width:184,height:21} as const;
type Pt=readonly[number,number];
type Canvas=CanvasRenderingContext2D;
const ink="#1a1b29",deep="#28243a",shade="#3c354b",metal="#625365",copper="#9a7360",
  gold="#d3ad79",lit="#eed197",darkTeal="#384847",blue="#799da1",soot="#241f30";
function px(g:Canvas,c:string,x:number,y:number,w=1,h=1){
  if(w<=0||h<=0)return;
  g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));
}
function ln(g:Canvas,c:string,a:Pt,b:Pt,w=1){
  const n=Math.max(1,Math.ceil(Math.abs(a[0]-b[0])),Math.ceil(Math.abs(a[1]-b[1])));
  for(let i=0;i<=n;i++)px(g,c,a[0]+(b[0]-a[0])*i/n,y(a,b,i/n),w,w);
}
function y(a:Pt,b:Pt,t:number){return a[1]+(b[1]-a[1])*t;}
function wire(g:Canvas,p:readonly Pt[],base:string,edge:string,width=3){
  for(let i=1;i<p.length;i++){
    ln(g,base,p[i-1],p[i],width);
    const a=p[i-1],b=p[i];
    ln(g,edge,[a[0],a[1]],[b[0],b[1]],1);
  }
}
function poly(g:Canvas,c:string,p:readonly Pt[]){
  const min=Math.max(0,Math.ceil(Math.min(...p.map(a=>a[1])))),max=Math.min(269,Math.floor(Math.max(...p.map(a=>a[1]))));
  for(let y=min;y<=max;y++){
    const range:number[]=[];
    for(let i=0;i<p.length;i++){
      const a=p[i],b=p[(i+1)%p.length];
      if((a[1]<=y&&y<b[1])||(b[1]<=y&&y<a[1]))range.push(a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]));
    }
    range.sort((a,b)=>a-b);
    for(let i=1;i<range.length;i+=2){const x=Math.ceil(range[i-1]);px(g,c,x,y,Math.floor(range[i])-x+1);}
  }
}
function oval(g:Canvas,c:string,x:number,y:number,rx:number,ry:number){
  for(let j=-ry;j<=ry;j++){
    const n=Math.floor(rx*Math.sqrt(Math.max(0,1-(j/ry)**2)));
    px(g,c,x-n,y+j,n*2+1);
  }
}
function bolt(g:Canvas,x:number,y:number){
  px(g,"#2b2936",x-1,y-1,3,3);px(g,"#ad8d71",x,y);px(g,"#4f4053",x+1,y);
}
function bevel(g:Canvas,x:number,y:number,w:number,h:number,body:string,edge:string,offset=4){
  poly(g,ink,[[x,y],[x+w,y],[x+w+offset,y+offset],[x+w+offset,y+h],[x+w-1,y+h+offset],[x,y+h+offset]]);
  px(g,body,x,y,w,h);
  px(g,edge,x+1,y,w-2);
  px(g,shade,x+1,y+h-2,w-1,2);
  px(g,edge,x,y+1,1,h-3);
}
function gauge(g:Canvas,x:number,y:number,f:number,c=gold){
  oval(g,"#262333",x,y,6,6);oval(g,"#897667",x,y-1,5,5);oval(g,"#3d3a47",x,y,4,4);
  const a=f*.19-1.6;
  ln(g,c,[x,y],[x+Math.cos(a)*3,y+Math.sin(a)*3]);
  px(g,"#c4ab80",x-3,y-2);px(g,"#aa9776",x+2,y-2);
}
function foot(g:Canvas,x:number,y:number,w:number){
  px(g,ink,x+4,y+1,w,7);px(g,metal,x,y,w,5);px(g,copper,x+1,y,w-2);
  px(g,ink,x+2,y+5,4,2);px(g,ink,x+w-7,y+5,5,2);
}
function sparks(g:Canvas,x:number,y:number,f:number,c:string,n=5){
  for(let i=0;i<n;i++){
    const tick=(i*8+f)%20;
    if(tick>14)continue;
    px(g,c,x+(i*17%11-5)+Math.sin(f+i)*2,y-tick*.62,1+(tick<3?1:0));
  }
}
function pane(g:Canvas,x:number,y:number,w:number,h:number,palette:string[]){
  bevel(g,x-2,y-2,w+4,h+4,palette[0],palette[1],3);
  px(g,palette[2],x,y,w,h);
  px(g,palette[3],x+1,y+1,w-2,2);
  px(g,palette[3],x+1,y+3,1,h-6);
  px(g,palette[0],x+3,y+h-3,w-7,1);
}
function bayWall(g:Canvas,f:number){
  px(g,"#242234",0,0,480,270);
  for(let x=0;x<480;x+=22){
    const c=(x/22)%3===0?"#30293d":"#2b283b";
    px(g,c,x,32,20,179);
    px(g,"#362e43",x+1,31,19);
    px(g,"#201f30",x+21,28,2,186);
  }
  for(const [x,y,w] of [[6,30,123],[348,30,126],[0,121,145],[335,121,145],[7,205,127],[342,207,130]]){
    px(g,ink,x,y+1,w,5);px(g,shade,x,y,w,2);
    for(let i=x+5;i<x+w;i+=14)bolt(g,i,y+2);
  }
  for(let j=0;j<320;j++){
    const x=(j*j*17+j*97)%480,y=29+(j*j*11+j*73)%184;
    px(g,j%4?"#392d42":"#413446",x,y,1+j%4);
  }
  wire(g,[[6,26],[135,26],[142,33],[336,33],[344,26],[472,26]],"#1f1b2b","#655064",5);
  wire(g,[[16,199],[132,199],[149,187],[331,187],[347,201],[470,201]],"#242837","#455356",7);
  wire(g,[[9,117],[21,117],[33,105],[78,105],[94,119],[132,119],[142,129]],"#2c2d42","#635a55",5);
  wire(g,[[465,118],[454,118],[444,108],[395,108],[387,120],[342,120]],"#342b3e","#6c5158",5);
  for(const x of [3,469]){
    px(g,ink,x,16,10,224);
    px(g,metal,x+1,18,8,208);
    px(g,"#886861",x+1,18,1,206);
    for(let y=21;y<223;y+=18)bolt(g,x+5,y);
  }
  px(g,"#4d3e51",17,34,8,83);px(g,"#75616d",18,34,1,81);
  px(g,"#4b3b52",455,33,7,82);px(g,"#755c69",455,36,1,78);
  for(const [x,y] of [[28,18],[450,18],[21,105],[456,110]]){
    bevel(g,x-5,y-3,11,7,shade,metal,2);
    px(g,(f+x)%11<9?"#c79a65":"#8c6b64",x-2,y-1,4,2);
  }
}
function stage(g:Canvas,f:number){
  // Low near-black footlights leave the existing scientist's stride clean.
  poly(g,"#1e2030",[[0,209],[480,209],[480,270],[0,270]]);
  poly(g,"#4f3d4a",[[21,214],[460,214],[480,236],[480,258],[0,258],[0,237]]);
  poly(g,"#65505a",[[33,220],[442,220],[469,238],[469,252],[10,252],[10,237]]);
  for(const j of [218,222,228,237,251,259]){
    px(g,j%2?"#866762":"#483949",0,j,480,1);
  }
  poly(g,"#765751",[[127,240],[182,228],[289,227],[365,236],[400,251],[87,251]]);
  poly(g,"#8c6456",[[154,244],[190,234],[303,232],[337,238],[365,249],[128,249]]);
  for(let i=0;i<78;i++){
    const x=(i*71+i*i*41)%470,y=219+(i*47+i*i*7)%34;
    px(g,i%4?"#795c58":"#a37864",x,y,i%6+1);
  }
  for(let x=13;x<480;x+=32){
    ln(g,"#52424d",[x,234],[x+Math.round((x-240)*.055),254]);
    px(g,"#352b41",x,253,13,5);px(g,"#8f7864",x+2,252,11,1);
    px(g,x%5===0?"#d8ab6e":"#a27c61",x+4,253,5,1);
  }
  px(g,"#302a3e",0,259,480,11);px(g,"#88716a",0,260,480,1);px(g,ink,0,267,480,3);
  for(let x=12;x<480;x+=43)bolt(g,x,264);
  for(const side of [-1,1]){
    const x=side<0?6:463;
    bevel(g,x,228,11,17,"#44374c","#685464",3);
    px(g,shade,x+2,230,8,3);
    for(let i=0;i<4;i++)px(g,(f+i)%13===3?gold:"#716263",x+2,236+i*2,7);
  }
}
function monitor(g:Canvas,f:number){
  wire(g,[[238,26],[238,35],[241,39]],ink,"#806762",6);
  bevel(g,144,3,192,27,"#494053","#9b7866",4);
  px(g,"#2c303f",148,6,184,21);px(g,"#776553",149,6,182,1);px(g,"#534b52",148,25,184,2);
  for(const x of [150,329]){bolt(g,x,8);bolt(g,x,24);}
  wire(g,[[154,148],[151,158],[144,170],[132,170]],deep,"#78615b",5);
  wire(g,[[322,148],[328,156],[334,160],[339,160]],deep,"#54666a",5);
  bevel(g,132,32,216,124,"#655567","#a58573",5);
  px(g,"#8e7065",135,36,210,2);px(g,"#584757",135,40,208,109);
  bevel(g,139,39,202,111,"#302f42","#91766e",3);
  const x=workshopMonitor.x-workshopMonitor.width/2,y0=workshopMonitor.y-workshopMonitor.height/2,
    w=workshopMonitor.width,h=workshopMonitor.height;
  px(g,"#202a37",x,y0,w,h);
  for(let y=y0+2;y<y0+h-1;y+=4)px(g,y%2?"#25303e":"#262f3d",x,y,w);
  px(g,"#435154",x+1,y0,w-2);px(g,"#313d48",x+1,y0+h-1,w-2);
  for(let j=0;j<8;j++)px(g,"#262436",145+j*5,151,3,2);
  px(g,"#80625f",281,149,48,5);px(g,shade,281,153,48,2);
  px(g,(f%13)<9?"#a5cb9a":"#648365",323,151,3,2);
  px(g,"#be7771",316,151,3,2);
  bolt(g,137,35);bolt(g,343,35);bolt(g,137,152);bolt(g,343,152);
  foot(g,167,155,25);foot(g,286,155,26);

}

function soilLab(g:Canvas,f:number){
  const x=19,y=51,w=107;
  wire(g,[[16,85],[23,85],[35,43],[85,43],[94,51],[104,51]],ink,"#876358",5);
  bevel(g,x,y,w,54,"#71645d","#b0916c",5);
  pane(g,x+7,y+6,76,33,["#3d4c47","#a39670","#69795e","#94a480"]);
  poly(g,"#8c9970",[[27,73],[41,65],[51,70],[61,64],[77,69],[91,64],[100,69],[101,90],[27,90]]);
  poly(g,"#756448",[[27,81],[42,78],[65,81],[80,74],[100,79],[100,89],[27,89]]);
  for(let i=0;i<37;i++){
    const xp=29+(i*29+i*i*7)%71,yp=(i*17)%10;
    px(g,i%3?"#a39069":"#5d5547",xp,79+yp,1+i%3);
  }
  for(const [a,b,c] of [[47,81,10],[56,81,7],[78,80,10],[86,80,6]]){
    const sway=Math.sin(f*.18+a)*1.5;
    ln(g,"#607d50",[a,b],[a+sway,b-c]);
    ln(g,"#a3aa72",[a,b-c+1],[a+sway+4,b-c-2]);
  }
  poly(g,"#667269",[[28,83],[40,69],[53,82],[66,67],[81,83]]);
  poly(g,"#a3a087",[[34,76],[40,69],[44,74],[40,74]]);
  poly(g,"#a9a58b",[[62,72],[66,67],[72,74]]);
  px(g,"#a69169",38,86,20);px(g,"#655944",41,87,27);
  gauge(g,112,65,f);gauge(g,112,82,f+6,"#9cb381");
  px(g,"#3d3945",104,93,15,7);
  for(let i=0;i<3;i++)px(g,i===f%3?"#b4c485":"#74846a",107+i*4,95,2,2);
  foot(g,x+5,106,w-7);
}
function wetTank(g:Canvas,f:number){
  const x=15,y=134;
  wire(g,[[9,153],[22,153],[22,129],[66,129],[74,143]],"#293a44","#678883",4);
  bevel(g,x,y,55,50,"#5e675f","#a39170",4);
  pane(g,x+4,y+5,46,34,["#345953","#8caa93","#49736c","#78a797"]);
  px(g,"#5d8b7b",x+5,y+14,43);px(g,"#729681",x+6,y+34,40,4);
  for(let j=0;j<9;j++){
    const X=x+8+(j*19)%39,Y=y+13+(j*12+f)%18;
    px(g,j%3?"#658a80":"#93ac92",X,Y,1+j%4);
  }
  for(const [X,Y] of [[24,167],[31,169],[58,168]]){
    const h=7+(X%4),look=Math.sin(f*.18+X)*1.7;
    ln(g,"#a9ab68",[X,Y],[X+look,Y-h]);ln(g,"#759574",[X,Y-1],[X+look+4,Y-h+2]);
  }
  const bob=Math.round(Math.sin(f*.31)*1.6);
  oval(g,"#768f63",48,161+bob,7,2);
  oval(g,"#9cad72",48,158+bob,5,3);
  px(g,"#c0c88b",46,155+bob,1,1);px(g,"#c0c88b",50,155+bob,1,1);
  px(g,"#425c57",46,157+bob);px(g,"#425c57",51,157+bob);
  for(let i=0;i<4;i++){const Y=166-((f+i*8)%19);px(g,"#a0b69d",34+i*2,Y);}
  foot(g,x,184,54);
}
function seaProbe(g:Canvas,f:number){
  const x=85,y=136,w=54;
  wire(g,[[79,191],[85,191],[85,165],[91,160],[92,138],[115,132],[139,132]],ink,"#6e8080",4);
  bevel(g,x,y,w,49,"#5d5967","#98816f",4);
  oval(g,"#39384d",x+26,y+22,21,18);oval(g,"#b19b7c",x+26,y+21,19,17);
  oval(g,"#537581",x+26,y+21,16,14);oval(g,"#3b5f6b",x+26,y+23,15,11);
  for(let i=0;i<7;i++){
    const X=x+15+i*9%23,Y=y+16+(f+i*11)%16;
    px(g,i%3?"#668d8e":"#a8b7a5",X,Y,1+i%2);
  }
  const a=f*.27,xj=x+25+Math.sin(a*.5)*3,yj=y+22+Math.sin(a)*2;
  for(let i=0;i<4;i++)ln(g,"#9b93a5",[xj-3+i*2,yj+1],[xj-4+i*3+Math.sin(a+i),yj+7]);
  oval(g,"#ad9baa",xj,yj,5,3);px(g,"#cfb5b4",xj-2,yj-2,4,1);
  for(const [X,Y] of [[93,151],[123,144],[128,171],[90,172]])bolt(g,X,Y);
  px(g,"#39334b",103,179,17,4);px(g,"#829c92",106,180,4,1);
  foot(g,x+1,185,w-1);
}
function athleticsRig(g:Canvas,f:number){
  const x=369,y=52,w=89;
  wire(g,[[363,97],[367,97],[367,48],[391,42],[443,42],[452,47],[459,47]],ink,"#846778",5);
  bevel(g,x,y,w,54,"#60536b","#aa8492",5);
  pane(g,x+5,y+5,64,39,["#3f4a60","#be9990","#4f6672","#82a0a0"]);
  poly(g,"#536676",[[376,81],[388,65],[397,73],[412,62],[427,83]]);
  poly(g,"#acc3bf",[[384,73],[388,65],[393,71],[390,70]]);
  poly(g,"#b2c5bd",[[406,70],[412,62],[417,69],[414,68]]);
  poly(g,"#6e7c68",[[377,85],[431,76],[431,94],[377,95]]);
  oval(g,"#d1a588",404,85,25,9);
  oval(g,"#aa5e59",404,85,23,8);
  oval(g,"#dd9d7f",404,85,20,6);
  oval(g,"#a76564",404,85,18,5);
  oval(g,"#718570",404,85,13,3);
  const a=f*.27;
  px(g,"#e8cdb5",404+Math.cos(a)*20,85+Math.sin(a)*6,2,2);
  px(g,"#3e4255",424,76,1,7);px(g,"#dcb179",425,76,4+Math.sin(a)*2,2);
  gauge(g,451,y+14,f+2,"#b89ab9");gauge(g,451,y+37,f+5,"#dbaf8d");
  px(g,"#393348",385,96,60,6);px(g,"#c091a4",400,98,19,1);
  foot(g,x+6,108,w-8);
}
function puppetCase(g:Canvas,f:number){
  const x=344,y=145;
  wire(g,[[336,195],[343,195],[343,152],[353,136],[374,136],[388,148]],deep,"#947982",4);
  bevel(g,x,y,48,48,"#685568","#b39783",4);
  pane(g,x+3,y+4,42,30,["#513c53","#be9a87","#402d46","#9c7887"]);
  px(g,"#a56b76",x+5,y+6,6,24);px(g,"#794c63",x+10,y+6,4,19);
  px(g,"#a56b76",x+37,y+6,6,24);px(g,"#794c63",x+34,y+6,4,19);
  px(g,"#bd9682",x+6,y+29,37,2);
  const a=Math.sin(f*.2)*2.5;
  px(g,"#9f827a",x+19,y+8,13,1);
  ln(g,"#927779",[x+20,y+8],[x+19+a,y+22]);
  ln(g,"#927779",[x+29,y+8],[x+31+a,y+22]);
  ln(g,"#d4ab8d",[x+20+a,y+21],[x+29+a,y+21]);
  oval(g,"#eac6a0",x+25+a,y+16,3,3);
  px(g,"#c39176",x+23+a,y+19,5,7);
  ln(g,"#e2b892",[x+24+a,y+24],[x+21+a,y+28]);
  ln(g,"#e2b892",[x+26+a,y+24],[x+29+a,y+28]);
  gauge(g,x+13,y+41,f,"#d7ad8a");
  px(g,shade,x+25,y+38,18,6);px(g,"#aa8681",x+27,y+39,8,2);
  foot(g,x+2,193,45);
}
function motorBench(g:Canvas,f:number){
  const x=409,y=145,w=57;
  wire(g,[[403,199],[404,167],[410,161],[409,144],[419,137],[444,137],[454,147],[469,147]],deep,"#9a7359",5);
  bevel(g,x,y,w,49,"#68575b","#ac8266",5);
  pane(g,x+5,y+5,41,29,["#3c3a45","#9b816d","#676465","#a5977f"]);
  px(g,"#4f4a54",x+7,y+24,35,6);px(g,"#81726b",x+8,y+30,32);
  for(let i=0;i<13;i++)px(g,i%2?"#85776d":"#a78e77",x+8+(i*5+f)%34,y+26,1,3);
  const u=x+17+Math.round(Math.sin(f*.32)*1.1),v=y+21;
  poly(g,"#38353d",[[u-2,v],[u+3,v],[u+6,v-6],[u+14,v-6],[u+18,v],[u+25,v],[u+27,v+3],[u+27,v+6],[u-1,v+6]]);
  poly(g,"#ad745d",[[u,v],[u+5,v],[u+7,v-5],[u+13,v-5],[u+18,v],[u+25,v],[u+25,v+4],[u,v+4]]);
  px(g,"#a7a5a1",u+8,v-4,5,3);px(g,"#d1a17d",u+15,v+1,8,1);
  for(const a of [u+4,u+20]){
    oval(g,"#353541",a,v+6,3,3);px(g,"#afa79b",a,v+6);px(g,"#786b68",a,v+7);
  }
  if(f%19<7)sparks(g,x+47,y+24,f,"#dfac74",4);
  gauge(g,460,157,f,"#c58d6e");gauge(g,460,176,f+4);
  px(g,"#45384b",x+16,y+38,25,6);px(g,f%12<8?"#c99776":"#786461",x+18,y+40,11,1);
  foot(g,x+3,194,w-4);
}
function footballTable(g:Canvas,f:number){
  const a=169,b=311,y=165;
  wire(g,[[160,202],[164,193],[163,183],[170,181],[169,171]],deep,"#806654",5);
  bevel(g,a,y,b-a,31,"#695958","#ab8a66",6);
  poly(g,"#92806a",[[a+5,y+1],[b-10,y+1],[b,y+14],[a+9,y+15]]);
  poly(g,"#72835e",[[a+13,y+4],[b-16,y+4],[b-4,y+15],[a+12,y+15]]);
  poly(g,"#657a55",[[a+14,y+5],[b-17,y+5],[b-6,y+13],[a+15,y+13]]);
  ln(g,"#b3b684",[239,y+5],[242,y+14]);
  px(g,"#c3c28d",a+13,y+7,2,3);px(g,"#c3c28d",b-12,y+8,2,3);
  oval(g,"#899565",241,y+10,8,3);
  for(let i=0;i<6;i++){
    const x=a+21+i*18,j=Math.round(Math.sin(f*.28+i)*2);
    ln(g,"#b9ae98",[x,y+1],[x+5,y+17]);px(g,"#b48766",x+4,y+16,3,2);
    const c=i%2?"#b97d6f":"#8ca6aa";
    px(g,c,x+j,y+6,3,3);px(g,c,x+4+j,y+11,3,3);
  }
  const run=a+16+((f*3)%108);
  px(g,"#e7d4a0",run,y+10+Math.sin(f*.4)*2,2,2);
  px(g,"#48394a",a+7,y+22,129,6);
  for(let i=0;i<18;i++)px(g,i%3?"#9a806f":"#bf9c7a",a+10+i*7,y+24,3,1);
  foot(g,a+7,y+32,128);
}
function workbench(g:Canvas){
  for(const x of [30,79,127,353,403,450]){
    px(g,"#32293e",x-16,225,32,5);
    px(g,"#8b6c66",x-16,225,32,1);
    px(g,"#5e4d59",x-15,228,30,1);
    bolt(g,x-13,227);bolt(g,x+12,227);
  }
}
function lampStation(g:Canvas,key:WorkshopStation,active:boolean,f:number){
  const {x,y,width,height}=workshopStations[key];
  const sx=x-width*.44,sy=y+height*.31;
  px(g,ink,sx-2,sy-1,8,5);px(g,active?"#eed697":"#7b716a",sx,sy,active?4:3,2);
  if(active){
    px(g,"#a48266",sx+6,sy+1,4,1);
    if(f%13<11)px(g,lit,sx+3,sy);
  }
}
/** Draws geometric window and sign frames only; interactive content goes in the DOM. */
export function renderWorkshop(canvas:HTMLCanvasElement,timeSeconds:number,activeKey:WorkshopStation="animali"){
  const g=canvas.getContext("2d");if(!g)return;
  const f=Math.floor(Math.max(0,Number.isFinite(timeSeconds)?timeSeconds:0)*8);
  g.save();
  g.setTransform(canvas.width/480,0,0,canvas.height/270,0,0);
  g.imageSmoothingEnabled=false;
  bayWall(g,f);stage(g,f);monitor(g,f);
  soilLab(g,f);wetTank(g,f);seaProbe(g,f);athleticsRig(g,f);puppetCase(g,f);motorBench(g,f);footballTable(g,f);
  workbench(g);
  for(const key of Object.keys(workshopStations) as WorkshopStation[])lampStation(g,key,key===activeKey,f);
  g.restore();
}
