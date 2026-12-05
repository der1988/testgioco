/** Shared six-axis scouting chart. Values and labels come from each game's model. */
const defaults=[
 {short:"VEL",name:"Velocità"}, {short:"FOR",name:"Forza"}, {short:"TIR",name:"Tiro"},
 {short:"DIF",name:"Difesa"}, {short:"TEC",name:"Tecnica"}, {short:"INT",name:"Intelligenza"},
];
const escape=s=>String(s??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
const number=(n)=>Number.isFinite(n)?Math.min(100,Math.max(0,Math.round(n))):0;
export function meanSkills(rows){
  const valid=Array.isArray(rows)?rows.filter(row=>Array.isArray(row)&&row.length>=6):[];
  return Array.from({length:6},(_,i)=>valid.length?Math.round(valid.reduce((sum,row)=>sum+number(row[i]),0)/valid.length):0);
}
export function skillHex(values,{color="#efc68b",labels=defaults,title="Profilo abilità",compact=false}={}){
  const data=Array.from({length:6},(_,i)=>number(values?.[i]));
  const axes=defaults.map((fallback,i)=>{
    const label=labels?.[i];
    return typeof label==="string"?{short:label,name:label}
      :{short:label?.short??fallback.short,name:label?.name??fallback.name};
  });
  const ink=/^#[0-9a-f]{6}$/i.test(color)?color:"#efc68b";
  const accessible=escape(title+" · "+axes.map(({name},i)=>name+" "+data[i]+"/100").join(", "));
  const [w,h,cx,cy,r]=compact?[100,92,50,45,33]:[148,126,74,60,44];
  const local=(radius,i)=>{
    const a=Math.PI*i/3;
    return [(cx+radius*Math.sin(a)).toFixed(2),(cy-radius*Math.cos(a)).toFixed(2)];
  };
  const path=g=>Array.from({length:6},(_,i)=>local(g(i),i).join(",")).join(" ");
  const guide=[.25,.5,.75,1].map(k=>'<polygon points="'+path(()=>r*k)+'" fill="none" stroke="#e8e4d8" stroke-opacity="'+(k===1?".47":".16")+'" stroke-width=".75"/>').join("");
  const spokes=axes.map((_,i)=>'<path d="M'+cx+' '+cy+'L'+local(r,i).join(" ")+'" fill="none" stroke="#e8e4d8" stroke-opacity=".20" stroke-width=".65"/>').join("");
  const tags=axes.map((label,i)=>{
    const [x,y]=local(r*(compact?1.26:1.28),i);
    const text=escape(label.short);
    return '<text x="'+x+'" y="'+(Number(y)+(compact?2.35:2.55))+'" fill="#fff0d6" font-size="'+(compact?6.25:7.8)+'" text-anchor="middle" font-weight="700">'+text+'</text>';
  }).join("");
  const markers=data.map((n,i)=>{
    const [x,y]=local(r*n*.01,i);
    return '<circle cx="'+x+'" cy="'+y+'" r="'+(compact?1.45:1.9)+'" fill="'+ink+'" stroke="#2d2632" stroke-width=".55"/>';
  }).join("");
  return '<svg class="skill-hex'+(compact?' skill-hex-compact':'')+'" viewBox="0 0 '+w+' '+h+'" width="'+w+'" height="'+h+'" role="img" aria-label="'+accessible+'" xmlns="http://www.w3.org/2000/svg"><title>'+accessible+'</title>'+
    '<polygon points="'+path(()=>r)+'" fill="#141725" fill-opacity=".29"/>'+guide+spokes+
    '<polygon points="'+path(i=>r*data[i]*.01)+'" fill="'+ink+'" fill-opacity=".32" stroke="'+ink+'" stroke-width="'+(compact?1.5:2)+'" stroke-linejoin="round"/>'+markers+tags+'</svg>';
}
