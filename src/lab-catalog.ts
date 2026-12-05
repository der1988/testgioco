export type LabCatalogKey = "animali" | "calcio" | "atletica" | "motori" | "beach-volley" | "altro" | "war-games";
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
    {key:"beach-volley",label:"Beach Volley",indices:[titles.length+4]},
    {key:"motori",label:"Motori",indices:[titles.length+1]},
    {key:"war-games",label:"War Games",indices:[titles.length+5]},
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

export type LabRowKey="natura"|"speciali"|"altro";
export type LabCatalogRow={key:LabRowKey;label:string;indices:number[]};

/** The cartridge drawer is three unwrapped rails, not a responsive card grid. */
export function groupLabRows(sections:readonly LabCatalogSection[]):LabCatalogRow[] {
  const games=(...keys:LabCatalogKey[])=>keys.flatMap(key=>sections.find(section=>section.key===key)?.indices??[]);
  return [
    {key:"natura",label:"Animali, insetti e organismi",indices:games("animali")},
    {key:"speciali",label:"Calcio, Atletica, Beach Volley, Motori e War Games",indices:games("calcio","atletica","beach-volley","motori","war-games")},
    {key:"altro",label:"Altro",indices:games("altro")},
  ];
}

/** Stepping vertically through a short rail remembers the column of the longer one. */
export function moveLabRail(
  index:number,direction:CatalogDirection,rows:readonly LabCatalogRow[],preferred?:number,
):{index:number;column:number}{
  const nonempty=rows.filter(row=>row.indices.length);
  const at=nonempty.findIndex(row=>row.indices.includes(index));
  if(at<0)return {index:nonempty[0]?.indices[0]??index,column:0};
  const items=nonempty[at].indices,col=items.indexOf(index);
  if(direction==="left"||direction==="right"){
    const column=Math.max(0,Math.min(items.length-1,col+(direction==="left"?-1:1)));
    return {index:items[column],column};
  }
  const neighbor=nonempty[at+(direction==="up"?-1:1)];
  const column=preferred??col;
  return {index:neighbor?.indices[Math.min(column,neighbor.indices.length-1)]??index,column};
}
