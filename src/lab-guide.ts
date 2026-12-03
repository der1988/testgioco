import type { HabitatKey } from "./lab-map";

export const habitatLabels: Record<HabitatKey,string> = {
  stagno:"Stagno", acqua:"Costa e fondali", prato:"Prato", suolo:"Suolo e lettiera",
  montagna:"Rocce e muretti", grotta:"Grotta e ripari", notte:"Margine notturno", micro:"Micromondo",
};

const territories: Record<HabitatKey,number[]> = {
  stagno:[11,12,16,17,31,32,37,40,118],
  acqua:[13,20,25,27,29,33,36,38,44],
  prato:[1,5,21,22,26],
  suolo:[4,14,19,24,34,47,144],
  montagna:[15,18,51],
  grotta:[0,49],
  notte:[10,23,46],
  micro:[39,50,134],
};
export const habitatOf = (id:number):HabitatKey => (
  (Object.keys(territories) as HabitatKey[]).find(key=>territories[key].includes(id)) ?? "suolo"
);

type Guide = { title:string; habitat:HabitatKey; goal:string; bio:string; pad:string; alternate:string };
export const fieldGames: Record<string,Guide> = {
  "PARITY OAR":{
    title:"Coleottero rematore", habitat:"stagno",
    goal:"Attraversa lo stagno con due remate indipendenti e raggiungi le increspature lungo il percorso.",
    bio:"Le zampe posteriori di un coleottero nuotatore, reinterpretate come due remi.",
    pad:"Levetta sinistra: zampa sinistra. Levetta destra: zampa destra. Tira indietro per avanzare, spingi avanti per arretrare. Dosa la corsa, torna al centro per recuperare e usa remate diverse per girare.",
    alternate:"Frecce ↑/↓ per la zampa sinistra, I/K per la destra. Su touch, usa le due levette.",
  },
  SHEEPDOG:{
    title:"Cane da pastore", habitat:"prato",
    goal:"Accompagna le pecore nel recinto. Al termine arriva un nuovo gregge, disposto diversamente.",
    bio:"Il modo in cui un cane da pastore orienta un gregge muovendosi intorno al suo margine.",
    pad:"Levetta sinistra o croce direzionale: guida il cane. Premi ✕ per abbaiare. Avvicinati dal lato opposto al recinto per spingere il gregge verso l’entrata.",
    alternate:"Frecce o levetta touch per muoverti. A o Abbaia per abbaiare.",
  },
  GRAVITY:{
    title:"Microcosmo", habitat:"micro",
    goal:"Concentra organismi di misure diverse con un campo virtuale e rilasciali lungo la direzione scelta.",
    bio:"Un giocattolo di fisica ispirato a una goccia al microscopio. Il campo non è una capacità dei batteri reali.",
    pad:"Levetta sinistra per muoverti, destra per mirare. Dosa R2 per attrarre, L2 per respingere. Rilascia R2 per lanciare, a meno che L2 sia ancora premuto. Pressioni uguali si annullano.",
    alternate:"Frecce, I/J/K/O per mirare, A/S per il campo. Su touch, tocca più in alto nei due comandi per aumentare la forza.",
  },
  "ORBITA DI LUCE":{
    title:"Falena · Orbita di luce", habitat:"notte",
    goal:"Guida indirettamente la falena con una lampada e attraversa il giardino fino agli ultimi fiori.",
    bio:"L’orientamento di una falena attorno a una sorgente di luce, reinterpretato come un percorso giocabile.",
    pad:"Levetta sinistra: muovi il nucleo. Tieni R2 per attirare o L2 per respingere la lampada. Rilascia R2 mentre la lampada è in moto per lasciarla scivolare. La falena segue la luce.",
    alternate:"Frecce per muovere, A/S per il campo. Su touch, dosa l’intensità con l’altezza del tocco.",
  },
};

