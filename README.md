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

Choose **Daily Lab** or press **D** in the catalog. A gameplay variant unlocks at midnight in Rome. The daily edition stays fixed through a run and its retries, and its record is stored separately from standard play. The calendar runs in the browser without a scheduled deployment.

The built-in rotation has 32 combinations of cartridges and rules. To publish a hand-designed edition, add its date and settings to `datedEditions` in `src/daily.ts`. Use the name of a playable cartridge in the full catalog. New mechanics can be registered as cartridges and scheduled the same way.
