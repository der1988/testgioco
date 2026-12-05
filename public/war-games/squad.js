export const soldiers=Object.freeze([
  Object.freeze({id:"riva",name:"Riva",role:"Raffica",gear:"Mitra",description:"Raffiche brevi e continue. Buono per tenere a bada più sentinelle.",portrait:0,cadence:.18,power:1,range:105,speed:83,color:"#ffdc87",mode:"burst"}),
  Object.freeze({id:"neri",name:"Neri",role:"Onda d’urto",gear:"Bazooka",description:"Un colpo lento che colpisce anche le sentinelle vicine al punto d’impatto.",portrait:1,cadence:1.04,power:2,range:137,speed:75,color:"#ffa86c",mode:"blast"}),
  Object.freeze({id:"sola",name:"Sola",role:"Precisione",gear:"Fucile di precisione",description:"Un singolo tiro rapido e preciso, con la portata più lunga.",portrait:2,cadence:.61,power:2,range:205,speed:81,color:"#b9e8ff",mode:"precision"}),
  Object.freeze({id:"leo",name:"Leo",role:"Ricognizione",gear:"Impulso",description:"Si muove più in fretta e usa impulsi a corto raggio.",portrait:4,cadence:.31,power:1,range:77,speed:105,color:"#a6f7cb",mode:"pulse"}),
]);
const roster=new Map(soldiers.map(p=>[p.id,p]));
export const defaultSquad=Object.freeze(["riva","neri","sola"]);
export function checkSquad(ids){
  return Array.isArray(ids)&&ids.length===3&&new Set(ids).size===3&&ids.every(id=>roster.has(id));
}
export function soldierFor(id){return roster.get(id);}
