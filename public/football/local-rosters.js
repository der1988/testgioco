import { Card, skillMaskFor } from "./match-cards.js?v=carte1";

// Cross-era national selections. Ratings and stylised sprite looks are original
// Lab balance, not measurements. Numbering is independent of historical Match.
const {DRIBBLE,LONG_SHOT,INTERCEPT,PLAYMAKER,RUN,TARGET,REFLEX}=Card;
const roles=["POR","DC","CC","ATT","ATT","POR","CC","ATT"];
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
  const roster=entries.map(([number,name,ratings,look,body,card],slot)=>{
    const role=roles[slot];
    return {id:(index+10)*100+slot,name,number,role,ratings,look,body,
      skillMask:card??skillMaskFor(name,role,ratings)};
  });
  return {label,code,edition:"",coach:"National legends",color,kit:index+9,
    flag:flags[code],badge:badge(code),formation:4,style,styleLabel,styleNote,
    roster,starters:[0,1,2,3,4]};
}

// Individual skin tone, hair colour/cut and two independent body tiers are authored,
// not sampled from country or shirt colour. Five starters precede three reserves.
export const localNations=[
  squad(0,"Italy","ITA","#296dd6",0,"Compact press","Baresi reads the break; Totti supplies the two forwards.",[
    [1,"Gianluigi Buffon",[67,87,56,98,84,98],[1,0,2],[1,0],REFLEX],
    [6,"Franco Baresi",[84,79,73,99,89,99],[1,2,2],[-1,0],INTERCEPT],
    [20,"Francesco Totti",[81,85,97,54,98,99],[1,2,1],[0,1],PLAYMAKER|LONG_SHOT],
    [10,"Roberto Baggio",[87,70,94,50,99,97],[1,1,5],[-1,-1],DRIBBLE|PLAYMAKER],
    [9,"Christian Vieri",[84,98,98,52,89,89],[2,0,3],[1,1],TARGET|LONG_SHOT],
    [12,"Dino Zoff",[57,82,52,97,72,99],[1,1,1],[0,0],REFLEX],
    [21,"Andrea Pirlo",[68,70,93,76,98,99],[1,1,5],[-1,-1],PLAYMAKER|LONG_SHOT],
    [7,"Alessandro Del Piero",[85,75,94,55,98,96],[1,0,2],[0,-1],DRIBBLE|LONG_SHOT],
  ]),
  squad(1,"Brazil","BRA","#f3cd48",8,"Free pivot","Rivaldo drops for the ball; the front two can turn and run.",[
    [1,"Dida",[68,88,58,98,75,94],[4,0,4],[1,0],REFLEX],
    [3,"Thiago Silva",[81,88,71,98,88,98],[3,0,2],[0,0],INTERCEPT],
    [10,"Rivaldo",[86,79,98,64,98,98],[3,0,4],[1,-1],PLAYMAKER|LONG_SHOT],
    [11,"Ronaldinho",[92,80,95,58,99,95],[4,0,5],[0,0],DRIBBLE|PLAYMAKER],
    [9,"Ronaldo Nazário",[99,92,98,48,99,95],[2,0,3],[0,1],DRIBBLE|RUN],
    [12,"Cláudio Taffarel",[63,81,54,96,76,94],[1,1,2],[0,-1],REFLEX],
    [8,"Sócrates",[77,85,95,70,97,99],[2,0,5],[1,-1],PLAYMAKER|LONG_SHOT],
    [18,"Pelé",[97,87,98,61,99,99],[4,0,2],[-1,0],DRIBBLE|RUN],
  ]),
  squad(2,"Argentina","ARG","#86c8eb",9,"Through the middle","Redondo keeps the ball moving until either forward finds space.",[
    [1,"Ubaldo Fillol",[62,86,57,98,74,96],[1,0,3],[0,0],REFLEX],
    [6,"Daniel Passarella",[82,88,88,98,86,98],[2,0,5],[-1,1],INTERCEPT],
    [5,"Fernando Redondo",[81,88,79,93,96,98],[1,1,5],[1,-1],PLAYMAKER|INTERCEPT],
    [10,"Diego Armando Maradona",[92,83,98,53,99,99],[2,0,5],[-1,1],DRIBBLE|PLAYMAKER],
    [30,"Lionel Messi",[95,77,97,53,99,99],[1,1,2],[-1,0],DRIBBLE|PLAYMAKER],
    [12,"Emiliano Martínez",[66,92,58,96,77,94],[1,0,2],[1,1],REFLEX],
    [14,"Javier Mascherano",[81,88,72,97,88,98],[1,0,4],[-1,1],INTERCEPT],
    [9,"Gabriel Batistuta",[86,95,99,50,91,94],[1,1,5],[1,1],LONG_SHOT|TARGET],
  ]),
  squad(3,"Germany","GER","#f2eee4",7,"Direct outlet","Beckenbauer and Matthäus find the forwards early after a regain.",[
    [1,"Manuel Neuer",[74,94,67,98,95,98],[0,3,2],[1,1],REFLEX],
    [5,"Franz Beckenbauer",[83,83,84,99,98,99],[0,2,1],[1,-1],INTERCEPT|PLAYMAKER],
    [10,"Lothar Matthäus",[89,88,98,94,96,99],[1,2,3],[-1,1],PLAYMAKER|LONG_SHOT],
    [13,"Gerd Müller",[86,90,98,54,95,98],[1,2,1],[-1,1],TARGET|RUN],
    [11,"Karl-Heinz Rummenigge",[94,87,94,57,96,94],[0,3,5],[0,0],DRIBBLE|RUN],
    [12,"Oliver Kahn",[66,96,58,98,78,97],[0,3,3],[1,1],REFLEX],
    [8,"Toni Kroos",[72,77,94,82,98,99],[0,3,2],[0,0],PLAYMAKER|LONG_SHOT],
    [18,"Miroslav Klose",[87,89,94,55,89,97],[0,2,2],[1,0],RUN|TARGET],
  ]),
  squad(4,"France","FRA","#293576",6,"Quick breaks","Zidane can hold the ball until Henry or Mbappé starts a run.",[
    [16,"Fabien Barthez",[73,77,55,97,80,93],[0,1,4],[-1,-1],REFLEX],
    [8,"Marcel Desailly",[84,97,74,98,85,97],[4,0,4],[1,1],INTERCEPT],
    [10,"Zinedine Zidane",[83,86,95,69,99,99],[1,1,2],[1,0],DRIBBLE|PLAYMAKER],
    [12,"Thierry Henry",[97,85,96,53,98,97],[4,0,4],[1,-1],DRIBBLE|RUN],
    [7,"Kylian Mbappé",[99,83,96,49,97,94],[4,0,3],[0,0],DRIBBLE|RUN],
    [1,"Hugo Lloris",[69,81,52,97,79,95],[0,1,1],[1,-1],REFLEX],
    [20,"Michel Platini",[80,78,98,72,98,99],[1,1,5],[0,0],PLAYMAKER|LONG_SHOT],
    [18,"Jean-Pierre Papin",[88,83,98,53,93,94],[1,2,2],[-1,0],LONG_SHOT|RUN],
  ]),
  squad(5,"Japan","JPN","#316fa1",4,"Short combinations","Nakata offers short passes while Miura and Okazaki trade runs.",[
    [23,"Yoshikatsu Kawaguchi",[68,79,54,95,78,92],[1,0,5],[-1,-1],REFLEX],
    [22,"Yuji Nakazawa",[76,94,71,96,81,96],[2,0,5],[1,1],INTERCEPT],
    [7,"Hidetoshi Nakata",[86,82,92,75,96,96],[2,2,2],[0,0],PLAYMAKER|LONG_SHOT],
    [11,"Kazuyoshi Miura",[85,79,95,52,96,95],[2,0,5],[0,-1],DRIBBLE|RUN],
    [9,"Shinji Okazaki",[89,83,89,65,88,97],[2,1,1],[-1,0],RUN],
    [1,"Eiji Kawashima",[64,87,53,95,76,94],[1,0,2],[0,1],REFLEX],
    [10,"Shunsuke Nakamura",[75,72,97,69,98,97],[1,0,5],[0,-1],PLAYMAKER|LONG_SHOT],
    [8,"Keisuke Honda",[81,86,95,64,94,93],[2,3,3],[0,1],LONG_SHOT|TARGET],
  ]),
  squad(6,"Netherlands","NED","#f88539",2,"Use the width","Cruyff drifts wide and Van Basten finds the space he leaves.",[
    [1,"Edwin van der Sar",[63,83,65,98,88,98],[0,2,2],[1,-1],REFLEX],
    [4,"Ronald Koeman",[74,92,99,95,93,98],[0,3,3],[0,1],INTERCEPT|LONG_SHOT],
    [8,"Clarence Seedorf",[85,95,97,87,97,97],[4,0,4],[0,1],PLAYMAKER|LONG_SHOT],
    [14,"Johan Cruyff",[94,76,94,61,99,99],[0,1,5],[0,-1],DRIBBLE|PLAYMAKER],
    [9,"Marco van Basten",[88,88,99,54,98,97],[0,2,1],[1,-1],LONG_SHOT|RUN],
    [12,"Hans van Breukelen",[62,91,56,94,76,94],[1,2,3],[1,1],REFLEX],
    [10,"Ruud Gullit",[92,98,97,84,97,97],[4,0,5],[1,1],TARGET|RUN],
    [18,"Dennis Bergkamp",[86,81,95,53,99,98],[0,3,2],[1,-1],DRIBBLE|PLAYMAKER],
  ]),
  squad(7,"Mexico","MEX","#29834d",1,"Wide support","Pardo opens the angle before the strikers attack the box.",[
    [13,"Guillermo Ochoa",[66,82,56,97,79,94],[1,0,5],[0,0],REFLEX],
    [4,"Rafael Márquez",[78,90,85,98,93,99],[2,0,2],[1,0],INTERCEPT|PLAYMAKER],
    [8,"Pável Pardo",[79,83,93,85,92,96],[2,0,3],[0,0],PLAYMAKER|LONG_SHOT],
    [9,"Hugo Sánchez",[91,83,99,52,98,95],[2,0,5],[-1,0],LONG_SHOT|RUN],
    [14,"Javier Hernández",[94,76,92,52,87,96],[1,1,2],[0,-1],RUN],
    [1,"Jorge Campos",[79,72,75,95,89,93],[2,0,5],[-1,-1],REFLEX],
    [18,"Andrés Guardado",[86,75,88,83,93,96],[2,0,2],[-1,-1],PLAYMAKER],
    [10,"Cuauhtémoc Blanco",[76,82,97,53,97,96],[2,0,4],[0,1],DRIBBLE|LONG_SHOT],
  ]),
  squad(8,"Morocco","MAR","#c94649",5,"Low block","Naybet protects the centre, then Hadji starts the counter.",[
    [1,"Yassine Bounou",[65,85,58,97,82,96],[2,1,2],[1,-1],REFLEX],
    [4,"Noureddine Naybet",[78,94,74,97,86,96],[3,0,4],[1,1],INTERCEPT],
    [7,"Mustapha Hadji",[88,77,92,69,97,94],[2,0,5],[1,-1],DRIBBLE|PLAYMAKER],
    [10,"Ahmed Faras",[87,79,97,56,95,96],[2,0,1],[-1,0],LONG_SHOT],
    [19,"Youssef En-Nesyri",[92,89,92,58,84,90],[3,0,2],[1,0],TARGET|RUN],
    [12,"Badou Zaki",[65,89,55,96,76,96],[2,0,2],[1,1],REFLEX],
    [8,"Hakim Ziyech",[83,73,96,67,97,94],[2,1,3],[0,-1],PLAYMAKER|LONG_SHOT],
    [9,"Salaheddine Bassir",[89,77,93,56,89,92],[3,0,4],[-1,1],RUN],
  ]),
  squad(9,"England","ENG","#ede9df",3,"Patient build-up","Moore recycles the ball to Gerrard when the route forward closes.",[
    [1,"Gordon Banks",[64,85,52,98,75,99],[0,2,1],[1,0],REFLEX],
    [6,"Bobby Moore",[78,86,75,99,94,99],[0,3,2],[0,0],INTERCEPT|PLAYMAKER],
    [4,"Steven Gerrard",[88,90,98,86,95,98],[0,2,3],[1,0],PLAYMAKER|LONG_SHOT],
    [10,"Wayne Rooney",[88,94,97,71,97,95],[0,5,4],[-1,1],TARGET|LONG_SHOT],
    [9,"Gary Lineker",[93,76,97,49,92,97],[0,2,2],[0,-1],RUN],
    [12,"Peter Shilton",[60,87,50,97,74,97],[0,1,5],[1,1],REFLEX],
    [7,"David Beckham",[78,78,98,75,98,97],[0,3,5],[0,0],PLAYMAKER|LONG_SHOT],
    [18,"Harry Kane",[79,91,98,57,95,98],[0,2,2],[1,1],TARGET|LONG_SHOT],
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
