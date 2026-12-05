export const beachSkills=[
  {short:"BAT",name:"Battuta"},
  {short:"RIC",name:"Ricezione"},
  {short:"ALZ",name:"Alzata"},
  {short:"ATT",name:"Attacco"},
  {short:"MUR",name:"Muro"},
  {short:"DIF",name:"Difesa"},
];
const specialties=[
  [7,-7,-5,9,10,-8],    // blocco e attacco
  [-5,9,8,-4,-10,10],   // difesa e costruzione
];

// The game uses a single shared movement model. These illustrative scout
// ratings give the fictional doubles identities, not gameplay modifiers.
export function beachProfile(nation,index){
  const name=nation.players[index];
  const hash=Array.from(name).reduce((h,ch)=>Math.imul(h^ch.codePointAt(0),16777619)>>>0,2166136261);
  const base=72+(nation.rating-78)*.68;
  return specialties[index].map((bias,i)=>{
    const jitter=(hash>>>(i*5))%9-4;
    return Math.max(50,Math.min(99,Math.round(base+bias+jitter)));
  });
}
