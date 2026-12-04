# Moonybaboon Micro Arcade

The arcade opens on the selected Basic games. Use L1/R1, Q/E or the category buttons to switch to Insects, which includes spider, grasshopper, dung beetle, stick insect and fly. Each selection shows its position, goal and controls. The menu restores its selection and scroll position when you return.

## Run locally

Use Node.js 20.19+ or 22.12+.

```sh
npm ci
npm run dev
```

Tastiera in tutto il Lab: **WASD** = levetta sinistra, **frecce** = destra, **Q/E** = L2/R2, **Z/C** = L1/R1, **Y/G/H/J** = △/□/✕/○. Nel catalogo WASD sceglie, le frecce muovono il puntatore e H o Invio avviano. Esc mette in pausa o torna indietro.

On phones, turn the screen sideways, tap a card and use **Avvia**. The left pad and right action buttons appear as needed and can be used together. **Shorebird** has a second stick for the camera and **Rise** and **Dive** buttons. **Crossline** has a second stick for the arms and a **Grab** button.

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
classifica del gioco originale. Il terrario usa il renderer originale alla risoluzione nativa di 360 × 204. I moduli JavaScript in
`public/insect/spider-vs-fly/` sono una copia senza tipi dei corrispondenti moduli
TypeScript. `web.js` adatta il tempo e gli input del Lab al motore; i comandi touch e l’interfaccia attorno al canvas rimangono nel Lab.


## Controller navigation

In the unified catalog, use the left stick or D-pad to select and **A / Cross** to play. Hold a direction to move faster. **B / Circle** returns to the selected card. For games that use **B** as an action, press **Start** to pause first. The catalog also supports arrow keys, Home/End, **Enter**, and touch.

In Insect Lab use **H** to enter a terrarium, **J** to go back, and **G** to reset. For the grasshopper, pull and release the right stick to jump; holding **R2** halves the force. On keyboard use the arrows and **E**. Touch players can drag on **Mira** while holding **Salto**. The boxed target predicts the first contact with a surface. A browser may require a keyboard or touch gesture before enabling Web Audio.


The grasshopper faces a simplified bird predator with a line-of-sight check against the platforms. The beetle simulation uses contact, ground drag and a size-based mass for the ball. Stick insects blend with branches when stationary and aligned. The fly uses a simplified vertical thrust model with horizontal inertia and gravity when its wings are off.


Natura now includes a rasbora aquarium alongside the five approved animals. R1 held lifts the spider on its cast silk, releasing R1 leaves a strand. The ecosystem models use simplified predator vision, spherical ball contacts, terrain drag, ballistic hops and fish steering. Grasshopper gnats are arcade collectibles. Dung-beetle rivalry and rapid ball growth are deliberately stylized. The rasbora swims in a side-on plane rather than a full fluid simulation.

Natura interactions now extend the original Spider vs Fly rules with held R1 lift, a strand fixed on release and Up to climb a nearby strand. The aquarium, prey respawns, beetle opponent and height/depth collectibles are simplified sandbox models. Grasshopper prey capture is an arcade rule. Competition, shedding, mound hops and pit resistance model readable gameplay rather than measured biology.

Hammer now consumes one drop action per attempt and shows its shortened course in a fixed wide view. Chain is an open-ended mechanical arm sandbox: left stick moves the base, right stick steers the tip, R2 extends/retracts, and R1 fixes the current configuration. Keyboard arrows aim, and E/C operate it. Parity Oar uses the left and right sticks for the corresponding oars. Pull down to row forwards, push up to row backwards; larger strokes give more thrust. Recover to centre before repeating. Unequal or opposite strokes turn the boat. Keyboard W/S and the Up/Down arrows, or two touch sticks, provide the same actions. The canvas backing resolution is 360 × 204 while simulation coordinates retain the existing scale. The models use simplified angular impact response, iterative arm constraints, differential rowing impulses and planar animal locomotion.

The canvas now renders at 1920 × 1080 with smooth arcade primitives. Natura retains its authored sprite silhouettes. Gravity combines magnetic gathering and gravitational concentration: hold analog R2 to concentrate matter, aim with the right stick, then release R2 to launch. Chain adds reach only while its tip is steered. Rasbora rolls automatically along its long axis to stay upright while aiming left or right, without changing its direction of travel. Hammer and the separate Magnet cartridge are excluded from Basic.


### Reef Ambush and habitat refinement
Reef Ambush is a native Natura terrarium with its own underwater pixel habitat. Move the base with the left stick or A/D; guide the arm with the right stick or the arrows. R1 (C) fixes the joints; R2 (E) strikes, then the creature retreats and re-arms. Touch uses Base, Braccio, Fissa and Afferra. The terrarium shows no arcade score or timer.

Gravity now uses randomly distributed tiny black particles with varied radii and attraction response on a light background. The fly buzz is quieter, lower and smoother. Grasshopper feet are aligned to support surfaces; ground-level tall-grass patches actually break the bird's line of sight. Automated checks cover cover detection, predator disengagement and the ambush recovery state cycle; a physical gamepad and subjective audio/visual review remain manual checks.

Reef Ambush now restores Chain's segmented tip steering (same sensitivity curve and iterative length constraints), horizontal base movement and R1 configuration lock. Growth only happens while the right stick is active. The thin body holds its exact pose at neutral input, without procedural waves or passive gravity; R2 still initiates the explicit strike/retreat sequence. This intentionally rigid idle behavior is a control simplification. Tests verify idle pose preservation before and after extension.

