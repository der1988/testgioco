# Stadio: build di Football Game per il Lab

Stadio avvia il codice C di Football Game tramite WebAssembly e Raylib. La fisica,
le collisioni con la porta, l’IA, i controlli in possesso e il rendering usano i
moduli originali. Nel Lab ci sono solo l’adattatore, quattro modalità e i file
compilati necessari all’esecuzione, non il repository sorgente di Football Game.

Per ricompilare serve l’archivio sorgente di Football Game, l’SDK Emscripten
4.0.19 e Raylib 5.5. Attiva l’SDK, poi dalla cartella del Lab esegui:

```sh
make -C /path/to/raylib/src PLATFORM=PLATFORM_WEB GRAPHICS=GRAPHICS_API_OPENGL_ES3
bash tools/football-web/build.sh /path/to/footballgame /path/to/raylib
npm run build
```

Lo Stadio riusa il motore del gioco originale:

- **Allenamento libero** parte da cinque rossi contro due blu, più i portieri,
  a difficoltà Facile. Accetta squadre asimmetriche e modifica la difficoltà
  della sola squadra blu.
- **Attack** ha sette tappe (5 contro 1, 4 contro 1, 4 contro 2, 3 contro 1,
  3 contro 2, 2 contro 2, 1 contro 2), con portieri. Un gol passa alla tappa
  seguente; palla persa o trenta secondi scaduti fanno ripartire la stessa
  tappa. Le formazioni sono in `football_lab_attack.c`.
- **Amichevole** usa il mondo nativo 11 contro 11 in modalità Match.
  In Formazioni si scelgono la difficoltà e la durata di ogni tempo
  (1, 2, 3, 5, 8 o 10 minuti; predefinito 3), oltre a undici, modulo e
  tattica. `match-rosters.js` contiene le dieci squadre selezionabili.
  I valori sono di gioco: agiscono sull'inerzia, sulle capacità di corsa,
  di contrasto, di controllo e sulla risposta dei singoli calciatori.
  Altezza e corporatura del Lab cambiano silhouette, inerzia e ingombro:
  a parità di velocità, un giocatore compatto riparte e frena prima, uno
  robusto mantiene più slancio nei contatti. Le corporature appartengono
  ai singoli anche dopo le sostituzioni. Le carte abilità sono di gioco
  e si leggono nello scouting: Dribblomane, Tiro da fuori, Anticipo,
  Regista, Inserimento, Boa e Riflessi. Modificano decisioni e gesti
  del singolo in situazioni appropriate, senza sostituire la tattica.
  `football_lab_match.c` aggiunge ingresso in campo, cronometro,
  cambi di campo, riprese senza fuorigioco e tabellino. Il motore
  originale risolve i contatti, le parate e il superamento della linea.
  Prima di ogni ripresa le squadre si dispongono per la situazione:
  due sul cerchio al calcio d’inizio, barriera per la punizione, appoggi
  marcati alla rimessa e giocatori in area per l’angolo. Le animazioni
  di contatto terminano senza tagli; dopo il fischio i giocatori frenano
  e si spostano alle posizioni prima che la ripresa sia giocabile.
  × serve il compagno al calcio d’inizio, lancia la rimessa o crossa
  dall’angolo. In punizione tieni e rilascia × per il passaggio corto,
  ○ per quello lungo o □ per tirare. La carica raggiunge il massimo in
  0,72 secondi; la traiettoria mostra il colpo anche mentre la barra sale.
  Il radar mostra tutti i giocatori, il pallone e la zona inquadrata.
  La stamina riduce progressivamente velocità e reattività; chi sta fermo
  recupera lentamente e tutti riposano all'intervallo. Con Start/Options
  si apre Formazione e si possono accodare fino a cinque cambi del Milan.
  Il cambio si applica alla prima interruzione, senza riavviare la partita.
  Nello spogliatoio e nella formazione, RS muove la freccia e × fa click.
  La Partita ruota l'intero modulo al cambio campo, comprese le fasce,
  e usa il proprio piano tattico senza toccare Allenamento e Attack.
  In difesa i centrali coprono il corridoio e raccolgono gli inserimenti,
  mentre i terzini stringono. In possesso un centrocampista offre lo
  scarico diagonale e un attaccante alterna la profondità all'appoggio.
  Con il pallone l'IA avanza se ha campo, valuta le corsie per superare
  un difensore e cerca un compagno in profondità. Il tiro da fuori
  dipende da potenza, tecnica, carte e dalla visuale: la scelta cerca
  una corsia aperta nella porta, senza tirare contro la linea difensiva.
  Lo stile decide come avanzare: più combinazioni corte per il tiki-taka,
  più ricerca della profondità per un contropiede. Lo scarico arretrato
  richiede pressione e un appoggio che liberi davvero il possesso.
  I falli e le riprese restano attivi, senza uno sprite dell'arbitro.
