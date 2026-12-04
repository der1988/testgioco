export type LabCatalogKey = "animali" | "calcio" | "atletica" | "motori" | "altro";
type LabCatalogTitle = { title:string; other?:boolean };
export type LabCatalogSection={key:LabCatalogKey;label:string;indices:number[]};

const nameOrder=new Intl.Collator("it", {sensitivity:"base"});

/** Sections of the physical workshop. The landmark indices stay stable. */
export function groupLabCatalog(titles:readonly LabCatalogTitle[]):LabCatalogSection[] {
  const games=(other:boolean)=>titles.flatMap((entry,i)=>Boolean(entry.other)===other?[i]:[])
    .sort((a,b)=>nameOrder.compare(titles[a].title,titles[b].title));
  const animals=games(false), extra=games(true);
  return [
    ...(animals.length?[{key:"animali" as const,label:"Animali e organismi",indices:animals}]:[]),
    {key:"calcio",label:"Calcio",indices:[titles.length]},
    {key:"atletica",label:"Atletica",indices:[titles.length+2]},
    {key:"motori",label:"Motori",indices:[titles.length+1]},
    ...(extra.length?[{key:"altro" as const,label:"Altro",indices:extra}]:[]),
  ];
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
