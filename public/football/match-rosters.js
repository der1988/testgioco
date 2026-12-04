// Historic squad and current-season opponent; ratings and sprite appearance are original Lab tuning.
const players=(rows,side)=>rows.map(([number,name,role,ratings,look],i)=>({
  id:side*100+i,number,name,role,ratings,look,
}));
export const clubs=[
  {
    label:"Milan", edition:"1988/89", coach:"Arrigo Sacchi", crest:"milan", color:"#e34f55", formation:0,
    source:"https://www.acmilan.com/it/archivio-rosa/prima-squadra-maschile/rosa-milan-1988",
    starters:[0,1,2,3,4,5,6,7,8,9,10],
    roster:players([
      [1,"Giovanni Galli","POR",[54,82,52,89,71,91],[1,1,2]],
      [3,"Paolo Maldini","TS",[88,83,70,95,88,92],[1,1,5]],
      [6,"Franco Baresi","DC",[84,78,73,99,89,99],[1,2,2]],
      [5,"Alessandro Costacurta","DC",[75,84,66,91,78,92],[1,1,1]],
      [2,"Mauro Tassotti","TD",[83,79,64,88,79,92],[2,1,2]],
      [7,"Roberto Donadoni","ES",[89,73,79,67,95,90],[1,0,3]],
      [8,"Frank Rijkaard","CC",[84,94,83,94,92,95],[3,0,1]],
      [11,"Carlo Ancelotti","CC",[69,86,86,86,91,97],[2,0,3]],
      [4,"Angelo Colombo","ED",[86,79,73,83,81,91],[1,1,5]],
      [10,"Ruud Gullit","ATT",[91,97,96,79,95,94],[4,0,5]],
      [9,"Marco van Basten","ATT",[87,85,98,53,98,97],[0,2,1]],
      [12,"Giulio Nuciari","POR",[49,78,55,78,67,81],[2,1,2]],
      [13,"Filippo Galli","DC",[75,86,67,88,76,87],[1,1,4]],
      [14,"Alberico Evani","ES",[83,71,83,71,88,86],[1,0,2]],
      [15,"Roberto Mussi","TD",[86,78,65,84,78,84],[2,0,1]],
      [16,"Daniele Massaro","ATT",[86,84,89,61,86,89],[1,2,3]],
      [17,"Stefano Borgonovo","ATT",[81,78,88,59,86,85],[1,2,2]],
      [18,"Pietro Paolo Virdis","ATT",[82,80,89,56,89,89],[2,0,5]],
    ],0),
  },
  {
    label:"Inter", edition:"2026/27", coach:"Cristian Chivu", crest:"inter", color:"#77a8ff", formation:2,
    source:"https://www.inter.it/en/news/lineups-official-inter-genoa-serie-a-2026-27",
    starters:[0,1,2,3,4,5,6,7,8,9,10],
    roster:players([
      [49,"Ivan Provedel","POR",[53,82,57,88,73,87],[0,2,1]],
      [30,"Carlos Augusto","DC",[85,85,79,83,82,84],[2,0,2]],
      [25,"Manuel Akanji","DC",[88,88,73,88,80,89],[3,0,1]],
      [31,"Yann Bisseck","DC",[86,91,74,85,78,83],[4,0,2]],
      [32,"Federico Dimarco","ES",[85,75,92,79,90,90],[0,0,4]],
      [21,"Curtis Jones","CC",[80,78,79,75,87,86],[3,0,3]],
      [8,"Petar Sučić","CC",[77,79,79,80,87,87],[0,2,2]],
      [23,"Nicolò Barella","CC",[87,75,84,81,92,94],[1,1,1]],
      [17,"Andy Diouf","ED",[86,83,81,75,83,82],[4,0,5]],
      [9,"Marcus Thuram","ATT",[93,91,87,57,87,86],[4,0,2]],
      [10,"Lautaro Martínez","ATT",[85,83,93,61,92,94],[2,0,1]],
      [12,"Raffaele Di Gennaro","POR",[50,77,52,76,65,78],[1,1,2]],
      [28,"Benjamin Pavard","DC",[79,83,81,88,85,92],[0,1,3]],
      [6,"John Stones","DC",[74,83,70,90,87,94],[0,2,2]],
      [7,"Piotr Zieliński","CC",[77,70,87,66,91,91],[0,3,1]],
      [22,"Henrikh Mkhitaryan","CC",[74,68,82,74,91,94],[1,0,3]],
      [94,"Pio Esposito","ATT",[79,88,88,55,81,82],[1,2,1]],
      [99,"Djed Spence","ED",[92,79,72,78,83,82],[4,0,5]],
      [5,"Aleksandar Stanković","CC",[74,81,83,83,84,83],[0,2,2]],
      [11,"Luis Henrique","ED",[92,77,80,64,86,81],[3,0,3]],
    ],1),
  },
];
export const roles=["Velocità","Forza","Potenza tiro","Difesa","Tecnica","Intelligenza"];
export const formations=[
  {name:"4-4-2",lines:[4,4,2]},
  {name:"4-3-3",lines:[4,3,3]},
  {name:"3-5-2",lines:[3,5,2]},
  {name:"4-2-3-1",lines:[4,2,3,1]},
];
export const clubPlayer=(id)=>clubs[id>=100?1:0].roster.find(p=>p.id===id);
