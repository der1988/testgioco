/** Original pixel portraits for match-selection cards. No photos or external requests. */
const skinPalettes=[
  ["#f2cdb0","#f9ddbf","#cd947b","#9a645c","#e5ae94"],
  ["#e6b492","#f2c6a4","#b98067","#8a5852","#d49a80"],
  ["#d9a176","#f0b78c","#ad755d","#7c5044","#c9896d"],
  ["#ba805f","#d79875","#8c583f","#654039","#a86552"],
  ["#a46b51","#bf8162","#78513e","#563738","#9a614f"],
  ["#80513f","#a36b54","#5d3c32","#4c2830","#754638"],
];
const hairPalettes=[
 ["#271e29","#4b353a","#654844"],
 ["#463037","#735044","#9d6f50"],
 ["#66443f","#875d49","#b8875c"],
 ["#8a6246","#b68b57","#ddac69"],
 ["#473039","#805546","#ac7954"],
 ["#6e4634","#a86b40","#d19562"],
];
// Signature treatments are interpretations of familiar eras, not photos.
// A shared roster index alone should never determine complexion or facial hair.
const signature={
 "Gianluigi Buffon":{cut:"swept",eye:1,jaw:1,hair:0},
 "Franco Baresi":{cut:"part",hair:1,jaw:-1,eye:0},
 "Francesco Totti":{cut:"brush",hair:2,beard:1,jaw:1},
 "Roberto Baggio":{cut:"pony",hair:1,beard:2,jaw:-1},
 "Christian Vieri":{cut:"brush",hair:0,beard:1,jaw:2},
 "Dino Zoff":{cut:"part",hair:0,jaw:1,eye:0},
 "Andrea Pirlo":{cut:"long",hair:1,beard:3,jaw:0},
 "Dida":{cut:"shave",jaw:1,eye:0},
 "Thiago Silva":{cut:"fade",hair:0,jaw:1,beard:1},
 "Rivaldo":{cut:"shave",jaw:-1,eye:0},
 "Ronaldinho":{cut:"band",hair:0,jaw:1,smile:true},
 "Ronaldo Nazário":{cut:"fringe",hair:0,jaw:2,smile:true},
 "Sócrates":{cut:"long",hair:0,beard:3},
 "Pelé":{cut:"fade",hair:0,jaw:0,smile:true},
 "Diego Armando Maradona":{cut:"curls",hair:0,jaw:2,beard:0},
 "Lionel Messi":{cut:"swept",hair:1,jaw:-1,beard:3},
 "Daniel Passarella":{cut:"part",hair:0,jaw:1},
 "Fernando Redondo":{cut:"long",hair:1,jaw:-1},
 "Manuel Neuer":{cut:"brush",hair:3,jaw:1},
 "Franz Beckenbauer":{cut:"part",hair:2,jaw:-1},
 "Gerd Müller":{cut:"part",hair:2,beard:2,jaw:2},
 "Karl-Heinz Rummenigge":{cut:"long",hair:3,jaw:0},
 "Fabien Barthez":{cut:"bald",beard:2,jaw:-1},
 "Marcel Desailly":{cut:"shave",jaw:2},
 "Zinedine Zidane":{cut:"recede",hair:1,beard:1,jaw:1},
 "Thierry Henry":{cut:"shave",jaw:-1,beard:2},
 "Kylian Mbappé":{cut:"fade",jaw:0},
 "Hidetoshi Nakata":{cut:"brush",hair:4,jaw:1},
 "Johan Cruyff":{cut:"long",hair:1,jaw:-1,eye:0},
 "Marco van Basten":{cut:"part",hair:2,jaw:1},
 "Guillermo Ochoa":{cut:"band",hair:0,jaw:0},
 "Rafael Márquez":{cut:"swept",hair:0,beard:2},
 "Yassine Bounou":{cut:"curls",hair:0,beard:1},
 "Hakim Ziyech":{cut:"fade",hair:0,beard:1},
 "Bobby Moore":{cut:"part",hair:3,jaw:1},
 "Steven Gerrard":{cut:"brush",hair:2,jaw:1},
 "Wayne Rooney":{cut:"recede",hair:5,jaw:2,beard:1},
 "Gary Lineker":{cut:"part",hair:2,jaw:-1},
};
const hash=s=>Array.from(String(s)).reduce((h,ch)=>Math.imul(h^ch.codePointAt(0),16777619)>>>0,2166136261);
const hex=(input,fallback)=>typeof input==="string"&&/^#[a-f\d]{6}$/i.test(input)?input:fallback;
const bounded=(n,min,max)=>Math.min(max,Math.max(min,n));
const tier=(n,min,max,fallback)=>Number.isInteger(n)?bounded(n,min,max):fallback;
function mix(a,b,t){
  const nib=(s,i)=>parseInt(s.slice(i,i+2),16);
  return "#"+[1,3,5].map(i=>Math.round(nib(a,i)+(nib(b,i)-nib(a,i))*t).toString(16).padStart(2,"0")).join("");
}

