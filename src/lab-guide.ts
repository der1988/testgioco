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
  micro:[39,50],
};
export const habitatOf = (id:number):HabitatKey => (
  (Object.keys(territories) as HabitatKey[]).find(key=>territories[key].includes(id)) ?? "suolo"
);

type Guide = { title:string; habitat:HabitatKey; goal:string; bio:string; pad:string; alternate:string };
export const puppetGuide:Omit<Guide,"habitat"> = {
  title:"Burattino",
  goal:"Fai due passi, saluta o prova a spingere la pallina sul palco. Non c’è un numero da eseguire.",
  bio:"Una marionetta di legno appesa a un bilancino. I fili tirano quando si tendono; quando si allentano, è il peso a far ricadere gli arti.",
  pad:"Sinistra: sposta e alza o abbassa il bilancino. Destra: oscilla a sinistra/destra per alternare le ginocchia, su/giù per inclinare il busto. L2 e R2 tirano i polsi, uno per lato.",
  alternate:"Frecce per il bilancino, I/J/K/O per la bascula e il busto, S e A per i polsi. Su touch: due levette e due grilletti a pressione.",
};
export const jugglerGuide:Omit<Guide,"habitat"> = {
  title:"Giocoliere",
  goal:"Prendi una pallina, accompagnala verso il basso e rilanciala. Quando hai trovato il gesto, prova con due o tre.",
  bio:"Le palline ereditano il movimento delle mani: una spinta corta produce un arco basso, uno slancio più deciso le porta più in alto.",
  pad:"Una levetta per mano. Abbassa la mano e risali per lanciare; intercetta la pallina mentre scende. ✕ aggiunge una pallina, fino a tre.",
  alternate:"Frecce per la mano sinistra, I/J/K/O per la destra, A per aggiungere una pallina. Su touch: due levette e + Pallina.",
};
export const workshopToyGuides:Record<string,Omit<Guide,"habitat">> = {
  "BIKE BALANCE":{
    title:"Bici da fermo",
    goal:"Trova l’equilibrio quasi da fermo, poi prova a tenere la ruota lungo il bordo del marciapiede.",
    bio:"A passo d’uomo, sterzo e peso del ciclista devono correggersi a vicenda. Basta un colpo di pedale per cambiare l’appoggio.",
    pad:"Sinistra: sterza. Destra: sposta il peso. R2: pedala. L2: frena.",
    alternate:"Frecce per sterzare, J/O per spostare il peso, A per pedalare, S per frenare.",
  },
  "OFFICE SKATER":{
    title:"Pattinatore da ufficio",
    goal:"Spingiti tra le scrivanie con le scarpe, poi prova ad attraversare la stanza su una sedia che gira.",
    bio:"La spinta da un solo lato ruota la sedia. Se non spingi, la sedia continua a scorrere e le rotelle si raddrizzano.",
    pad:"Sinistra: orienta la spinta dei piedi. L2 / R2: scarpa sinistra / destra. Lascia i grilletti per scivolare.",
    alternate:"Frecce per orientare la spinta, S / A per le due scarpe.",
  },
  POTTER:{
    title:"Ceramista",
    goal:"Centra l’argilla, stringila e accompagnala verso l’alto. Non c’è un vaso da finire.",
    bio:"Sul tornio la pressione delle due mani stringe la parete e sposta argilla, mentre toccare solo da un lato può farla oscillare.",
    pad:"Una levetta per mano. R2: dosa la velocità del tornio. L2: inumidisci le mani. □: argilla nuova.",
    alternate:"Frecce e I/J/K/O per le mani, A per il tornio, S per inumidire, D per ricominciare.",
  },
};
export const fieldGames: Record<string,Guide> = {
  BLACKBIRD:{
    title:"Merlo", habitat:"suolo",
    goal:"Attraversa la strada tra i due alberi, becca le briciole e schiva le auto. Le briciole raccolte ricompaiono.",
    bio:"A terra il merlo alterna saltelli e corsa. In aria lo guidi separatamente dalle zampe.",
    pad:"Levetta sinistra: saltella e orientati. Dosa R2 per scattare in avanti: più lo premi, più corri. Levetta destra: vola. Rilasciala vicino a un ramo per posarti.",
    alternate:"Frecce per i saltelli, A tenuto per correre, I/J/K/O per volare. Su touch: due levette e Corri.",
  },
  FLOCK:{
    title:"Stormo", habitat:"prato",
    goal:"Raduna gli uccelli sopra il mare al tramonto. Vira tra le nuvole: lo stormo si allunga, si stringe e cambia forma.",
    bio:"Come nelle nuvole di storni: ogni uccello tiene la distanza, si allinea e si avvicina ai suoi vicini.",
    pad:"Levetta sinistra: guida, scendi fino a posarti sul mare e spingi in su per ripartire. Levetta destra su/giù: allontanati o avvicinati. Premi ✕ per radunare lo stormo; premi di nuovo per scioglierlo.",
    alternate:"Frecce per guidare, I/K per la profondità, A per radunare o sciogliere. Su touch: due levette e Stormo.",
  },
  "PARITY OAR":{
    title:"Coleottero rematore", habitat:"stagno",
    goal:"Attraversa lo stagno con due remate indipendenti e raggiungi le increspature lungo il percorso.",
    bio:"Le zampe posteriori di un coleottero nuotatore, reinterpretate come due remi.",
    pad:"Levetta sinistra: zampa sinistra. Levetta destra: zampa destra. Tira indietro per avanzare, spingi avanti per arretrare. Dosa la corsa, torna al centro per recuperare e usa remate diverse per girare.",
    alternate:"Frecce ↑/↓ per la zampa sinistra, I/K per la destra. Su touch, usa le due levette.",
  },
  SHEEPDOG:{
    title:"Cane pastore", habitat:"prato",
    goal:"Accompagna le pecore nel recinto. Se arriva il lupo nero, avvicinati e abbaia per farlo scappare.",
    bio:"Il modo in cui un cane da pastore orienta un gregge muovendosi intorno al suo margine.",
    pad:"Levetta sinistra: guida il cane. ✕ abbaia. Tieni R2 per guardare il recinto: sinistra/destra gli gira attorno, su/giù avvicina o allontana.",
    alternate:"Frecce o levetta touch per muoverti. A / Abbaia: abbaia. Tieni S / Tieni recinto: blocca lo sguardo sul recinto.",
  },
  GRAVITY:{
    title:"Microcosmo", habitat:"micro",
    goal:"Raccogli i puntini luminosi in orbita. Lanciali sopra il pelo dell’acqua e guarda la scia e gli schizzi quando ricadono. Nessun punteggio.",
    bio:"Una scena marina ispirata alla bioluminescenza, con un campo virtuale attorno al nucleo.",
    pad:"Levetta sinistra per muovere il nucleo, destra per mirare. Dosa R2 per attirare i puntini in orbita e rilascialo per lanciarli. Dosa L2 per respingerli.",
    alternate:"Frecce per muovere il nucleo, I/J/K/O per mirare, A/S per il campo. Su touch, tocca più in alto nei due comandi per aumentare la forza.",
  },
};
