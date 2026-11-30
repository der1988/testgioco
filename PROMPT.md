# Moonybaboon — Prototipo di prototipi

Crea ed evolvi un arcade di almeno cinquanta giochi giocabili, con Shorebird e Crossline nella sezione Classici. Tratta ogni gioco come un esperimento sul rapporto tra gesto, materia e conseguenza. Usa pixel art, comandi brevi, partite rigiocabili e una scheda che dica cosa fare prima di entrare. Organizza il catalogo attorno alle decisioni del giocatore.

## Filosofia

Il piacere di un gesto nasce da una risposta comprensibile. Il giocatore vede il momento in cui può agire, legge la conseguenza nel movimento e sa cosa provare al tentativo successivo. Ogni prototipo ha almeno una scelta significativa. Conta il tempo in un lancio, lo spazio in una traiettoria, la riserva di energia in un’accumulazione, la posizione rispetto a un vincolo o il primo elemento da attivare in una catena.

Applica questa misura a punizioni e ricompense:

- **Prima infrazione**. Consuma tempo, slancio, carica o combo. Usa un suono e un segno che indichino la causa.
- **Ripetizione rischiosa**. Fai crescere la conseguenza quando il giocatore insiste, rinuncia al recupero o esaurisce una risorsa visibile.
- **Rischio leggibile**. Una scelta più esigente deve promettere più controllo, un vantaggio fisico o un guadagno di punteggio osservabile.
- **Recupero**. Offri una finestra di correzione coerente con la meccanica. Un rimbalzo, un rallentamento o la possibilità di cambiare percorso possono bastare.
- **Punteggio**. Premia ciò che il gioco insegna. In un gioco di traiettoria premia i passaggi puliti, in uno di concatenazione la propagazione e in uno di costruzione l’allineamento o l’economia dei gesti.

Nei playtest, confronta la percentuale di primi tentativi che capiscono il gesto, la frequenza di errori recuperabili, il tempo fra sconfitta e nuovo tentativo e il punteggio ottenuto cambiando strategia. Se molte persone falliscono nello stesso punto senza capirne la causa, lavora prima sulla leggibilità del segnale e poi sui parametri.

## Regola del tuffo verticale

Applica la stessa transizione a Knife e Hammer. L’oggetto ruota normalmente. Durante una discesa, quando la punta del coltello o la testa del martello attraversa la verticale rivolta verso il basso, blocca l’angolo per una durata guidata dalla potenza. Il movimento verticale e le collisioni continuano. Il tempo consuma la riserva, gli impatti ne possono consumare una parte, un rimbalzo verso l’alto interrompe il tuffo. A riserva esaurita riprendi a ruotare senza riagganciarti sullo stesso attraversamento. Mostra la potenza residua e differenzia visivamente il colpo dritto dal rimbalzo. Verifica con un test l’aggancio, il consumo, lo sblocco e una nuova rotazione.

## Catalogo per decisione

| Sezione | Decisione che insegna | Giochi |
| --- | --- | --- |
| Impatto | Quando impegnare un oggetto irreversibilmente e dove farlo colpire | Wrecking Ball, Sawfall, Hammer, Knife, Ricochet Rail, Glass Drop, Comet Brake, Ram Rail |
| Campi | Quanto accumulare, come trasportarlo e quando rilasciarlo | Magnet, Gravity, Avalanche, Inflate, Orbit Garden, Tide Gate, Bloom, Polar Drift |
| Vincoli | Come usare inerzia, braccio di leva o elasticità con un limite mobile | Chain, Yoyo, Spring, Pendulum, Loom, Slackline, Gyro Sail, Counterweight |
| Percorsi | Quale passaggio scegliere e quanto margine lasciare per correggersi | Spin, Drill, Slipstream, Beacon Walk, Rewind Dash, Tollgate, Ice Courier, One Brake |
| Segnali | Dove iniziare una propagazione, con quale fase e quanta energia | Voltage, Domino, Fuse, Echo, Relay, Overtone, Seed Spark, Capacitor |
| Combinazioni | Come riconoscere corrispondenze, ordinare e pianificare nello spazio | Multiply, Paint, Stack, Pair Pulse, Patchwork, Switchyard, Split Current, Sand Sifter |
| Classici | Come leggere un ambiente ampio e intervenire con i propri controlli | Shorebird, Crossline |

Ogni gioco deve aggiungere una decisione propria alla famiglia. Per esempio, in Overtone cambia la frequenza prima di emettere il segnale, mentre in Capacitor scegli quanto caricarlo e rischi un sovraccarico. In Patchwork ogni mossa cambia anche le celle vicine, mentre in Pair Pulse la risorsa è ciò che ricordi.

## Laboratorio in partita

Apri una scheda di laboratorio con la simulazione sospesa. Consenti di cambiare la velocità della simulazione, la sensibilità direzionale dove applicabile e un parametro fisico specifico, come durata del tuffo, portata, impulso, attrito, tolleranza, presa o spinta verticale. Mostra valore e intervallo, salva la configurazione per gioco e fornisci un ripristino dei valori iniziali. Riprendi la stessa partita dopo la modifica. Segna come prova una partita modificata e mantieni i record confrontabili tra partite con valori standard.

## Verifica

Ogni scheda deve aprire un gioco con comandi, obiettivo, feedback, esito e riavvio. Verifica i percorsi di menu con tastiera e mouse, la pausa del laboratorio e la modifica effettiva delle variabili. Automatizza i test dei sistemi condivisi e dei casi limite delle singole meccaniche. Prova vittoria o sconfitta in partite reali o simulate, così da scoprire percorsi impossibili, esiti irraggiungibili e ricompense che scoraggiano il gesto principale. Conserva Shorebird e Crossline nel catalogo e controlla che anche lì la taratura si applichi durante la partita.