const playStation: Record<number,string> = {
   0:"Levetta sinistra per camminare, risalire il filo o staccarti in giù. Destra per mirare. Premi R1 per tendere il filo e L1 per saltare (anche una seconda volta). Options mette in pausa.",
   1:"Levetta sinistra per camminare o ruotare in aria. Tira la destra all’opposto della direzione voluta e rilasciala al centro per saltare. Tieni R2 al rilascio per dimezzare la spinta.",
   4:"Levetta sinistra per camminare e spingere la palla a contatto. Tieni R2 per frenarla.",
   5:"Levetta sinistra per camminare, destra per orientarti. Rilascia per fermarti.",
  10:"Levetta sinistra per muoverti, destra su/giù per la quota. Premi R2 per aprire o chiudere le ali. Tieni R1 mentre orienti il mirino con la destra e rilascia per agganciare. Premi e rilascia R1 senza mirare per sganciare.",
  11:"Levetta sinistra per nuotare, destra per orientarti. Tieni R2 per accelerare, rilascia per rallentare.",
  12:"Levetta sinistra per orientarti. Premi R2 per una remata, poi lascia scorrere.",
  13:"Levetta sinistra per camminare. Premi R2 vicino a un guscio per scambiarlo.",
  14:"Levetta sinistra in orizzontale per muoverti. Tieni R2 per appallottolarti e rotolare, rilascia per camminare.",
  15:"Levetta sinistra in orizzontale per camminare. A un bordo tieni R2 per allungarti; rilascia quando la testa si schiarisce per tirare il guscio.",
  16:"Levetta sinistra per volare, rilascia per restare sospesa. Premi R2 per scattare.",
  17:"Levetta sinistra per muoverti e scegliere la direzione. Tieni R2 per caricare il salto e rilascia per saltare.",
  18:"Levetta sinistra per camminare. Tieni R2 per piantare le zampe e riprendere aderenza.",
  19:"Levetta sinistra per guidare l’estremità chiara, destra per quella verde.",
  20:"Levetta sinistra per nuotare. Tieni R2 e muoviti verso la fessura per infilarti.",
  21:"Levetta sinistra per orientare la planata: su per allungarla, giù per scendere. Premi R2 per due battiti d’ala.",
  22:"Levetta sinistra per muoverti sulla foglia e sullo stelo. Premi R2 per mordere.",
  23:"Levetta sinistra per volare, destra per orientarti. Carica e rilascia R2 per l’eco: più pressione dà più portata.",
  24:"Levetta sinistra per camminare, destra per scegliere dove lavorare. Premi R2 per scavare o L2 per depositare.",
  25:"Levetta sinistra per guidare la deriva. Dosa R2 per contrarre la campana e rilascia per la spinta.",
  26:"Levetta sinistra in orizzontale per avanzare. Tieni R2 per muoverti con cautela.",
  27:"Levetta destra per scegliere il braccio, sinistra per trasferire il peso. Premi R2 quando vedi un appiglio illuminato.",
  29:"Levetta destra per inclinare i tentacoli. Dosa R2 per aprire la corona.",
  31:"Alterna la levetta sinistra a destra e sinistra per nuotare. Tenerla ferma non produce una nuova remata.",
  32:"Levetta sinistra per nuotare, destra per mirare. Carica e rilascia R2 per il getto.",
  33:"Dosa R2 per aprire o chiudere le valve.",
  34:"Levetta sinistra per camminare. Tieni R2 per sollevare soltanto la parte davanti e guidala con la stessa levetta. Rilascia per appoggiarla.",
  36:"Levetta sinistra per spostare la base, destra per allungare e orientare il braccio. Premi R1 per fissare i segmenti, R2 per afferrare.",
  37:"Levetta sinistra per nuotare. Sfiora la superficie per caricare aria; tieni R2 per dosarne il rilascio.",
  38:"Levetta sinistra per camminare. Carica e rilascia R2 per colpire. Tieni L2 per sollevare e rilascia per posare. Premi R1 per caricare o scaricare dal dorso.",
  39:"Levetta sinistra per il primo corpo, destra per il secondo. Premi R2 per dividerti o ricongiungerti.",
  40:"Levetta sinistra per allungare l’estremità libera. Premi R2 presso un appoggio per scambiare la presa.",
  44:"Levetta sinistra per camminare. Tieni L2 per portare un oggetto e rilascia per posarlo. Premi R1 per guscio o zavorra; carica e rilascia R2 per colpire.",
  46:"Levetta sinistra per volare. Col pipistrello mira con la destra, carica e rilascia R2 per l’eco. Con la mosca premi R1 per aprire o chiudere le ali.",
  47:"Levetta sinistra per muoverti. Tieni R2 per caricare e rilascia per scattare via dalla superficie.",
  49:"Levetta sinistra in orizzontale per scegliere il filo. R2 per calarlo, L2 per ritirarlo. Premi R1 per liberare il moscerino.",
  50:"Dosa L2 per le ciglia sinistre e R2 per le destre. Premi R1 vicino a uno stelo per ancorarti o staccarti.",
  51:"Levetta sinistra per camminare, destra per orientare il balzo. Carica R2 e rilascia per saltare.",
 118:"Levetta sinistra per volare. Dosa R2 per raccogliere le zampe e rilascia prima del contatto per riaprirle e frenare. Dalla foglia vai in su per ripartire.",
 134:"Levetta sinistra per muovere il vortice. Dosa R2 per farlo ruotare più in fretta.",
 144:"Levetta sinistra in orizzontale per inclinare la coppa sotto la pioggia.",
};
export function habitatPadGuide(id:number, fallback:string) {
  return playStation[id] ?? fallback;
}
