# Moonybaboon Micro Arcade

The arcade opens on the 20 original cartridges in a 5 × 4 grid. **All 51** (or **W**) opens the full catalog, including Shorebird, Crossline and Sheepdog. Both views share your records.

## Run locally

Use Node.js 20.19+ or 22.12+.

```sh
npm ci
npm run dev
```

Use the arrow keys to highlight a game and press **A** or **Enter** to select it. The game shows its controls before play. **Escape** pauses during a run. **S** returns to the catalog from the pause or results screen. **L** opens the live tuning lab during a microgame, and the Lab button also works in Classics. The two classic games retain their keyboard and controller mappings.

On phones, turn the screen sideways and tap a game. The left pad and right action buttons appear as needed and can be used together. **Shorebird** has a second stick for the camera and **Rise** and **Dive** buttons. **Crossline** has a second stick for the arms and a **Grab** button.

In the Lab, change simulation speed, steering and the main mechanic multiplier. Tuned microgame runs use practice scoring. See [the design prompt](PROMPT.md) for the gameplay taxonomy and balancing principles.

The volume slider and mute button apply to the microgames. High scores, completed games, and audio preferences are stored in the browser.

## Test and build

```sh
npm test
npm run build
npm run preview
```

The build produces a static site in `dist/`. On Vercel, use the Vite framework preset and the default build command `npm run build`.

## Daily Lab

The **Daily Lab** button (or **D**) opens the latest release. New cartridges unlock at midnight in Rome and stay playable in the full catalog, with one record per cartridge.

The initial calendar covers December 1–3, 2026. To extend it, add a playable cartridge and an entry to `releases` in `src/daily.ts`, in date order. The browser unlocks the queued releases automatically. Once the queue runs out, the latest release stays featured until a new cartridge is scheduled.


## Insect Lab: ragno

Il terrario del ragno esegue il motore della modalità Endless di Spider vs Fly
(commit `cf9dc8090318d56802edff8d2d5eefb3c5e9e7ee`), senza menu, musica, o
classifica del gioco originale. I moduli JavaScript in
`public/insect/spider-vs-fly/` sono una copia senza tipi dei corrispondenti moduli
TypeScript. `web.js` adatta il tempo e gli input del Lab al motore; la grafica e
i comandi touch rimangono nel Lab.
