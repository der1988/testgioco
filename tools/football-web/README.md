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

Gli scenari riusano il sandbox del gioco e configurano le posizioni iniziali:
**Tiro al bersaglio** (portiere), **Uno-due** (ricezione prima del gol) e
**Recupero** (riconquista prima del gol). Per cambiarli, modifica
`football_lab_scenarios.c`. L’adattamento web esclude il debugger, il server di
sviluppo, l’esportazione video e la cronologia di replay del gioco originale.
`prepare.py` lavora in una cartella temporanea: i sorgenti e le risorse originali
non vengono modificati. I file eseguibili del Lab finiscono in `public/football`.