Reef extension now grows each terminal link continuously from zero length, with eased stick response and no autonomous idle motion. A two-finger articulated claw follows the tip and closes during capture/return. The extension regression test checks frame-to-frame tip continuity as new links appear.

Fly targeting: hold R1 (keyboard C / touch Target) for 22% simulation speed and move the reticle with the right stick (arrows / touch altitude pad). Release near a gnat to lock; a neutral press/release clears it. A small red triangle marks the target. Locked gnats evade faster and vary altitude; modest planar/altitude assistance preserves manual steering and wings toggle with L2. Capturing the target clears the lock. A quiet 150 BPM minor pursuit ostinato plays only while locked, respecting the existing audio output/mute. Automated tests cover hold/release, cancellation, capture reset, manual override and faster target evasion; physical controller and listening checks remain manual.

Grasshopper jump now uses a right-stick slingshot in the playable terrarium: pull opposite the intended launch direction and return to neutral to jump. Peak stick displacement sets power immediately, rather than hold duration. Leg compression shows charge; trajectory and reticle are removed. Arrow-key hold/release and the touch pull pad follow the same gesture. Tests cover inverse direction, proportional force, hold-duration independence, neutral deadzone and prevention of airborne re-launches.

## Circuito

Da **Motori → Circuito** si entra in **Parcheggio** (guida libera, cambio auto a
piedi con △) o in **Rally sterrato** (da uno a dieci giri contro tre auto, a difficoltà selezionabile). Il rally
riutilizza lo stesso modello di assetto, aderenza, collisioni e danni del
parcheggio; aggiunge sterrato, guadi e dossi fisici. Il giro conta solo dopo i
checkpoint in ordine. Il footer mostra il giro e la posizione.

Su controller: levetta sinistra, R2 per il gas, L2 per frenare o fare retro,
R1 per il freno a mano. Su tastiera: A/D per sterzare, Q/E per freno e gas, C per il freno a mano. □/G riavvia l'esperimento,
○/Esc torna al menu.

### Stadio Atletica

Dal catalogo, **Atletica → Stadio Atletica** apre un padiglione indipendente da Calcio e Circuito. Cinque giochi: Trampolino, Pattinaggio libero, Beach volley 2 contro 2, Skate libero e Arrampicata. Surf e le vecchie prove di pista e neve non sono più nel menu: i relativi moduli rimangono nel repository.

Skate: LS per sterzare, tasti frontali per spingere e gesti con RS per i trick, ispirati al [Flick-It di Skate](https://www.ea.com/games/skate/skate/news/get-control). Grafica e simulazioni sono originali.

I comandi sono nel footer: WASD e frecce per le levette, Q/E per i grilletti, H/J per croce e cerchio. Su touch, levette e grilletti a schermo. Start / Esc torna al padiglione e □ / G azzera la prova.

Il banco del Lab separa le cartucce in **Animali e organismi**, **Calcio**, **Atletica**, **Motori** e **Altro**. **Bici da fermo**, **Burattino**, **Ceramista**, **Giocoliere** e **Pattinatore da ufficio** sono in Altro. Gli esperimenti archiviati restano nel codice, fuori dal catalogo navigabile.

Nel catalogo Natura, **Idra** usa R1 per cambiare presa e R2 per aspirare; **Millepiedi** si solleva gradualmente con R2 e può trasferirsi sui rami; **Onisco** si appallottola nel suo habitat originale. **Scarabeo stercorario** è una gara su un circuito a otto: i due corpi e le due palle si urtano e si spostano fra loro; **Cane pastore** usa R2 per girare attorno al recinto, e ✕ per abbaiare, anche contro il lupo. **Pulce** può esplorare il terreno in entrambe le direzioni e usare R1 per aggrapparsi alle zampe degli scarabei o ai sirfidi in volo. Vai in su per salire sul loro dorso e salta verso gli uccelli con R2: la camera sale con te, senza un soffitto. Gli uccelli seguono traiettorie e quote indipendenti, variate a ogni partita.

Parcheggio e Rally condividono la stessa fisica: l’aderenza laterale delle ruote cambia con il trasferimento di peso, la coppia e il terreno. Il freno a mano libera soprattutto il retrotreno; gas dosato e controsterzo aiutano a recuperare la derapata. Le auto mantengono pesi, trazione, danni e risposte distinte.

Il **Circuito** comprende anche **Motoscafo**. Al largo il motoscafo beccheggia e rolla sul moto ondoso, può perdere presa in cresta e lascia una scia a V. Non servono giri o traguardi per giocare.

In **Calcio** rimangono **Allenamento libero** e **Attack**. L'allenamento propone cinque giocatori di movimento contro due, un portiere per squadra e difficoltà Facile. Con **L1 + Triangolo** chi passa scatta verso la porta avversaria, mentre il controllo passa al destinatario.

**Stormo** è una prova libera di mormorazione al tramonto. In gruppo, ogni volatile reagisce ai vicini con separazione, allineamento e coesione (dai [Boids di Craig Reynolds](https://www.red3d.com/cwr/boids/)); non ci sono posizioni fisse da occupare. Il lavoro [INFN sugli storni](https://www.infn.it/un-modello-matematico-per-descrivere-il-comportamento-coordinato-degli-storni/) ha ispirato l'attenzione alle svolte che si propagano nel gruppo e ai limiti sulla velocità. Le nuvole sono fisse su più piani; il mare calmo riflette cielo, sole e stormo. Un volo radente alza per un istante una piccola scia.
