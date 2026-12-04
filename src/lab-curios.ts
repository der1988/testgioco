export const labCurioSize = { width: 28, height: 24 } as const;

export const labCurios = [
  { id: "waste-in-space", label: "Waste in Space", lines: [
    "Casco del reparto rifiuti orbitali.",
    "Il bullone è tornato tre volte. Il proprietario ancora no.",
  ] },
  { id: "wings-of-heroes", label: "Wings of Heroes", lines: [
    "Aereo scuola in miniatura. L’elica gira davvero.",
    "Primo esercizio: decollare senza spostare tutte le provette.",
  ] },
  { id: "trigono", label: "Trigono", lines: [
    "Targhetta del prototipo Trigono, non ancora pubblicato.",
    "Tre lati. Sui test del quarto il fascicolo tace.",
  ] },
  { id: "banana-meter", label: "Bananometro", lines: [
    "Taratura automatica della curvatura delle banane.",
    "Le banane troppo dritte vengono rimandate al reparto idee.",
  ] },
  { id: "gravity-inverter", label: "Invertigravità", lines: [
    "Interruttore della gravità, per uso da banco.",
    "L’ultima volta è caduto il soffitto. Da allora la levetta è piccola.",
  ] },
  { id: "sleeping-sample", label: "Campione dormiente", lines: [
    "Campione A-17. Il punto luminoso è il battito, non un tasto.",
    "L’esperimento è in corso. Il soggetto sostiene di no.",
  ] },
] as const;

export type LabCurioId = (typeof labCurios)[number]["id"];
type Paint = CanvasRenderingContext2D;

function box(g: Paint, x: number, y: number, w: number, h: number, ink: string) {
  g.fillStyle = ink;
  g.fillRect(Math.round(x), Math.round(y), w, h);
}
const pixel = (g: Paint, x: number, y: number, ink: string) => box(g, x, y, 1, 1, ink);
function line(g: Paint, x: number, y: number, toX: number, toY: number, ink: string) {
  const count = Math.max(1, Math.ceil(Math.max(Math.abs(toX - x), Math.abs(toY - y))));
  for (let i = 0; i <= count; i++) pixel(g, x + (toX - x) * i / count, y + (toY - y) * i / count, ink);
}
function disk(g: Paint, x: number, y: number, rx: number, ry: number, ink: string) {
  for (let row = -ry; row <= ry; row++) {
    const half = Math.floor(rx * Math.sqrt(1 - (row / ry) ** 2));
    box(g, x - half, y + row, half * 2 + 1, 1, ink);
  }
}
function stamp(g: Paint, x: number, y: number, rows: readonly string[], palette: Record<string, string>) {
  rows.forEach((row, j) => [...row].forEach((key, i) => {
    if (palette[key]) pixel(g, x + i, y + j, palette[key]);
  }));
}
function shade(g: Paint, width = 22) {
  g.globalAlpha = .23;
  disk(g, 14, 21, Math.round(width / 2), 2, "#101c1b");
  g.globalAlpha = 1;
}
const metal = { dark: "#3d4944", edge: "#637165", light: "#abb1a0", brass: "#bb9560" };

function waste(g: Paint, t: number) {
  shade(g);
  box(g, 4, 17, 18, 5, "#3d4540");
  box(g, 4, 17, 18, 2, "#6d7566");
  box(g, 6, 20, 14, 1, "#7f7660");
  disk(g, 12, 11, 6, 7, "#344b48");
  disk(g, 12, 11, 5, 6, "#d0b988");
  disk(g, 13, 10, 4, 4, "#526b68");
  box(g, 11, 7, 5, 1, "#a9c5ae");
  box(g, 10, 8, 2, 1, "#e5d7a4");
  pixel(g, 16, 11, "#8ca99c");
  box(g, 9, 14, 7, 2, "#7f6953");
  box(g, 7, 10, 2, 3, "#e1c895");
  box(g, 9, 17, 7, 1, "#c7a375");
  line(g, 19, 17, 22, 8, "#7d9082");
  const debrisX = 22 + Math.round(Math.sin(t * 1.7)), debrisY = 7 + Math.round(Math.cos(t * 1.7));
  stamp(g, debrisX - 2, debrisY - 2, ["..SS", ".ASL", "AAS.", "AA.."], { A: "#a66e54", S: "#d3bc89", L: "#eee2b9" });
  stamp(g, 2, 6, [".o.", "obo", ".o."], { o: "#8c9782", b: "#484f49" });
}

