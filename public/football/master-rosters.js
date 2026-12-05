import { Card, skillMaskFor } from "./match-cards.js?v=carte1";
import { masterPlayerBio } from "./master-player-bio.js?v=carriera2";

// 2026/27 season squad snapshot, Lega Serie A official team squad pages,
// retrieved 5 December 2026. Starting XIs, archetypes, portraits and ratings
// are game design, not actual match selections or licensed simulations.
export const masterRosterSnapshot="2026-12-05";
const edition="2026/27";
const starting=[0,1,2,3,4,5,6,7,8,9,10];
const archetype={
 POR:[61,79,56,86,74,85],DC:[75,88,68,87,77,84],TS:[84,77,73,81,83,82],
 TD:[84,77,73,81,83,82], ES:[88,74,79,72,86,84],ED:[88,74,79,72,86,84],
 MED:[74,85,78,87,86,90],CC:[80,81,83,78,89,91],TRQ:[84,76,88,65,92,90],
 AS:[91,73,87,61,89,84],AD:[91,73,87,61,89,84],ATT:[85,86,93,57,88,88],
};
const traits=[
 ["Pressing in avanti","Linee vicine e recuperi nella metà campo rivale."],
 ["Ampiezza e quinti","Esterni alti e appoggi ravvicinati alla prima punta."],
 ["Corse sulle fasce","Occupa i corridoi esterni e cerca corsa in profondità."],
 ["Costruzione a tre","Allarga i centrali per uscire in cambi di lato."],
 ["Possesso","Passaggi di sostegno e triangoli attorno al pallone."],
 ["Blocco basso e ripartenza","Protegge il centro e accelera dopo il recupero."],
 ["Transizioni rapide","Cambia ritmo quando la fascia si libera."],
 ["Blocco e verticalizzazioni","Si compatta e cerca subito l’attaccante."],
 ["Libertà al trequartista","Tre quarti centrale libero di ricevere tra le linee."],
 ["Rifinitura e due punte","Appoggi a ridosso della punta e tagli dal lato debole."],
];
const realCrests=new Set(["milan","inter","juventus","napoli","roma"]);
const darkInk={fiorentina:"#5c3489",torino:"#7b2c3b",genoa:"#293d73",udinese:"#303134",parma:"#2b4692",bologna:"#293b6c",sassuolo:"#205036",atalanta:"#24325a"};
function patch(slug,code,color){
  if(realCrests.has(slug))return "./football/match/"+slug+".svg";
  const ink=darkInk[slug]??"#193558";
  const stripe=["atalanta","bologna","genoa","sassuolo","udinese"].includes(slug);
  const design=stripe?'<path d="M7 6H14V35l-7-8zM21 6h7v36l-7 5zM35 6h7v22l-7 8z" fill="'+ink+'"/>':
    '<path d="M5 8h38v9H5zM6 38l18 11 18-11v-7L24 42 6 31z" fill="'+ink+'"/>';
  const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 54"><path d="M3 3h42v22L24 51 3 25z" fill="'+color+'" stroke="#e9ddc2" stroke-width="2"/>'+design+
    '<path d="M5 19h38v14H5z" fill="#141b25"/><text x="24" y="29.5" text-anchor="middle" fill="#fff0cb" font-family="monospace" font-size="12" font-weight="bold">'+code+'</text></svg>';
  return "data:image/svg+xml,"+encodeURIComponent(svg);
}
const establishedLooks={
 "Lautaro Martínez":[2,0,2],"Marcus Thuram":[4,0,3],"Nicolò Barella":[1,1,2],
 "Alessandro Bastoni":[1,1,2],"Federico Dimarco":[1,0,3],"Hakan Çalhanoğlu":[2,0,2],
 "Djed Spence":[5,0,3],"Manuel Akanji":[3,0,3],"Yann Bisseck":[4,0,4], "Kenan Yıldız":[1,1,5],
 "Bremer":[4,0,3],"Khéphren Thuram":[4,0,5],"Nick Woltemade":[1,1,1],"Guglielmo Vicario":[1,1,2],
 "Kevin De Bruyne":[0,3,2],"Scott McTominay":[1,1,2],"Vanja Milinković-Savić":[1,1,2],
 "Frank Anguissa":[4,0,4],"Rasmus Højlund":[0,3,3],"David Neres":[4,0,2],"Stanislav Lobotka":[1,1,2],
 "Paulo Dybala":[1,1,2],"Donyell Malen":[4,0,3],"Mile Svilar":[1,0,2],"Manu Koné":[4,0,4],
 "Evan Ndicka":[5,0,3],"Éderson":[3,0,3],"Charles De Ketelaere":[0,1,5],
 "Nico Paz":[1,1,1],"Moise Kean":[5,0,3],"Assane Diao":[4,0,3],"Robert Sánchez":[2,0,2],
 "David de Gea":[1,2,1],"Riccardo Orsolini":[1,1,2],"Matteo Politano":[1,1,2],
 "Duván Zapata":[4,0,4],"Nicolò Zaniolo":[1,0,2],"David Alaba":[3,0,2],"Domenico Berardi":[1,0,2],
};
const standoutCards={
 "Lautaro Martínez":Card.RUN|Card.LONG_SHOT,"Marcus Thuram":Card.RUN|Card.TARGET,
 "Nicolò Barella":Card.PLAYMAKER,"Alessandro Bastoni":Card.INTERCEPT|Card.PLAYMAKER,
 "Hakan Çalhanoğlu":Card.LONG_SHOT|Card.PLAYMAKER,"Francesco Pio Esposito":Card.TARGET,
 "Kenan Yıldız":Card.DRIBBLE,"Bremer":Card.INTERCEPT,"Guglielmo Vicario":Card.REFLEX,
 "Kevin De Bruyne":Card.PLAYMAKER|Card.LONG_SHOT,"Scott McTominay":Card.RUN|Card.LONG_SHOT,
 "Stanislav Lobotka":Card.PLAYMAKER,"Paulo Dybala":Card.DRIBBLE|Card.LONG_SHOT,
 "Mile Svilar":Card.REFLEX,"Donyell Malen":Card.RUN,"Charles De Ketelaere":Card.PLAYMAKER,
 "Nico Paz":Card.DRIBBLE|Card.PLAYMAKER,"Moise Kean":Card.RUN,
 "David de Gea":Card.REFLEX,"Domenico Berardi":Card.DRIBBLE|Card.LONG_SHOT,
 "Duván Zapata":Card.TARGET,"David Alaba":Card.INTERCEPT|Card.PLAYMAKER,
};
const number=(n)=>Math.max(33,Math.min(98,n));
const tier=(value,low,hi)=>value<low?-1:value>hi?1:0;
const hash=name=>Array.from(name).reduce((n,c)=>(Math.imul(n,33)+c.codePointAt(0))>>>0,5381);
function team(index,[slug,label,code,color,kit,formation,style,strength,entries],fictional=false){
  const roster=entries.map(([shirt,name,role,height,weight,bonus],i)=>{
    const rand=hash(name), broad=archetype[role];
    const deviation=fictional?-21:(strength-85)+bonus-(i>10?3:0);
    const ratings=broad.map((base,r)=>number(base+deviation+((rand>>>(r*4))&15)%9-4));
    const heightTier=height==null?((rand>>>11)%3)-1:tier(height,178,186);
    const buildTier=height==null||weight==null?((rand>>>17)%3)-1:tier(weight-(height-100)*.91,-2,7);
    const look=establishedLooks[name]??[rand%6,(rand>>>7)%6,(rand>>>14)%6];
    return {id:2000+index*100+i,number:shirt,name,role,ratings,look,body:[heightTier,buildTier],
      skillMask:fictional?0:(standoutCards[name]??skillMaskFor(name,role,ratings)),
      ...(fictional?{}:{height,weight,...masterPlayerBio(2000+index*100+i,masterRosterSnapshot)}),fictional};
  });
  const [styleLabel,styleNote]=traits[style];
  return {id:code.toLowerCase(),label,code,edition,coach:fictional?"Master League":"Serie A Enilive",
    crest:slug,badge:patch(slug,code,color),color,kit,formation,style,styleLabel,styleNote,starters:[...starting],
    roster,strength,fictional,source:fictional?null:"https://www.legaseriea.it/team/"+slug+"/squad"};
}
const milan=[
 "milan","Milan","MIL","#d74753",0,1,0,62,[
  [1,"Nicolò Vezzi","POR",186,82,0],[3,"Ivano Cerchi","TS",175,66,0],
  [5,"Paolo Ferrandi","DC",191,87,0],[6,"Ruggero Valenti","DC",183,85,0],[2,"Milo Anselmi","TD",176,68,0],
  [8,"Bruno Saldini","CC",180,73,0],[4,"Elia Morandi","MED",186,81,0],[10,"Dario Bellati","CC",174,68,0],
  [11,"Marco Nerli","AS",173,65,0],[9,"Leone Arienti","ATT",193,92,0],[7,"Sandro Fioletti","AD",177,70,0],
  [12,"Arturo Demarchi","POR",188,84,0],[13,"Lorenzo Barvini","DC",189,83,0],[16,"Giacomo Rasti","TD",183,77,0],
  [17,"Edoardo Verdiani","TS",172,68,0],[18,"Davide Corvelli","CC",182,76,0],[19,"Valerio Maroli","TRQ",175,69,0],
  [20,"Francesco Albrizzi","ES",179,71,0],[21,"Stefano Velluti","AD",171,65,0],[22,"Michele Bonardi","ATT",188,84,0],
  [23,"Mattia Viveri","MED",185,83,0],
 ]
];
const rivals=[
 ["inter","Inter","INT","#2c61ca",1,2,1,86,[
  [1,"Josep Martínez","POR",191,78,0],[31,"Yann Bisseck","DC",196,83,0],[25,"Manuel Akanji","DC",190,85,4],
  [95,"Alessandro Bastoni","DC",190,75,7],[32,"Federico Dimarco","ES",175,75,6],[23,"Nicolò Barella","CC",175,68,8],
  [20,"Hakan Çalhanoğlu","MED",178,76,6],[8,"Petar Sučić","CC",183,76,0],[99,"Djed Spence","ED",185,71,0],
  [10,"Lautaro Martínez","ATT",174,72,8],[9,"Marcus Thuram","ATT",192,90,5],[49,"Ivan Provedel","POR",null,null,0],
  [6,"John Stones","DC",188,null,0],[28,"Benjamin Pavard","DC",186,76,0],[30,"Carlos Augusto","ES",184,78,0],
  [7,"Piotr Zieliński","CC",180,76,0],[21,"Curtis Jones","CC",185,null,0],[17,"Andy Diouf","CC",187,82,0],
  [11,"Luis Henrique","ED",181,85,0],[14,"Ange-Yoan Bonny","ATT",189,83,0],[94,"Francesco Pio Esposito","ATT",190,80,0],
 ]],
 ["juventus","Juventus","JUV","#dedbd1",4,1,7,85,[
  [25,"Guglielmo Vicario","POR",194,83,5],[20,"Andrea Cambiaso","TS",182,77,4],[3,"Bremer","DC",null,null,7],
  [26,"Jhon Lucumí","DC",187,84,0],[15,"Pierre Kalulu","TD",null,null,0],[19,"Khéphren Thuram","CC",192,80,5],
  [5,"Manuel Locatelli","MED",null,null,0],[8,"Teun Koopmeiners","CC",184,77,0],[10,"Kenan Yıldız","AS",185,77,8],
  [27,"Nick Woltemade","ATT",198,null,4],[7,"Francisco Conceição","AD",170,64,4],[1,"Kamil Grabara","POR",195,null,0],
  [2,"Zeki Çelik","TD",180,78,0],[4,"Federico Gatti","DC",190,82,0],[32,"Juan Cabal","TS",186,79,0],
  [22,"Weston McKennie","CC",183,84,0],[12,"Douglas Luiz","CC",175,66,0],[29,"Pape Matar Sarr","CC",185,null,0],
  [17,"Kerim Alajbegović","TRQ",186,null,0],[9,"Randal Kolo Muani","ATT",187,73,0],[11,"Edon Zhegrova","AD",181,66,0],
 ]],
 ["napoli","Napoli","NAP","#53bdf0",5,1,6,84,[
  [32,"Vanja Milinković-Savić","POR",202,96,0],[17,"Mathías Olivera","TS",185,78,0],[4,"Alessandro Buongiorno","DC",190,86,5],
  [13,"Amir Rrahmani","DC",192,87,0],[22,"Giovanni Di Lorenzo","TD",null,null,0],[8,"Scott McTominay","CC",193,88,7],
  [68,"Stanislav Lobotka","MED",null,null,5],[11,"Kevin De Bruyne","CC",181,68,9],[7,"David Neres","AS",176,66,5],
  [19,"Rasmus Højlund","ATT",191,86,4],[21,"Matteo Politano","AD",171,67,0],[1,"Alex Meret","POR",190,82,0],
  [5,"Benoît Badiashile","DC",194,null,0],[31,"Sam Beukema","DC",188,77,0],[37,"Leonardo Spinazzola","TS",186,75,0],
  [99,"Frank Anguissa","CC",184,78,5],[6,"Billy Gilmour","CC",170,60,0],[70,"Noa Lang","AS",173,70,0],
  [20,"Lorenzo Lucca","ATT",null,null,0],[23,"Giovane","ATT",183,84,0],[26,"Antonio Vergara","ATT",182,70,0],
 ]],
 ["roma","Roma","ROM","#c84763",6,6,9,85,[
  [99,"Mile Svilar","POR",189,77,7],[5,"Evan Ndicka","DC",192,82,0],[23,"Gianluca Mancini","DC",null,null,4],
  [26,"Leonardo Balerdi","DC",null,null,0],[43,"Wesley","ES",178,73,0],[17,"Manu Koné","CC",185,80,5],
  [4,"Bryan Cristante","MED",186,80,0],[20,"Nahuel Molina","ED",179,70,0],[21,"Paulo Dybala","TRQ",177,75,8],
  [18,"Matías Soulé","TRQ",null,null,5],[14,"Donyell Malen","ATT",null,null,6],[95,"Pierluigi Gollini","POR",194,94,0],
  [3,"Konstantinos Koulierakis","DC",null,null,0],[22,"Mario Hermoso","DC",184,75,0],[2,"Devyne Rensch","TD",181,75,0],
  [7,"Lorenzo Pellegrini","TRQ",186,77,0],[15,"Marten de Roon","CC",186,76,0],[61,"Niccolò Pisilli","CC",null,null,0],
  [86,"Rodrigo Mora","TRQ",168,null,4],[9,"Santiago Castro","ATT",180,80,0],[68,"Antonio Arena","ATT",null,null,0],
 ]],
 ["atalanta","Atalanta","ATA","#3776d2",1,6,2,82,[
  [29,"Marco Carnesecchi","POR",191,83,7],[42,"Giorgio Scalvini","DC",194,76,4],[4,"Isak Hien","DC",191,88,0],
  [3,"Odilon Kossounou","DC",191,79,0],[77,"Davide Zappacosta","ES",182,70,0],[13,"Éderson","CC",183,83,5],
  [19,"Franck Kessié","MED",183,74,5],[16,"Raoul Bellanova","ED",188,82,0],[17,"Charles De Ketelaere","TRQ",192,74,7],
  [10,"Lazar Samardžić","TRQ",184,70,0],[90,"Nikola Krstović","ATT",185,83,5],[57,"Marco Sportiello","POR",null,null,0],
  [31,"Thomas Kristensen","DC",198,85,0],[23,"Sead Kolašinac","DC",183,85,0],[59,"Nicola Zalewski","ES",175,68,0],
  [8,"Mario Pašalić","CC",188,77,0],[70,"Gianluca Gaetano","TRQ",183,71,0],[99,"Eljif Elmas","CC",184,78,0],
  [18,"Giacomo Raspadori","ATT",null,null,0],[7,"Kamaldeen Sulemana","AS",null,null,0],[9,"Gianluca Scamacca","ATT",196,85,0],
 ]],
 ["bologna","Bologna","BOL","#b44866",2,1,0,81,[
  [1,"Łukasz Skorupski","POR",187,90,5],[33,"Juan Miranda","TS",185,76,0],[3,"Arthur Theate","DC",185,79,4],
  [14,"Torbjørn Heggem","DC",192,73,0],[20,"Nadir Zortea","TD",175,70,0],[19,"Lewis Ferguson","CC",null,null,4],
  [6,"Nikola Moro","MED",183,77,0],[10,"Federico Bernardeschi","CC",185,77,0],[28,"Nicolò Cambiaghi","AS",null,null,4],
  [9,"Artem Dovbyk","ATT",189,92,5],[7,"Riccardo Orsolini","AD",null,null,7],[25,"Massimo Pessina","POR",200,85,0],
  [2,"Emil Holm","TD",191,83,0],[16,"Nicolò Casale","DC",191,84,0],[36,"Matteo Darmian","TD",182,70,0],
  [41,"Martin Vitík","DC",193,84,0],[4,"Tommaso Pobega","CC",188,75,0],[17,"Oussama El Azzouzi","CC",189,82,0],
  [21,"Jens Odgaard","TRQ",null,null,0],[11,"Samuel Mbangula","AS",171,64,0],[91,"Roberto Piccoli","ATT",187,78,0],
 ]],
 ["lazio","Lazio","LAZ","#a0d4f4",11,1,4,83,[
  [40,"Edoardo Motta","POR",194,87,0],[17,"Nuno Tavares","TS",183,75,4],[5,"Danilho Doekhi","DC",null,null,0],
  [37,"Josip Šutalo","DC",185,null,0],[77,"Adam Marušić","TD",null,null,0],[16,"Davide Frattesi","CC",178,74,5],
  [6,"Nicolò Rovella","MED",179,66,5],[24,"Kenneth Taylor","CC",null,null,0],[10,"Mattia Zaccagni","AS",null,null,7],
  [9,"Andrea Pinamonti","ATT",null,null,4],[11,"Gustav Isaksen","AD",181,68,5],[35,"Christos Mandas","POR",189,83,0],
  [2,"Diogo Leite","DC",null,null,0],[3,"Luca Pellegrini","TS",178,72,0],[29,"Manuel Lazzari","TD",174,67,0],
  [7,"Fisayo Dele-Bashiru","CC",176,70,0],[32,"Danilo Cataldi","CC",180,70,0],[21,"Reda Belahyane","CC",169,53,0],
  [80,"Albert Guðmundsson","TRQ",177,80,0],[22,"Matteo Cancellieri","AD",null,null,0],[14,"Tijjani Noslin","ATT",180,75,0],
 ]],
 ["fiorentina","Fiorentina","FIO","#b471e3",8,1,8,80,[
  [43,"David de Gea","POR",192,76,8],[65,"Fabiano Parisi","TS",null,null,0],[3,"Radu Drăgușin","DC",191,85,4],
  [5,"Marin Pongračić","DC",190,95,0],[2,"Dodô","TD",166,68,0],[28,"Pedro Gonçalves","CC",null,null,6],
  [44,"Nicolò Fagioli","MED",null,null,5],[27,"Cher Ndour","CC",190,82,0],[29,"Wilfried Gnonto","AS",172,65,4],
  [23,"Beto","ATT",194,88,0],[30,"Franco Mastantuono","AD",178,74,5],[53,"Oliver Christensen","POR",190,82,0],
  [6,"Luca Ranieri","DC",187,73,0],[17,"João Mário","TD",178,66,0],[20,"Álex Jiménez","TD",177,73,0],
  [4,"Marco Brescianini","CC",188,80,0],[14,"Arthur Atta","CC",189,77,0],[42,"Christ Inao Oulaï","CC",null,null,0],
  [25,"Alieu Njie","AS",171,60,0],[32,"Mateo Pellegrino","ATT",193,85,0],[70,"Federico Croci","ATT",null,null,0],
 ]],
 ["como","Como","COM","#4f9ddc",9,1,4,85,[
  [97,"Robert Sánchez","POR",197,null,6],[3,"Álex Valle","TS",178,72,0],[4,"Jacobo Ramón","DC",195,80,0],
  [99,"Trevoh Chalobah","DC",192,null,5],[27,"Yan Couto","TD",168,null,0],[8,"Maxence Caqueret","CC",174,63,4],
  [5,"Máximo Perrone","MED",177,68,0],[10,"Nico Paz","CC",186,74,8],[11,"Assane Diao","AS",185,80,5],
  [90,"Moise Kean","ATT",183,67,7],[17,"Jesús Rodríguez","AD",185,68,0],[1,"Jean Butez","POR",188,70,0],
  [2,"Marc-Oliver Kempf","DC",186,87,0],[13,"Alberto Dossena","DC",195,85,0],[28,"Ivan Smolčić","TD",181,78,0],
  [53,"Willy Kambwala","DC",192,null,0],[7,"Lucas da Cunha","CC",174,66,0],[21,"Samuele Ricci","CC",181,76,4],
  [20,"Martin Baturina","CC",172,68,0],[9,"Tasos Douvikas","ATT",186,76,0],[42,"Jayden Addai","AD",175,74,0],
 ]],
 ["torino","Torino","TOR","#ad4a51",6,7,5,79,[
  [20,"Lucas Perri","POR",null,null,5],[13,"Ricardo Rodríguez","DC",182,83,0],[23,"Saúl Coco","DC",187,86,0],
  [44,"Ardian Ismajli","DC",185,76,0],[29,"Niccolò Fortini","ES",185,null,0],[45,"Rafik Belghali","ED",186,73,0],
  [22,"Cesare Casadei","CC",null,null,4],[8,"Rolando Mandragora","MED",null,null,4],[7,"Zakaria Aboukhlal","TRQ",180,70,0],
  [10,"Nikola Vlašić","ATT",179,79,6],[18,"Giovanni Simeone","ATT",180,70,4],[81,"Franco Israel","POR",190,82,0],
  [2,"Nathan Patterson","TD",183,null,0],[3,"Cristiano Biraghi","TS",null,null,0],[5,"Eray Cömert","DC",null,null,0],
  [15,"Pietro Comuzzo","DC",185,75,0],[6,"Emirhan Ilkhan","CC",175,67,0],[21,"Daniel Bragança","CC",null,null,0],
  [66,"Gvidas Gineitis","CC",187,79,0],[19,"Ché Adams","ATT",175,70,0],[91,"Duván Zapata","ATT",189,88,3],
 ]],
 ["genoa","Genoa","GEN","#aa5366",2,1,5,78,[
  [1,"Justin Bijlow","POR",null,null,4],[2,"Mario Mitaj","TS",180,null,0],[22,"Johan Vásquez","DC",184,78,5],
  [5,"Leo Østigård","DC",182,81,0],[3,"Kingsley Ehizibue","TD",189,78,0],[4,"Alexsandro Amorim","CC",177,68,0],
  [32,"Morten Frendrup","MED",178,63,6],[97,"Djibril Sow","CC",183,null,0],[92,"Stephan El Shaarawy","AS",178,72,4],
  [29,"Lorenzo Colombo","ATT",186,74,4],[9,"Vitinha","AD",178,74,0],[39,"Daniele Sommariva","POR",185,76,0],
  [16,"Cody Drameh","TD",181,null,0],[20,"Stefano Sabelli","TD",null,null,0],[27,"Alessandro Marcandalli","DC",195,80,0],
  [34,"Sebastian Otoa","DC",188,75,0],[25,"Hamed Traoré","CC",184,77,4],[77,"Mikael Ellertsson","CC",182,74,0],
  [8,"Tommaso Baldanzi","TRQ",176,63,0],[10,"Junior Messias","AD",174,70,0],[18,"Milutin Osmajić","ATT",186,null,0],
 ]],
 ["parma","Parma","PAR","#f1cd50",10,1,6,77,[
  [40,"Edoardo Corvi","POR",187,77,0],[14,"Emanuele Valeri","TS",180,78,0],[34,"Diego Carlos","DC",186,79,0],
  [37,"Mariano Troilo","DC",191,86,0],[15,"Enrico Delprato","TD",183,76,4],[10,"Adrián Bernabé","CC",170,66,6],
  [16,"Mandela Keita","MED",180,78,5],[80,"Giovanni Fabbian","CC",186,75,5],[7,"Ousmane Diallo","AS",null,null,0],
  [19,"El Bilal Touré","ATT",185,77,5],[11,"Pontus Almqvist","AD",183,67,0],[30,"Giovanni Daffara","POR",184,68,0],
  [3,"Abdoulaye Ndiaye","DC",185,75,0],[5,"Lautaro Valenti","DC",188,80,0],[27,"Sascha Britschgi","TD",182,78,0],
  [29,"Franco Carboni","TS",190,83,0],[4,"Vincent Sierro","CC",null,null,0],[41,"Hans Nicolussi Caviglia","CC",180,76,0],
  [8,"Benjamin Cremaschi","CC",180,75,0],[20,"Matija Frigan","ATT",185,77,0],[25,"Thomás De Martis","ATT",185,null,0],
 ]],
 ["udinese","Udinese","UDI","#d9d4c8",4,2,7,78,[
  [40,"Maduka Okoye","POR",197,94,5],[5,"David Alaba","DC",null,null,7],[28,"Oumar Solet","DC",192,88,6],
  [13,"Nicolò Bertola","DC",185,79,0],[11,"Hassane Kamara","ES",168,67,0],[4,"Sandi Lovrić","CC",180,70,0],
  [8,"Jesper Karlström","MED",185,81,4],[32,"Jurgen Ekkelenkamp","CC",188,83,0],[23,"Mërgim Vojvoda","ED",187,78,0],
  [9,"Keinan Davis","ATT",191,82,5],[10,"Nicolò Zaniolo","ATT",190,79,5],[41,"Bartosz Mrozek","POR",194,null,0],
  [14,"James Abankwah","DC",182,79,0],[59,"Alessandro Zanoli","TD",188,74,0],[27,"Christian Kabasele","DC",187,84,0],
  [77,"Enzo Ebosse","TS",null,null,0],[6,"Oier Zarraga","CC",175,76,0],[24,"Jakub Piotrowski","CC",188,79,0],
  [30,"Giorgi Chakvetadze","TRQ",null,null,0],[7,"Idrissa Gueye","AD",174,66,0],[15,"Vakoun Bayo","ATT",184,72,0],
 ]],
 ["sassuolo","Sassuolo","SAS","#4ea96e",16,1,3,77,[
  [49,"Arijanet Murić","POR",198,81,4],[3,"Josh Doig","TS",189,71,0],[21,"Jay Idzes","DC",184,82,0],
  [15,"Duje Ćaleta-Car","DC",193,null,0],[20,"Ignace Van der Brempt","TD",187,76,0],[42,"Kristian Thorstvedt","CC",189,84,4],
  [11,"Daniel Boloca","MED",188,80,0],[90,"Ismaël Koné","CC",188,76,0],[45,"Armand Laurienté","AS",171,59,6],
  [94,"Sebastiano Esposito","ATT",186,76,5],[10,"Domenico Berardi","AD",183,72,8],[80,"Stefano Turati","POR",188,84,0],
  [5,"Fali Candé","DC",184,82,0],[6,"Sebastian Walukiewicz","DC",188,80,0],[16,"Fedde Leysen","DC",null,null,0],
  [33,"Rafel Obrador","TS",null,null,0],[8,"Andrea Ghion","CC",174,null,0],[18,"Nemanja Matić","CC",194,85,3],
  [35,"Luca Lipani","CC",185,65,0],[25,"Benjamín Domínguez","AS",172,68,0],[9,"Kieron Bowie","ATT",190,null,0],
 ]],
];
export const masterClubs=[team(0,milan,true),...rivals.map((data,i)=>team(i+1,data))];
export function masterPlayer(id){
  if(!Number.isInteger(id)||id<2000)return undefined;
  return masterClubs[Math.floor((id-2000)/100)]?.roster[id%100];
}
export function masterKits(home,away){
  const a=home.kit,b=away.kit;
  const clash=a===b||[[0,6,17],[1,2,9,13,14],[3,4,7,12,18],[5,11]].some(g=>g.includes(a)&&g.includes(b));
  return [a,clash?([3,4,5,7,10,11,12,18].includes(a)?8:7):b];
}