export function playerPortrait(name,{look,body,color,accent,index=0}={}){
  const seed=hash(name), mark=Object.hasOwn(signature,name)?signature[name]:{};
  const [tone,hairIndex,style]=look??[];
  const swatch=tier(tone,0,5,seed%6);
  const [skin,lit,shadow,deep,warm]=skinPalettes[swatch];
  const [hair,glint,shine]=hairPalettes[tier(mark.hair??hairIndex,0,5,(seed>>>5)%6)];
  const beach=!Array.isArray(look);
  const cut=mark.cut??(beach
    ?["fade","curls","swept","brush","band","part","shave","long"][(seed>>>8)%8]
    :["brush","part","fade","curls","shave","long"][tier(style,0,5,(seed>>>8)%6)]);
  const broad=tier(body?.[1],-1,1,(seed>>>11)%3-1);
  const jaw=mark.jaw??(seed>>>14)%4-1;
  const brow=mark.eye??(seed>>>17)%2;
  const beard=mark.beard??(beach?(seed>>>22)%5===0?2:(seed>>>21)%4===0?1:0:0);
  const smile=mark.smile??(beach&&(seed>>>18)%3===0);
  const side=(seed>>>20)%2;
  const shift=side ? 1 : -1;
  const face=27+shift, left=face-10-(jaw===2?1:0), right=face+10+(jaw>0?1:0);
  const cheek=face+6+jaw, chin=32+(jaw===-1?1:0);
  const shirt=hex(color,"#3d9bad"), trim=hex(accent,mix(shirt,"#ffedcd",.56));
  const top=mix(shirt,"#fff9e4",.23), bottom=mix(shirt,"#252236",.42);
  const background=mix(shirt,"#20162e",.82), rim=mix(trim,"#573553",.47);
  const out=[];
  const r=(x,y,w,h,fill)=>out.push('<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'"/>');
  const p=(coords,fill)=>out.push('<polygon points="'+coords.map(xy=>xy.join(",")).join(" ")+'" fill="'+fill+'"/>');

  r(0,0,54,56,background);r(0,48,54,8,mix(background,"#130f26",.54));
  r(2,2,50,1,rim);r(2,3,1,7,rim);r(51,46,1,7,rim);r(43,53,9,1,rim);
  for(let i=0;i<6;i++)r(5+i*8,43-i%2*4,2+i%3,1,mix(background,trim,.23));
  const glow=mix(background,trim,.24);
  p([[7,34],[7,20],[12,20],[12,14],[18,14],[18,10],[34,10],[34,13],[42,13],[42,18],[46,18],[46,30],[42,30],[42,38],[36,38],[36,41],[15,41],[15,38],[10,38],[10,34]],glow);

  const edge="#2b2132";
  if(cut==="pony"||cut==="band"||cut==="long"){
    p([[left-2,14],[right+3,14],[right+3,29],[right+7,35],[right+6,42],[right+1,43],[right-1,36],[left-3,36],[left-4,28]],hair);
    r(right+4,32,1,7,glint);r(left-3,26,1,8,glint);
    if(cut==="pony"){r(right+4,31,3,2,trim);r(left-1,30,3,5,background);}
  }
  const a=5-broad, b=49+broad;
  p([[a,54],[a,48],[a+3,43],[a+8,40],[face-6,37],[face-6,30],[face+6,30],[face+6,37],[b-8,40],[b-3,43],[b,48],[b,54]],edge);
  p([[a+2,55],[a+2,48],[a+5,43],[face-8,38],[face+8,38],[b-5,43],[b-2,48],[b-2,55]],shirt);
  p([[a+2,48],[a+5,43],[face-8,38],[face-9,43],[a+11,47],[a+7,54],[a+2,54]],top);
  p([[face+8,39],[b-5,43],[b-2,48],[b-2,55],[b-14,55],[b-13,46]],bottom);
  r(a+3,47,7,1,trim);r(b-10,47,7,1,trim);
  if(beach){
    p([[a+2,47],[a+7,43],[face-11,40],[face-11,44],[a+11,47],[a+9,55],[a+2,55]],shadow);
    p([[face+10,40],[b-6,43],[b-2,47],[b-2,55],[b-9,55],[b-10,47],[face+11,45]],warm);
    r(face-8,41,2,12,trim);r(face+7,41,2,12,trim);
  } else {
    r(face-13,49,4,3,trim);r(face+10,49,3,1,top);r(face+10,51,3,1,top);
  }
  p([[face-6,33],[face+6,33],[face+6,39],[face+4,42],[face-4,42],[face-6,39]],skin);
  r(face-6,36,12,2,shadow);
  p([[face-8,40],[face-5,42],[face+4,42],[face+8,39],[face+8,42],[face+5,44],[face-5,44],[face-8,42]],trim);

  p([[left,13],[left+3,9],[right-3,9],[right,12],[right+2,19],[right+2,24],[right+1,26],[right,30],[cheek,34],[face+3,chin+5],[face-4,chin+5],[left+4,34],[left,30],[left-2,25],[left-2,18]],edge);
  p([[left+1,14],[left+4,11],[right-3,11],[right-1,14],[right,24],[right-1,29],[cheek,33],[face+3,chin+4],[face-4,chin+4],[left+4,32],[left+1,27]],skin);
  p([[face+5,13],[right-1,14],[right,24],[right-1,29],[cheek,33],[face+3,chin+4],[face-4,chin+4],[face-1,chin+1],[face+6,chin-1],[face+8,27],[face+7,21]],shadow);
  p([[left+2,16],[left+4,13],[face+4,13],[face+3,17],[face-3,17],[face-5,22],[left+2,23]],lit);
  r(left-3,20,3,6,shadow);r(left-2,21,2,3,warm);
  r(right,20,3,6,shadow);r(right+1,21,1,3,warm);
  r(face-7,25,4,2,warm);r(face+5,25,3,1,warm);
  r(face-2,24,2,5,lit);r(face,26,2,3,shadow);r(face-2,29,4,1,deep);
  if(beard){
    const fill=mix(hair,shadow,beard===1?.59:.31);
    if(beard===1||beard===3) {
      p([[left+2,27],[left+4,28],[face-5,32],[face-3,33],[face+4,33],[face+7,30],[right-1,27],[right-1,30],[cheek,33],[face+3,chin+4],[face-4,chin+4],[left+4,32]],fill);
    }
    if(beard===2||beard===3){r(face-4,30,8,1,fill);r(face-2,33,5,2,fill);}
  }
  r(face-4,31,smile?9:7,1,deep);
  if(smile){r(face-3,31,7,1,"#ffeed5");r(face+4,30,1,1,deep);}
  else r(face-3,32,4,1,warm);
  r(face-7,19-brow,5,1,hair);r(face+3,19,4,1,hair);
  r(face-7,21,5,2,lit);r(face+3,21,4,2,lit);
  r(face-5+side,21,2,2,edge);r(face+4+side,21,2,2,edge);

  switch(cut){
    case "bald": r(left+5,11,7,1,lit);r(right-4,13,2,2,shadow);break;
    case "shave":
      r(left+4,11,right-left-7,2,mix(skin,hair,.37));r(left+2,14,2,3,mix(shadow,hair,.48));r(right-2,14,2,3,mix(shadow,hair,.46));break;
    case "fringe":
      r(left+5,10,right-left-9,2,lit);p([[left+6,12],[face+5,12],[face+5,15],[face+2,15],[face+2,17],[left+5,17],[left+4,15]],hair);break;
    case "recede":
      p([[left,18],[left,14],[left+2,12],[face-5,12],[face-6,15],[left+3,15],[left+2,20]],hair);
      p([[face+4,12],[right-2,12],[right,14],[right,20],[right-2,18],[right-2,15],[face+5,15]],hair);break;
    case "fade":
      p([[left,19],[left,13],[left+3,11],[left+5,9],[right-4,9],[right-2,11],[right,13],[right+1,19],[right-1,18],[right-1,14],[left+3,14],[left+2,19]],hair);
      r(left+6,10,9,2,glint);r(right-3,15,2,2,shadow);break;
    case "part":
    case "swept":
      p([[left-1,20],[left-1,13],[left+2,10],[left+4,7],[face+5,7],[right-2,9],[right,12],[right+1,19],[right-1,18],[right-2,15],[face+3,15],[face+1,12],[face-2,13],[left+4,15],[left+3,20]],hair);
      p([[left+3,12],[left+6,9],[face+5,8],[face+7,9],[face+3,10],[face-1,11],[left+5,13]],glint);
      r(face-4,9,5,1,shine);if(cut==="swept")r(right-4,14,3,2,hair);break;
    default:{
      p([[left-2,20],[left-2,13],[left+1,10],[left+3,7],[face-3,7],[face-1,5],[face+5,6],[face+6,8],[right-1,8],[right+2,12],[right+2,21],[right-1,20],[right-1,16],[face+5,16],[face+3,14],[face-2,16],[left+3,16],[left+2,21]],hair);
      for(let j=0;j<5;j++){const h=8+((seed>>>(2*j))&3);r(left+3+j*3,h,2+(j%2),2,glint);if(j%2===0)r(left+3+j*3,h,1,1,shine);}
      if(cut==="band"){r(left-1,15,right-left+3,3,edge);r(left,15,right-left+2,1,trim);}
      if(cut==="curls"){r(left-3,13,3,4,glint);r(right,11,3,6,hair);}
    }
  }
  for(let i=0;i<3;i++)r(45+i*2,5,1,1,mix(trim,background,.33+(i%2)*.24));
  return '<svg class="team-portrait" viewBox="0 0 54 56" width="54" height="56" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges">'+out.join("")+'</svg>';
}
