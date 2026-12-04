import type { HabitatKey } from "./lab-map";

export type LabCatalogHabitat=HabitatKey|"teatro";
type LabCatalogTitle = { title:string;habitat:LabCatalogHabitat };
type LandHabitat = "prato"|"suolo"|"montagna"|"grotta";
type CatalogHabitat = Exclude<LabCatalogHabitat,LandHabitat>|"terra";
export type LabCatalogSection={key:CatalogHabitat|"calcio"|"motori"|"atletica";label:string;indices:number[]};

const land:ReadonlySet<HabitatKey> = new Set(["prato","suolo","montagna","grotta"]);
const sectionOrder:readonly CatalogHabitat[]=["terra","stagno","acqua","notte","micro","teatro"];
const nameOrder=new Intl.Collator("it", {sensitivity:"base"});

/** Group screen cards while leaving the underlying title and map-pin indices unchanged. */
export function groupLabCatalog(titles:readonly LabCatalogTitle[],labels:Record<HabitatKey,string>):LabCatalogSection[] {
  const groups:LabCatalogSection[]=sectionOrder.flatMap(key=>{
    const indices=titles.flatMap(({habitat},i)=>(key==="terra"?habitat!=="teatro"&&land.has(habitat):habitat===key)?[i]:[])
      .sort((a,b)=>nameOrder.compare(titles[a].title,titles[b].title));
    return indices.length?[{key,label:key==="terra"?"Terra":key==="teatro"?"Teatro":labels[key],indices}]:[];
  });
  return [...groups,{key:"calcio",label:"Calcio",indices:[titles.length]},
    {key:"motori",label:"Motori",indices:[titles.length+1]},
    {key:"atletica",label:"Atletica",indices:[titles.length+2]}];
}

type CatalogDirection = "left"|"right"|"up"|"down";

/** Navigate the rendered rows, including incomplete last rows before a heading. */
export function moveLabSection(selection:number,direction:CatalogDirection,sections:readonly (readonly number[])[],columns:number) {
  const size=Math.max(1,Math.floor(columns)||1);
  const rows=sections.flatMap(indices=>Array.from({length:Math.ceil(indices.length/size)},
    (_,index)=>indices.slice(index*size,index*size+size)));
  const row=rows.findIndex(indices=>indices.includes(selection));
  if(row<0) return rows[0]?.[0]??selection;
  const col=rows[row].indexOf(selection);
  if(direction==="left")
    return rows[row][col-1]??rows[row-1]?.at(-1)??selection;
  if(direction==="right")
    return rows[row][col+1]??rows[row+1]?.[0]??selection;
  const neighbor=rows[row+(direction==="up"?-1:1)];
  return neighbor?.[Math.min(col,neighbor.length-1)]??selection;
}
