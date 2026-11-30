# Moonybaboon Micro Arcade

A pixel-art arcade with 20 microgames in the main catalog and Shorebird and Crossline under **Classics**.

## Run locally

Use Node.js 20.19+ or 22.12+.

```sh
npm ci
npm run dev
```

Use the arrow keys to highlight a game and press **A** or **Enter** to select it. The game shows its controls before play. **Escape** pauses during a run. **S** returns to the catalog from the pause or results screen. **W** switches between the main catalog and Classics. The two classic games retain their keyboard and controller mappings.

The volume slider and mute button apply to the microgames. High scores, completed games, and audio preferences are stored in the browser.

## Test and build

```sh
npm test
npm run build
npm run preview
```

The build produces a static site in `dist/`. On Vercel, use the Vite framework preset and the default build command `npm run build`.
