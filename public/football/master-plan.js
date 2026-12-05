export const masterStyles=Object.freeze([
  ["Equilibrato","Una via di mezzo fra appoggi corti, profondità e copertura."],
  ["Contropiede","Dopo il recupero, punte e ali scattano negli spazi. Gli appoggi sono più distanti."],
  ["Gegenpressing","Alla perdita, il compagno libero più adatto aggredisce la palla e il reparto si stringe."],
  ["Tiki-taka","Due appoggi vicini al pallone, triangoli corti e una punta che viene incontro."],
  ["Difesa decisa","Quando non hai palla, proteggi il centro e tieni più uomini dietro."],
]);
export const defensiveLines=Object.freeze([[-1,"Bassa"],[0,"Media"],[1,"Alta"]]);
export const mentalities=Object.freeze([[-1,"Difesa"],[0,"Equilibrata"],[1,"Attacco"]]);
const levels=new Set([-1,0,1]);
export const normalizeMasterPlan=input=>({
  style:Number.isInteger(input?.style)&&input.style>=0&&input.style<masterStyles.length?input.style:0,
  line:levels.has(input?.line)?input.line:0,
  intent:levels.has(input?.intent)?input.intent:0,
});
export const equalMasterPlan=(a,b)=>a.style===b.style&&a.line===b.line&&a.intent===b.intent;
