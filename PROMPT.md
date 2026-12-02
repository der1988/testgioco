# Moonybaboon — Prototipo di prototipi

Crea ed evolvi un arcade di almeno cinquanta giochi giocabili, inclusi Shorebird e Crossline nella stessa griglia. Tratta ogni gioco come un esperimento sul rapporto tra gesto, materia e conseguenza. Usa pixel art, comandi brevi, partite rigiocabili e una scheda che dica cosa fare prima di entrare. Mostra tutti i giochi in una sola griglia. Ogni meccanica centrale può comparire in al massimo due giochi. Cambiare palette, ostacoli o velocità non cambia la meccanica.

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

## Varietà nel catalogo

Per valutare due giochi, descrivi la scelta che il giocatore ripete nella forma «osservo una condizione, faccio un gesto, cambia uno stato». Se i due giochi condividono questa scelta, contali come appartenenti allo stesso tipo anche quando i temi sono diversi. Il tuffo verticale di Knife e Hammer è una coppia intenzionale. Anche Magnet e Gravity condividono una famiglia di attrazione.

Cerca interazioni che offrano decisioni diverse nella stessa griglia. In Borrowed Step, il gesto muove il personaggio ma conta il passaggio della sua ombra in ritardo. In Knot Table si trascinano le estremità per rimuovere incroci. In Sky Staple si immobilizza una nuvola nel posto giusto per innaffiare. In Ink Debt si trasferisce quantità tra vasche. In Still Room rilasciare i comandi fa muovere l’ambiente. In Interval Orchard si riproducono intervalli diversi senza una pulsazione musicale comune.

Evita di usare un genere noto come meccanica predefinita. Se una regola familiare è utile, cambia ciò che viene controllato, quale costo permane o come si legge la conseguenza. Offri una spiegazione breve accanto al titolo selezionato e mostra l’obiettivo prima di iniziare.

## Laboratorio in partita

Apri una scheda di laboratorio con la simulazione sospesa. Consenti di cambiare la velocità della simulazione, la sensibilità direzionale dove applicabile e un parametro fisico specifico, come durata del tuffo, portata, impulso, attrito, tolleranza, presa o spinta verticale. Mostra valore e intervallo, salva la configurazione per gioco e fornisci un ripristino dei valori iniziali. Riprendi la stessa partita dopo la modifica. Segna come prova una partita modificata e mantieni i record confrontabili tra partite con valori standard.

## Verifica

Ogni scheda deve aprire un gioco con comandi, obiettivo, feedback, esito e riavvio. Verifica i percorsi di menu con tastiera e mouse, la pausa del laboratorio e la modifica effettiva delle variabili. Automatizza i test dei sistemi condivisi e dei casi limite delle singole meccaniche. Prova vittoria o sconfitta in partite reali o simulate, così da scoprire percorsi impossibili, esiti irraggiungibili e ricompense che scoraggiano il gesto principale. Conserva Shorebird e Crossline nel catalogo e controlla che anche lì la taratura si applichi durante la partita.

## Insect Lab — biomimetica

Aggiungi una sezione indipendente Insect Lab, accessibile dal menu senza rimuovere giochi esistenti. Ogni ciclo quotidiano aggiunge un esperimento ispirato a una capacità reale di un insetto, oltre agli altri esperimenti. Verifica la biologia con fonti affidabili, annota specie, fonte, comportamento, regola astratta, scelta del giocatore e genealogia. Non limitarti a cambiare il tema grafico: la capacità biologica deve determinare la meccanica centrale. Esempi iniziali: formiche (feromoni e controllo indiretto della colonia), libellule (intercettazione predittiva), scarabei stercorari (massa e inerzia), coleotteri bombardieri (risorse e difesa), api (comunicazione spaziale tramite danza). Mantieni pixel art minimale, frecce e WASD dove opportuno, HUD leggibile, feedback, riavvio, taratura e test. Conserva i prototipi precedenti; usa il feedback umano per mutazioni successive. Non dichiarare giocabile un esperimento non implementato e verificato. Integra la sezione nel catalogo e nel ciclo di ricerca esistente senza duplicare meccaniche.

### Terrari di Insect Lab

Ogni gioco di Insect Lab è una gabbia/terrario autonomo, visibile per intero, con un insetto riconoscibile in pixel art al suo interno. Il menu presenta i terrari come una collezione di piccoli ecosistemi animati; entrando in uno si controlla l'insetto o il suo comportamento. La gabbia è parte della meccanica, non soltanto una cornice. Mantieni una direzione artistica comune ma regole, obiettivi e interazioni distinti. Questa indicazione sostituisce l'opzione di astrarre completamente l'aspetto dell'insetto. Priorità per il 2 dicembre 2026: tre prototipi, formica con tracce di feromoni e colonia, libellula con intercettazione di prede mobili, scarabeo stercorario con rotolamento e accumulo di massa. Implementali e testali prima della pubblicazione; poi prosegui con un nuovo esperimento quotidiano.
