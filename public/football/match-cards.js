// Wire protocol for the match engine. These bits must match its SkillCard mask.
export const Card=Object.freeze({
  DRIBBLE:1, LONG_SHOT:2, INTERCEPT:4, PLAYMAKER:8, RUN:16, TARGET:32, REFLEX:64,
});
const {DRIBBLE,LONG_SHOT,INTERCEPT,PLAYMAKER,RUN,TARGET,REFLEX}=Card;
const cards=[
  {bit:DRIBBLE,icon:"◆",label:"Dribblomane",detail:"Tiene la palla vicina e cerca l’uno contro uno."},
  {bit:LONG_SHOT,icon:"✦",label:"Tiro da fuori",detail:"Cerca e colpisce meglio dalla distanza."},
  {bit:INTERCEPT,icon:"▣",label:"Anticipo",detail:"Reagisce prima e stringe la marcatura."},
  {bit:PLAYMAKER,icon:"⊕",label:"Regista",detail:"Cerca l’appoggio giusto e organizza la manovra."},
  {bit:RUN,icon:"»",label:"Inserimento",detail:"Attacca lo spazio senza palla."},
  {bit:TARGET,icon:"⬢",label:"Boa",detail:"Protegge palla e offre uno scarico corto."},
  {bit:REFLEX,icon:"✚",label:"Riflessi",detail:"Reagisce più in fretta alle conclusioni."},
].map(Object.freeze);
export const skillCards=mask=>cards.filter(card=>mask&card.bit);

const signatures=new Map(Object.entries({
  "Lionel Messi":DRIBBLE,
  "Diego Armando Maradona":DRIBBLE|PLAYMAKER,
  "Roberto Donadoni":DRIBBLE,
  "Christian Pulisic":DRIBBLE,
  "Paolo Maldini":INTERCEPT,
  "Franco Baresi":INTERCEPT|PLAYMAKER,
  "Alessandro Costacurta":INTERCEPT,
  "Frank Rijkaard":INTERCEPT|PLAYMAKER,
  "Carlo Ancelotti":PLAYMAKER,
  "Ruud Gullit":TARGET|RUN,
  "Marco van Basten":LONG_SHOT|RUN,
  "George Weah":TARGET|DRIBBLE,
  "Oliver Bierhoff":TARGET,
  "Zvonimir Boban":PLAYMAKER,
  "Mike Maignan":REFLEX,
  "Ivan Provedel":REFLEX,
  "Manuel Akanji":INTERCEPT,
  "John Stones":PLAYMAKER,
  "Federico Dimarco":LONG_SHOT,
  "Nicolò Barella":PLAYMAKER|RUN,
  "Marcus Thuram":TARGET|RUN,
  "Lautaro Martínez":RUN,
  "Gonçalo Ramos":RUN,
  "Gerard Piqué":INTERCEPT,
  "Andrés Iniesta":DRIBBLE|PLAYMAKER,
  "Xavi Hernández":PLAYMAKER,
  "Sergio Busquets":INTERCEPT|PLAYMAKER,
  "Carles Puyol":INTERCEPT,
  "David Villa":LONG_SHOT|RUN,
  "Pedro Rodríguez":RUN,
  "Júlio César":REFLEX,
  "Walter Samuel":INTERCEPT,
  "Lúcio Ferreira":INTERCEPT,
  "Esteban Cambiasso":INTERCEPT,
  "Wesley Sneijder":PLAYMAKER|LONG_SHOT,
  "Samuel Eto’o":RUN,
  "Diego Milito":RUN,
  "Dejan Stanković":LONG_SHOT,
  "Keylor Navas":REFLEX,
  "Sergio Ramos":INTERCEPT,
  "Toni Kroos":PLAYMAKER|LONG_SHOT,
  "Luka Modrić":PLAYMAKER,
  "Cristiano Ronaldo":LONG_SHOT|RUN,
  "Karim Benzema":TARGET|PLAYMAKER,
  "Gareth Bale":RUN|LONG_SHOT,
  "Gianluigi Buffon":REFLEX,
  "Leonardo Bonucci":PLAYMAKER,
  "Andrea Barzagli":INTERCEPT,
  "Giorgio Chiellini":INTERCEPT,
  "Andrea Pirlo":PLAYMAKER|LONG_SHOT,
  "Paul Pogba":LONG_SHOT,
  "Arturo Vidal":RUN,
  "Fernando Llorente":TARGET,
  "Claudio Garella":REFLEX,
  "Bruno Giordano":RUN,
  "Ciro Ferrara":INTERCEPT,
  "Francesco Totti":PLAYMAKER|LONG_SHOT,
  "Gabriel Batistuta":LONG_SHOT|TARGET,
  "Marcos Cafu":RUN,
  "Vincenzo Montella":RUN,
}));

export function skillMaskFor(name,role,[pace,strength,shot,defense,technique,vision]){
  const signature=signatures.get(name);
  if(signature!==undefined)return signature;
  // Cards indicate a standout habit, not a second ratings system. Most
  // reserves keep only their ordinary role and ability values.
  if(role==="POR")return defense>=91&&vision>=89?REFLEX:0;
  if(["DC","TD","TS","MED"].includes(role)&&defense>=92&&vision>=89)return INTERCEPT;
  if(["MED","CC","TRQ"].includes(role)&&vision>=94&&technique>=90)return PLAYMAKER;
  if(["TRQ","AS","AD","ES","ED","ATT"].includes(role)&&technique>=93&&pace>=84)return DRIBBLE;
  if(["TRQ","CC","AS","AD","ATT"].includes(role)&&shot>=94&&technique>=88)return LONG_SHOT;
  if(role==="ATT"&&strength>=90&&technique>=84)return TARGET;
  if(["ATT","AS","AD"].includes(role)&&pace>=93&&vision>=87)return RUN;
  return 0;
}
