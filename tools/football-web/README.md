# Stadio: build di Football Game per il Lab

Stadio avvia il codice C di Football Game tramite WebAssembly e Raylib. La fisica,
le collisioni con la porta, l’IA, i controlli in possesso e il rendering usano i
moduli originali. Nel Lab ci sono solo l’adattatore, tre scenari e i file
compilati necessari all’esecuzione, non il repository sorgente di Football Game.

Per ricompilare serve l’archivio sorgente di Football Game, l’SDK Emscripten
4.0.19 e Raylib 5.5. Attiva l’SDK, poi dalla cartella del Lab esegui:

```sh
make -C /path/to/raylib/src PLATFORM=PLATFORM_WEB GRAPHICS=GRAPHICS_API_OPENGL_ES3
bash tools/football-web/build.sh /path/to/footballgame /path/to/raylib
npm run build
```

Le situazioni riusano il sandbox del gioco originale. **Tiro al bersaglio**,
**Uno-due** e **Recupero** partono da azioni già impostate. **Allenamento libero**
accetta squadre asimmetriche e modifica la difficoltà della sola squadra blu.
In **Freeposition** si piazzano da uno a cinque giocatori per lato; i portieri
vengono aggiunti dal motore. I setup si trovano in `football_lab_scenarios.c`.

In allenamento, `football_lab_history.c` salva a 30 Hz lo stato e la memoria
della partita. Il menu di pausa ripristina gli snapshot a scatti di due secondi
fino a dieci; quando riprendi, il futuro precedente viene scartato. Il tempo
trascorso in pausa non entra nel conteggio. Per testare il buffer senza avviare
il renderer:

```sh
cc -std=gnu99 -Itools/football-web -I/path/to/footballgame/src \
  -I/path/to/raylib/src tools/football-web/tests/rewind.c \
  tools/football-web/football_lab_history.c -o /tmp/lab-rewind-test
/tmp/lab-rewind-test
```

L’adattamento web esclude il debugger, il server di sviluppo, l’esportazione
video e il replay di debug a piena frequenza. `prepare.py` lavora in una
cartella temporanea: i sorgenti e le risorse originali non vengono modificati.
I file eseguibili del Lab finiscono in `public/football`.