- **Local Grounds** è il 5 contro 5 con dieci nazionali, su cemento con
  muri, sintetico con reti o erba irregolare. Rombo 1-2-1, quadrato 2-2,
  pivot 3-1, rotazione 4-0 e due punte 1-1-2 cambiano gli appoggi e la copertura.
  Le nazionali storiche partono in 1-1-2, con un portiere, un difensore,
  un centrocampista e due attaccanti.
  Il 5 contro 5 usa un passo fisso a 240 Hz; Allenamento resta a 480 Hz
  per mantenere il buffer di riavvolgimento a 30 Hz.
In tutte le modalità, L1 + Triangolo (Z + Y) serve un compagno e gli
passa subito il controllo, mentre chi ha passato scatta verso la porta.
La palla continua a usare la fisica originale, quindi il passaggio è
intercettabile. R1 (C) in possesso mantiene la frenata originale; senza
possesso la levetta continua a dirigere la corsa e R1 orienta il volto
verso la palla. La velocità predefinita è 1,8 in tutte le modalità.
Nelle riprese a favore, LS orizzontale regola la direzione e LS verticale
regola l'altezza (tira indietro per alzare, spingi avanti per abbassare); L2 e R2 applicano un effetto proporzionale alla pressione
(su tastiera WASD, Q ed E). La traccia mostra solo l’inizio della traiettoria e si aggiorna prima di battere;
nelle punizioni segue anche la potenza fino al rilascio del comando. Nelle
punizioni vicine alla porta di Amichevole e Local Grounds, la camera
privilegia lo spazio di tiro e allarga solo quanto serve per vedere la
porta. L’inquadratura si specchia quando la squadra attacca verso il
basso; in quel caso il radar lascia libera la porta.
Il replay automatico dei gol usa un buffer circolare di pose, palla e
telecamera, senza rieseguire la simulazione. La partita resta in pausa
tra il gol e la ripresa del gioco.
La barra sopra nome e stamina segue la carica effettiva del motore
anche durante passaggi e tiri in gioco aperto.
Amichevole e Local Grounds mantengono le riprese di partita; Allenamento
guida le riprese native, e Attack conserva solo quelle rimaste alla squadra
del giocatore, senza annullare i retry per perdita del possesso.

In allenamento, `football_lab_history.c` salva a 30 Hz lo stato e la memoria
della partita. Inclinando la levetta destra a sinistra si riavvolge sugli
ultimi dieci secondi; durante il riavvolgimento, inclinandola a destra si
torna verso il presente. Dopo un breve ritorno al centro, il gioco riprende
dalla posizione scelta e il futuro precedente viene scartato. Il tempo in
pausa non viene simulato. Per testare il buffer senza avviare
il renderer:

```sh
cc -std=gnu99 -Itools/football-web -I/path/to/footballgame/src \
  -I/path/to/raylib/src tools/football-web/tests/rewind.c \
  tools/football-web/football_lab_history.c -o /tmp/lab-rewind-test
/tmp/lab-rewind-test
```

La state machine della progressione Attack si può verificare a parte:

```sh
cc -std=c99 -Itools/football-web tools/football-web/tests/attack_progress.c -o /tmp/lab-attack-test
/tmp/lab-attack-test
```

L’adattamento web esclude il debugger, il server di sviluppo, l’esportazione
video e il replay di debug a piena frequenza. `prepare.py` lavora in una
cartella temporanea: i sorgenti e le risorse originali non vengono modificati.
I file eseguibili del Lab finiscono in `public/football`.


Per testare le riprese e il tabellino con situazioni deterministiche è possibile
compilare con `FOOTBALL_BUILD_QA=1` e un `FOOTBALL_WEB_OUTPUT` separato.
Non pubblicare questi binari: solo il build QA esporta
`_football_lab_match_qa` per impostare il pallone e il cronometro.
I codici 10/11, 12/13, 14/15 e 16/17 schierano rispettivamente punizione,
angolo, rimessa e calcio d’inizio (casa/trasferta); il 7 porta all’ultimo
secondo del tempo selezionato. Il 18 riproduce una caduta nativa e il
rallentamento di due giocatori prima di una punizione. Il 19 confronta
due corporature agli estremi con gli stessi attributi tecnici. Il 20
confronta il comportamento del motore con e senza le sette carte.
Gli scenari 80–88 confrontano progressione, dribbling, tiro da fuori,
passaggio e scarico sotto pressione, anche cambiando direzione d'attacco.
Gli scenari 89–90 lasciano proseguire una conduzione e un tiro reali.

Il test deterministico di orientamento e tattica non richiede Raylib:

```sh
cc -std=c99 tools/football-web/tests/tactical.c -lm -o /tmp/lab-tactical
/tmp/lab-tactical
```