function wings(g: Paint, t: number) {
  shade(g);
  box(g, 6, 20, 15, 2, "#57594c");
  box(g, 7, 19, 13, 1, "#9d8a62");
  line(g, 12, 19, 14, 14, "#a49673");
  // A deliberately toy-like profile: broad wooden wing and a chunky tail.
  stamp(g, 3, 5, [
    "..OOO..........",
    "..OLEO.........",
    "...OLEO.....AS.",
    ".OOLLEEEOO.ALS.",
    "OLLLALLLLEESSL.",
    ".OEEEOOLLEEEEO.",
    "......OLLEEO....",
    ".....OLLEE......",
    ".....OOEO.......",
    ".....OEO........",
    "......O.........",
  ], { O: "#443b37", L: "#d79055", E: "#a35f48", A: "#e7b075", S: "#a6bab0" });
  box(g, 16, 12, 6, 2, "#986448");
  box(g, 16, 11, 5, 1, "#e4ad70");
  pixel(g, 22, 11, "#dfd4aa");
  const flap = Math.floor(t * 8) % 3;
  if (flap === 1) line(g, 20, 9, 25, 13, "#a2b3a5");
  else if (flap === 2) line(g, 20, 13, 25, 9, "#a2b3a5");
  else line(g, 23, 8, 23, 15, "#99aaa0");
  box(g, 22, 11, 2, 1, "#dac794");
}

function trigono(g: Paint, t: number) {
  shade(g, 18);
  box(g, 9, 19, 12, 3, "#5c5b4b");
  box(g, 10, 18, 10, 1, "#9a906b");
  stamp(g, 4, 3, [
    "........B........",
    ".......BLB.......",
    ".......LBL.......",
    "......LLKLL......",
    "......LTKTL......",
    ".....LLTTTLL.....",
    ".....LTPTTTL.....",
    "....LLTTPPTLL....",
    "....LTTTTTTTL....",
    "...LLTTTTTTTLL...",
    "...LTTTTTTTTTL...",
    "..BLTTTTTTTTTLB..",
    "..BLLLLLLLLLLLB..",
    ".BBBBBBBBBBBBBBB.",
  ], { B: "#58493e", L: "#ba9d65", K: "#627d74", T: "#6d9388", P: "#9cb59c" });
  // An archive tag, not a purported Trigono mechanic or logo.
  stamp(g, 17, 12, [".BBB.", "BLLLB", "BLLBB", "BLBB.", "BBB.."], { B: "#6e644f", L: "#decb94" });
  if (Math.cos(t * 3.2) > 0) pixel(g, 12, 14, "#e5d4a3");
}

function banana(g: Paint, t: number) {
  shade(g);
  box(g, 4, 6, 19, 14, metal.dark);
  box(g, 4, 6, 19, 2, metal.edge);
  box(g, 6, 8, 15, 8, "#86958a");
  box(g, 7, 9, 13, 6, "#50665d");
  box(g, 6, 17, 15, 2, "#756452");
  stamp(g, 7, 8, ["........PE.", ".......PYE.", ".P....PYEB.", ".PYYYYYEB..", "..EEEEBB...", "...BBB....."], {
    P: "#e9c66e", Y: "#d8aa4d", E: "#b7834a", B: "#765640",
  });
  box(g, 8, 20, 3, 1, "#888773");
  box(g, 16, 20, 3, 1, "#888773");
  disk(g, 21, 7, 4, 4, "#b5aa83");
  disk(g, 21, 7, 3, 3, "#ddd0a3");
  const q = -1.6 + Math.sin(t * 1.7) * .7;
  line(g, 21, 7, 21 + Math.cos(q) * 2.4, 7 + Math.sin(q) * 2.4, "#83624b");
  pixel(g, 8, 17, "#d1b56c");
  pixel(g, 10, 17, "#97a283");
}

