import { collectionEntries } from "./collections/index.js";

const rooms = [
  [
    "Ragno",
    "Aracnide: produce seta e si sposta sulle superfici.",
    "Arrampicati e tendi la seta: il moscerino intrappolato diventa un bozzolo. Raggiungilo con il ragno per raccoglierlo; dopo un momento arriverà un altro moscerino. Nessun timer o punteggio.",
    "Stick sinistro / WASD: muoviti, in su risali o afferra la tela, in giù staccati. Stick destro / frecce / Mira touch: punta. Premi R1 / C / Filo per lanciare come in Spider vs Fly, L1 / Z / Salto per saltare. Rilascia per poter premere di nuovo. Options / Esc: pausa.",
  ],
  [
    "Cavalletta",
    "Le zampe posteriori immagazzinano energia per il salto.",
    "Una cinciallegra pattuglia il terrario. Usa il salto e le piattaforme per distanziarla.",
    "Stick sinistro / WASD: cammina, in aria ruota. Tira lo stick destro nella direzione opposta al salto, poi rilascialo al centro per saltare. Tieni R2 / E / Basso al rilascio della levetta per saltare con metà della forza; rilascia R2 per tornare al salto normale. Da ogni superficie puoi saltare in un arco esterno di 160°, con 10° di margine per lato. Più lo inclini, più salti lontano: la carica si legge nelle zampe raccolte, senza mirino. Tastiera: frecce, tieni la direzione opposta e rilascia; touch: trascina il pad Tira / Rilascia e solleva il dito.",
  ],
  [
    "Scarabeo stercorario",
    "Trasporta materia rotolandola.",
    "Due scarabei, una palla a testa. Segui entrambi gli anelli dell’otto e spingi la tua palla al traguardo prima del rivale.",
    "Levetta sinistra / WASD: cammina e spingi a contatto. Tieni R2 / E / Frena mentre spingi per rallentare la palla.",
  ],
  [
    "Insetto stecco",
    "Il mimetismo riduce la visibilità.",
    "Allineati ai rami e fermati per mimetizzarti. Le zampe si muovono solo quando cammini.",
    "Levetta sinistra / WASD: cammina. Levetta destra / frecce / pad Orienta: ruota verso la direzione indicata. Rilascia per fermarti.",
  ],
  [
    "Mosca",
    "Le mosche governano il volo con due ali e puliscono spesso zampe e antenne.",
    "Prendi quota con L2 e dosando R2 raccogli le zampe; rilascialo in discesa per frenare prima di toccare terra.",
    "Levetta sinistra / WASD: spostamento. Levetta destra su e giù / ↑ e ↓ / pad Quota: sali o scendi. Premi L2 / Q / Ali per decollare o chiudere le ali. Dosa R2 / E / Zampe per ritirarle, rilascia per distenderle. Tieni R1 / C / Target per rallentare: mira col destro / frecce / pad Quota e rilascia per agganciare il moscerino vicino al mirino. Il triangolo rosso indica il bersaglio: fugge più velocemente, hai un lieve aiuto di inseguimento. Premi e rilascia R1 senza mirare per togliere il lock.",
  ],
  [
    "Rasbora",
    "Piccolo ciprinide d’acqua dolce, nuota con movimenti della coda e delle pinne.",
    "Esplora l’acquario e raccogli il cibo che affonda tra le piante.",
    "Levetta sinistra / WASD: nuota. Levetta destra / frecce / Orienta touch: ruota il pesce. Tieni R2 / E / Spinta per accelerare, rilascia per rallentare gradualmente. Nei cambi di verso il pesce fa un rollio automatico per tenere il dorso in alto.",
  ],
  [
    "Gerride",
    "Si sostiene sulla superficie dell’acqua e si dà la spinta con le zampe.",
    "Pattina tra sassi e giunchi. Alterna remate e scivolate e lascia che i cerchi si allarghino nella pozza.",
    "Levetta sinistra / WASD / touch: orientati e pattina. Premi R2 / E / Remata per una spinta, poi lascia scorrere.",
  ],
  [
    "Paguro",
    "Usa conchiglie vuote per proteggere il suo addome.",
    "Esplora una pozza di marea. Col guscio leggero passi tra le rocce, con quello pesante resisti meglio alla corrente.",
    "Levetta sinistra / WASD / touch: cammina. Avvicinati a un guscio e premi R2 / E / Cambia guscio per scambiarlo con il tuo.",
  ],
  [
    "Onisco",
    "Un piccolo crostaceo terrestre. In questa vasca è del tipo che si chiude a palla.",
    "Cammina sotto un vaso rovesciato. Chiuditi sul pendio di corteccia e prova a sfruttare lo slancio.",
    "Levetta sinistra in orizzontale / A e D / touch: muoviti. Tieni R2 / E / Appallottolati per chiuderti e rotolare, rilascia per camminare.",
  ],
  [
    "Chiocciola",
    "Si sposta con il piede muscolare e si ancora alla superficie.",
    "In un muretto umido, allunga la testa fino all’altro bordo. Quando fa presa, trascina il guscio oltre la fessura.",
    "Levetta sinistra in orizzontale / A e D / touch: cammina. Vicino al bordo tieni R2 / E / Allunga. Quando la testa si schiarisce, rilascia per tirare il guscio.",
  ],
  [
    "Libellula",
    "Due paia di ali le permettono di fermarsi in aria e cambiare direzione.",
    "Resta sospesa sopra le canne, scatta di lato e rallenta prima di sfiorare l’acqua.",
    "Levetta sinistra / WASD / touch: vola. Rilascia per restare sospesa. Premi R2 / E / Scatto per uno scatto nella direzione di volo.",
  ],
  [
    "Rana",
    "Si dà la spinta con le zampe posteriori.",
    "Salta tra le foglie galleggianti. L’ombra resta sulla superficie, mentre la rana sale e poi ricade.",
    "Levetta sinistra / WASD / touch: muoviti e scegli la direzione. Tieni R2 / E / Carica salto, poi rilascia per saltare.",
  ],
  [
    "Geco",
    "Le dita aderiscono alle superfici e si staccano durante ogni passo.",
    "Attraversa il vetro e osserva le zampe che si posano una alla volta. Se scivoli sulla condensa, aggrappati.",
    "Levetta sinistra / WASD / touch: cammina. Tieni R2 / E / Presa per piantare tutte e quattro le zampe e recuperare aderenza.",
  ],
  [
    "Lombrico",
    "Avanza contraendo e allungando i segmenti del corpo.",
    "Sotto terra, prova a tenere ferma un’estremità mentre allunghi l’altra, poi inverti. Puoi muovere anche entrambe insieme.",
    "Levetta sinistra / WASD / touch SX: estremità chiara. Levetta destra / frecce / touch DX: estremità verde. Ogni comando muove solo il proprio lato.",
  ],
  [
    "Polpo piccolo",
    "Il corpo morbido gli permette di passare attraverso aperture strette.",
    "Esplora una tana tra le rocce. Un braccio entra per primo nella fessura, poi lo segue il corpo.",
    "Levetta sinistra / WASD / touch: nuota. Vicino alla fessura tieni R2 / E / Infilati e muoviti verso l’apertura.",
  ],
  [
    "Farfalla",
    "In questa scena il volo alterna battiti d’ala e planate.",
    "Vola tra i rovi. Due battiti ti ridanno quota, poi puoi planare o entrare nella corrente ascendente che muove foglie e pulviscolo.",
    "Levetta sinistra / WASD / touch: orienta la planata; in alto la allunghi, in basso scendi. Premi R2 / E / Battiti per due battiti d’ala.",
  ],
  [
    "Bruco",
    "Si sposta tra rami e foglie e ne rosicchia la lamina.",
    "Gli estremi alleggeriti si sollevano e possono raggiungere altre foglie. Rodere vicino alla base indebolisce la struttura e può spezzarla.",
    "Stick sinistro / WASD / touch: scorri sulla foglia e sali o scendi sullo stelo. Premi R2 / E / Mordi in qualsiasi punto della foglia.",
  ],
  ["Pipistrello", "Un piccolo pipistrello esplora un grande sottotetto buio.", "L’eco svela per un istante travi e minuscole zanzare. Avvicinati a quelle che hai appena rivelato per catturarle.", "Stick sinistro / WASD / touch: vola. Stick destro / frecce / Mira: orienta. Carica e rilascia R2 / E / Eco; più pressione dà più portata."],
  ["Termite", "Un labirinto che cambia mentre la colonia lo attraversa.", "Scava, porta via terra e depositala altrove. Osserva le compagne cambiare percorso.", "Stick sinistro / WASD / touch: cammina. Stick destro / frecce / Scegli: indica dove lavorare. Premi R2 / E / Scava o L2 / Q / Deposita."],
  ["Medusa", "La forma del corpo cambia durante la nuotata.", "Contrai e riapri la campana per muoverti a impulsi. Lascia che la corrente ti porti tra una spinta e l’altra.", "R2 / E / Contrai: dosa la contrazione, poi rilascia. Stick sinistro / WASD / touch: guida la deriva."],
  ["Mantide", "Sui rami, immobilità e movimento hanno effetti diversi.", "Segui l’oscillazione del rovo e avvicinati senza allertare le mosche.", "Stick sinistro in orizzontale / A e D / touch: avanza. Tieni R2 / E / Passo lento per muoverti con cautela."],
  ["Stella marina", "Cinque braccia e appigli sparsi sul fondo.", "Spostati tra i sassi cambiando braccio di presa, anziché trascinarti in linea retta.", "Stick destro / frecce / Braccio: scegli un braccio. Stick sinistro / WASD / touch: sposta il peso. Premi R2 / E / Aggancia quando il bersaglio si illumina."],
  ["Anemone", "Una corona fissa su una roccia esposta alla corrente.", "Inclina i tentacoli e aprili per intercettare quello che passa, senza spostare il corpo.", "Stick destro / frecce / Corona: inclina i tentacoli. R2 / E / Apri: dosa l’apertura."],
  ["Girino", "Il nuoto nasce dal ritmo della coda.", "Un ritmo alternato dà slancio. Ripeti un colpo sullo stesso lato, tornando al centro, per cambiare direzione.", "Stick sinistro in orizzontale / A e D / touch: alterna i colpi. Una direzione tenuta ferma non nuota da sola."],
  ["Pesce arciere", "Una vasca con foglie sopra il pelo dell’acqua.", "Dosa un getto per far cadere una foglia e guarda dove la corrente la porta.", "Stick sinistro / WASD / touch: nuota. Stick destro / frecce / Mira: orienta in alto. Carica e rilascia R2 / E / Getto."],
  ["Vongola", "L’acqua limpida alterna il passo a ondate di sabbia.", "Apri le valve quando l’acqua è limpida, richiudile per schermare la sabbia.", "R2 / E / Valve: regola l’apertura. Su touch, più in alto premi, più si apre."],
  ["Millepiedi", "Le zampe lavorano a ondate lungo il corpo e le ultime restano in presa quando il millepiedi si solleva.", "Esplora il sottobosco in entrambe le direzioni. Alza il corpo per raggiungere rami e foglie; appoggiati e segui le vie più in alto.", "Levetta sinistra / WASD / touch: cammina e orienta la parte sollevata. Dosa R2 / E / Solleva per alzare gradualmente fino a quasi quattro quinti del corpo. Rilascia vicino a un appoggio per salirci."],
  [
    "Reef Ambush",
    "Una creatura immaginaria con un braccio articolato e una pinza, in un piccolo fondale.",
    "Allunga il braccio fuori dalla tana e fissalo dove vuoi. Avvicinati a pesci e granchi, poi afferra: la creatura si ritira nella tana.",
    "Levetta sinistra / A e D / touch: sposta la base. Levetta destra / frecce / Braccio: allunga e orienta. R1 / C / Fissa: blocca i segmenti. R2 / E / Afferra: scatta.",
  ],

  ["Ragno palombaro", "Sott’acqua usa una campana d’aria trattenuta dalla seta.", "Fai scorta d’aria in superficie: la bolla ti spinge verso l’alto. Dosala sotto la foglia per gonfiare la campana; altrove l’aria sale e si disperde.", "Stick sinistro / WASD / touch: nuota. Sfiora la superficie per caricare aria. Tieni R2 / E / Aria per dosare il rilascio."],
  ["Granchio decoratore", "Un fondale di pietre, alghe e conchiglie che puoi colpire, sollevare o caricare sul dorso.", "Il peso rallenta sulla sabbia e stabilizza in corrente. Prova a colpire lo stesso guscio sulla roccia e sulla sabbia: risuona diversamente.", "Stick sinistro / WASD / touch: cammina. R2 / E / Colpetto: carica e rilascia il colpo. L2 / Q / Sposta: tieni per sollevare, rilascia per posare. R1 / C / Dorso: carica sul dorso o scarica."],
  ["Planaria", "Un verme piatto che scivola tra sassi e sedimento.", "In questo esperimento la divisione è istantanea: scivola su due percorsi separati e riavvicina i due corpi per riunirli.", "Stick sinistro / WASD / SX: guida il primo corpo. Stick destro / frecce / DX: guida il secondo. R2 / E / Dividi / Riunisci."],
  ["Idra", "Un’idra immaginaria con una corona da anemone: alterna le prese e filtra quello che passa.", "Attraversa i rami e gli steli, poi apri la bocca e osserva le particelle che entrano nella corrente.", "Levetta sinistra / WASD / touch: allunga l’estremità libera. R1 / C / Presa per scambiare appoggio. Tieni R2 / E / Aspira per aprire la bocca e attirare le particelle vicine."],
  ["La pozza delle maree", "Mix: Paguro + Granchio decoratore.", "Scegli un guscio stretto per passare nella fessura, poi usa un peso per resistere alla corrente. Scaricalo per tornare indietro.", "Stick sinistro / WASD / touch: cammina. L2 / Q / Prendi: tieni per portare un oggetto, rilascia per posarlo. R1 / C / Fissa: scambia il guscio vicino o fissa/scarica la zavorra. R2 / E / Colpetto: carica e rilascia il colpo."],
  ["La stanza al buio", "Mix: Pipistrello + Mosca.", "Rivela la mosca col sonar e avvicinati per catturarla. Ora controlli la preda: chiudi le ali per cadere fuori dal cono del pipistrello.", "Stick sinistro / WASD / touch: vola. Da pipistrello, stick destro / frecce / Mira e carica e rilascia R2 / E / Eco. Da mosca, R1 / C / Ali per chiuderle o riaprirle."],
  ["Pulce", "Un minuscolo esapode fra granelli di terra e rugiada.", "Appenditi ai sirfidi, risali sul dorso e salta verso gli uccelli. Più in alto trovi altri uccelli, senza un soffitto che fermi lo slancio.", "Levetta sinistra / WASD / touch: muoviti; in su risali sul dorso. Tieni R2 / E / Scatto e rilascia per saltare. R1 / C / Aggrappati: afferra una zampa, un sirfide o un uccello; premi di nuovo per lasciarti cadere."],
  ["Larva luminosa", "Una volta di roccia con fili luminosi sospesi nel buio.", "Abbassa un filo per deviare e catturare un moscerino. Puoi tirarlo verso l’alto o liberarlo.", "Stick sinistro orizzontale / A e D / touch: scegli il filo. R2 / E / Cala, L2 / Q / Ritira. R1 / C / Libera."],
  ["Rotifero", "In una goccia, due corone di ciglia muovono l’acqua.", "In acqua libera, usa le due spinte per avanzare o ruotare. Da ancorato, dosale per far vorticare le particelle attorno allo stelo.", "L2 / Q / Ciglia SX e R2 / E / Ciglia DX: dosa le due spinte. R1 / C / Ancora: agganciati alla punta di uno stelo o staccati."],
  ["Ragno saltatore", "Un piccolo ragno fra ripiani a diverse altezze e profondità.", "Leggi ombre e prospettiva per valutare la distanza. Rallenta, raccogli le zampe e lanciati: non c’è un indicatore di atterraggio.", "Stick sinistro / WASD / touch: cammina. Stick destro / frecce / Mira: orienta. Carica R2 / E / Balzo e rilascia per saltare."],
  ...collectionEntries.map(({specimen}) => specimen),
];

const roomKinds = [0, 1, 4, 5, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 29, 31, 32, 33, 34, 36, 37, 38, 39, 40, 44, 46, 47, 49, 50, 51,
  ...collectionEntries.map(({id}) => id),
];

// Keep room IDs and their original data so an archived prototype can be restored.
// The marine glow room is now Microcosmo; retain its source for the shared scenery.
const archivedKinds = new Set([5, 11, 13, 15, 16, 17, 18, 19, 20, 21, 24, 25, 26, 27, 29, 31, 33, 37, 38, 39, 40, 44, 46, 49, 50, 51, 134, 144]);
const activeRooms = roomKinds.flatMap((id, index) =>
  archivedKinds.has(id) ? [] : [{id, specimen: rooms[index]}],
);
export const specimenKinds = activeRooms.map(({id}) => id);
export const specimens = activeRooms.map(({specimen}) => specimen);
