import { skillMaskFor } from "./match-cards.js?v=carte1";

// Fictional grassroots squads. Numbering is independent of historical Match squads.
const archetypes={
  reflex:[65,77,51,93,76,91], keeper:[61,85,49,89,72,93],
  anchor:[65,94,68,95,78,91], reader:[76,80,74,94,85,96],
  maker:[78,75,79,74,94,95], runner:[95,75,83,67,86,89],
  carrier:[89,68,80,69,96,88], worker:[84,85,76,86,83,86],
  punch:[82,82,96,62,88,87], target:[73,95,91,57,88,90],
  finisher:[88,79,93,59,90,88],
};
const roles=["POR","DC","ES","ED","ATT","POR","CC","ATT"];
const numbers=[1,4,7,8,9,13,16,19];
const flags={ITA:"🇮🇹",BRA:"🇧🇷",ARG:"🇦🇷",GER:"🇩🇪",FRA:"🇫🇷",JPN:"🇯🇵",NED:"🇳🇱",MEX:"🇲🇽",MAR:"🇲🇦",ENG:"🏴\u{e0067}\u{e0062}\u{e0065}\u{e006e}\u{e0067}\u{e007f}"};
const rect=(x,y,w,h,fill)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;
const v=(...colors)=>colors.map((c,i)=>rect(i*12,0,12,24,c)).join("");
const h=(...colors)=>colors.map((c,i)=>rect(0,i*8,36,8,c)).join("");
const simpleBadges={
  ITA:v("#279453","#f3f0e2","#ca4847"), BRA:rect(0,0,36,24,"#2b8a52")+
    '<path d="M 4,12 18,3 32,12 18,21Z" fill="#efcc48"/><circle cx="18" cy="12" r="5.6" fill="#28589c"/><path d="M 13,11 Q18,10 23,14" fill="none" stroke="#f4ead8"/>',
  ARG:h("#7bc3e5","#f3f0e2","#7bc3e5")+'<circle cx="18" cy="12" r="2.1" fill="#e2a235"/>',
  GER:h("#26282c","#cd4045","#e7ad42"), FRA:v("#294b91","#f3f0e2","#cd444b"),
  JPN:rect(0,0,36,24,"#f3f0e2")+'<circle cx="18" cy="12" r="6.1" fill="#bf3a56"/>',
  NED:h("#c64744","#f3f0e2","#3e5e9f"), MEX:v("#27834f","#f3f0e2","#c44c51")+
    '<path d="M 14,12 18,9 22,12 20,15 16,15Z" fill="#84634a"/><path d="M 15,14 Q18,17 21,14" fill="none" stroke="#438855"/>',
  MAR:rect(0,0,36,24,"#c64749")+'<path d="M 18,6 21.5,17 12.2,10.3 23.8,10.3 14.5,17Z" fill="none" stroke="#215940" stroke-width="1.25"/>',
  ENG:rect(0,0,36,24,"#f3f0e2")+rect(0,10,36,4,"#c74748")+rect(16,0,4,24,"#c74748"),
};
function badge(code) {
  return "data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 24">'+simpleBadges[code]+'</svg>');
}
function squad(index,label,code,color,style,styleLabel,styleNote,entries) {
  const roster=entries.map(([name,archetype,look,body],slot)=>{
    const role=roles[slot];
    const hash=Array.from(name).reduce((n,c)=>(Math.imul(n,33)+c.codePointAt(0))>>>0,5381);
    const ratings=archetypes[archetype].map((n,i)=>n+((hash>>>(i*4))&15)%7-3);
    return {id:(index+10)*100+slot,name,number:numbers[slot],role,ratings,look,body,
      skillMask:skillMaskFor(name,role,ratings)};
  });
  return {label,code,edition:"",coach:"Local five-a-side",color,kit:index+9,
    flag:flags[code],badge:badge(code),formation:0,style,styleLabel,styleNote,
    roster,starters:[0,1,2,3,4]};
}