function inverter(g: Paint, t: number) {
  shade(g);
  box(g, 4, 17, 20, 4, "#3d5150");
  box(g, 4, 17, 20, 1, "#838f77");
  box(g, 5, 7, 3, 10, "#66776d");
  box(g, 20, 7, 3, 10, "#66776d");
  box(g, 5, 6, 18, 2, "#7f8e7b");
  box(g, 8, 7, 12, 1, "#aeb291");
  pixel(g, 6, 8, "#b7ba92");
  pixel(g, 21, 8, "#b7ba92");
  const ballY = 12 + Math.round(Math.sin(t * 1.8) * 2);
  disk(g, 14, ballY, 3, 3, "#617f6c");
  disk(g, 14, ballY, 2, 2, "#a2b894");
  pixel(g, 13, ballY - 1, "#d9d4a2");
  stamp(g, 3, 11, [".r.", "rrr", ".r.", ".r."], { r: "#c9926d" });
  stamp(g, 23, 9, [".b.", ".b.", "bbb", ".b."], { b: "#99b89f" });
  box(g, 12, 19, 4, 1, "#b49a65");
}

function sample(g: Paint, t: number) {
  shade(g, 19);
  box(g, 6, 19, 16, 2, "#5c5d4b");
  stamp(g, 7, 5, [
    "...AAAAAA...",
    "..AGGGGGGA..",
    ".AG......GA.",
    ".G........G.",
    ".G........G.",
    ".G........G.",
    ".G........G.",
    ".G........G.",
    ".G........G.",
    ".G........G.",
    ".G........G.",
    ".AG......GA.",
    "..AGGGGGGA..",
    "...AAAAAA...",
  ], { A: "#91a095", G: "#6d887f" });
  box(g, 10, 4, 8, 2, "#a3845d");
  box(g, 10, 4, 8, 1, "#c3a778");
  box(g, 10, 15, 8, 2, "#657753");
  const breath = Math.round(Math.sin(t * 1.2) * 1);
  disk(g, 14, 13 - breath, 4, 3, "#7f9b6b");
  box(g, 11, 11 - breath, 4, 1, "#9eaf7c");
  pixel(g, 14, 13 - breath, "#4d614c");
  pixel(g, 16, 13 - breath, "#4d614c");
  if (Math.sin(t * 2.3) > -.5) pixel(g, 16, 15, "#d0c680");
  if (Math.floor(t * 2) % 4 < 3)
    stamp(g, 19, 5, ["ZZZ", ".Z.", "ZZZ"], { Z: "#d1cda8" });
}

const artists: Record<LabCurioId, (g: Paint, t: number) => void> = {
  "waste-in-space": waste,
  "wings-of-heroes": wings,
  trigono,
  "banana-meter": banana,
  "gravity-inverter": inverter,
  "sleeping-sample": sample,
};

/** Paint an authored transparent 28×24 pixel sprite; scale its canvas with CSS. */
export function drawLabCurio(canvas: HTMLCanvasElement, id: string, time = 0) {
  const g = canvas.getContext("2d");
  if (!g) return;
  if (canvas.width !== labCurioSize.width) canvas.width = labCurioSize.width;
  if (canvas.height !== labCurioSize.height) canvas.height = labCurioSize.height;
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, canvas.width, canvas.height);
  if (!Object.hasOwn(artists, id)) return;
  g.save();
  artists[id as LabCurioId](g, Number.isFinite(time) ? time : 0);
  g.restore();
}