// Individual skin tone, hair colour/cut and two independent body tiers are authored,
// not sampled from country or shirt colour.
export const localNations=[
  squad(0,"Italy","ITA","#296dd6",0,"Compact press","Keeps the diamond narrow and jumps on loose passes.",[
    ["Elia Riva","reflex",[1,0,2],[1,0]],["Samir Bellandi","reader",[4,0,4],[0,1]],
    ["Leo Moretti","maker",[0,2,5],[-1,-1]],["Nico Ferro","runner",[2,0,1],[0,-1]],
    ["Fabio Natale","target",[1,1,3],[1,1]],["Milo De Luca","keeper",[2,2,1],[1,1]],
    ["Daniele Bassi","worker",[3,0,4],[0,0]],["Renato Costa","punch",[1,3,2],[-1,0]],
  ]),
  squad(1,"Brazil","BRA","#f3cd48",8,"Free pivot","The pivot drops to receive; the sides run past him.",[
    ["Davi Miranda","keeper",[4,0,4],[1,1]],["Caio Galvão","anchor",[5,0,3],[1,1]],
    ["Iago Nunes","carrier",[3,0,1],[-1,-1]],["Téo Barbosa","runner",[1,3,2],[0,-1]],
    ["Renan Farias","punch",[2,1,5],[0,0]],["André Melo","reflex",[1,2,2],[0,-1]],
    ["Júlio Mattos","maker",[4,0,3],[-1,0]],["Bento Garcia","finisher",[2,0,1],[0,1]],
  ]),
  squad(2,"Argentina","ARG","#86c8eb",9,"Through the middle","Offers short central support and changes pace near goal.",[
    ["Julio Funes","reflex",[1,1,5],[1,-1]],["Valentín Lucero","anchor",[2,0,4],[0,1]],
    ["Emilio Salas","carrier",[0,2,3],[-1,-1]],["Néstor Quiroga","maker",[3,0,1],[0,0]],
    ["Mateo Oliva","finisher",[1,1,2],[-1,1]],["Tobías Vidal","keeper",[2,0,2],[1,0]],
    ["Santiago Vera","runner",[4,0,5],[0,-1]],["Bruno Pereyra","target",[1,2,4],[1,1]],
  ]),
  squad(3,"Germany","GER","#f2eee4",7,"Direct outlet","Defends together and goes straight to the target after a regain.",[
    ["Henri Berger","keeper",[0,3,1],[1,1]],["Yasin Krüger","reader",[3,0,2],[0,1]],
    ["Linus Ebert","worker",[1,2,5],[0,0]],["Omid Falk","runner",[2,1,3],[-1,-1]],
    ["Mika Wolf","target",[0,3,4],[1,1]],["Dario Keller","reflex",[1,0,5],[0,-1]],
    ["Timo Haag","maker",[2,2,2],[-1,0]],["Malik Stein","punch",[5,0,1],[1,0]],
  ]),
  squad(4,"France","FRA","#293576",6,"Quick breaks","Spreads out early when it wins the ball.",[
    ["Maxime Duret","reflex",[1,1,2],[1,-1]],["Ilyes Benali","anchor",[3,0,3],[1,1]],
    ["Noé Marchand","carrier",[0,3,1],[-1,-1]],["Issa Kaba","runner",[4,0,4],[1,-1]],
    ["Yanis Aubert","target",[2,0,5],[0,1]],["Hugo Noël","keeper",[0,2,1],[1,0]],
    ["Simon Maurel","worker",[1,5,4],[0,1]],["Eli Fofana","finisher",[5,0,2],[-1,0]],
  ]),
  squad(5,"Japan","JPN","#316fa1",4,"Short combinations","Keeps close passing options moving around the ball.",[
    ["Haruto Senda","reflex",[1,0,1],[0,-1]],["Naoki Kuze","reader",[2,0,4],[1,0]],
    ["Junpei Hara","maker",[1,1,2],[-1,-1]],["Ren Saiki","runner",[0,0,5],[0,-1]],
    ["Sōta Mano","finisher",[2,1,3],[-1,1]],["Kenta Arai","keeper",[2,0,2],[1,1]],
    ["Yūki Mori","worker",[1,2,1],[0,1]],["Daichi Yano","carrier",[3,0,4],[0,-1]],
  ]),
  squad(6,"Netherlands","NED","#f88539",2,"Use the width","Carries wide before passing back into the middle.",[
    ["Siem Prins","keeper",[0,3,2],[1,1]],["Bram van Loon","reader",[1,2,4],[1,-1]],
    ["Elias Bakker","carrier",[4,0,1],[-1,0]],["Joost de Bruin","runner",[0,3,5],[0,-1]],
    ["Milan Bos","punch",[2,1,3],[1,0]],["Koen van Es","reflex",[0,2,2],[1,-1]],
    ["Niels Smit","maker",[2,0,4],[0,1]],["Dani Post","finisher",[3,0,3],[-1,0]],
  ]),
  squad(7,"Mexico","MEX","#29834d",1,"Wide support","The two sides stretch the diamond and offer square passes.",[
    ["Julián Vela","reflex",[3,0,3],[1,0]],["Héctor Solís","anchor",[2,0,4],[0,1]],
    ["Iker Flores","carrier",[1,2,1],[-1,-1]],["Elías Pardo","worker",[4,0,2],[0,-1]],
    ["Tomás León","punch",[2,0,5],[-1,1]],["Sergio Cota","keeper",[2,1,1],[1,1]],
    ["Gael Nava","maker",[0,2,3],[0,0]],["Dante Lira","runner",[3,0,4],[0,-1]],
  ]),
  squad(8,"Morocco","MAR","#c94649",5,"Low block","Protects the centre, then counters into open space.",[
    ["Nabil Amghar","keeper",[3,0,4],[1,1]],["Anis Aït El Haj","anchor",[2,0,2],[0,1]],
    ["Youssef Lahlou","maker",[1,1,1],[-1,-1]],["Rayan Bennani","runner",[4,0,3],[1,-1]],
    ["Ilyan Idrissi","finisher",[2,0,5],[0,0]],["Amine Kabbaj","reflex",[3,0,3],[0,-1]],
    ["Noureddine Mazari","worker",[5,0,4],[0,1]],["Faris Alaoui","target",[2,1,2],[1,1]],
  ]),
  squad(9,"England","ENG","#ede9df",3,"Patient build-up","Uses the back of the diamond to recycle under pressure.",[
    ["Alfie Vale","keeper",[0,3,3],[1,1]],["Haris Wells","reader",[3,0,2],[1,0]],
    ["Reuben Shaw","maker",[5,0,1],[-1,-1]],["Archie Moss","worker",[1,5,5],[0,-1]],
    ["Isaac Cole","target",[4,0,4],[0,1]],["Ollie Marsh","reflex",[1,2,1],[0,-1]],
    ["Kiran Wells","carrier",[3,0,2],[-1,0]],["Louis Fenwick","punch",[0,2,3],[1,1]],
  ]),
];
export const localPlayer=(id)=>Number.isInteger(id)&&id>=1000?
  localNations[Math.floor(id/100)-10]?.roster[id%100]:undefined;
const clashGroups=[[9,13,14],[10,12,18],[11,12,18],[15,17]];
export function localKits(home,away) {
  const a=home.kit,b=away.kit;
  const clash=a===b||clashGroups.some(group=>group.includes(a)&&group.includes(b));
  const dark=[9,13,14,16,17].includes(a);
  return [a,clash?(dark?7:8):b];
}
