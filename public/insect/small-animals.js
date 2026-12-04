import { createGerride, drawGerridePreview } from "./gerride.js";
import { createPaguro, drawPaguroPreview } from "./paguro.js";
import { createOnisco, drawOniscoPreview } from "./onisco.js";

import { createChiocciola, drawChiocciolaPreview } from "./chiocciola.js";
import { createLibellula, drawLibellulaPreview } from "./libellula.js";
import { createRana, drawRanaPreview } from "./rana.js";
import { createGeco, drawGecoPreview } from "./geco.js";
import { createLombrico, drawLombricoPreview } from "./lombrico.js";
import { createPolpo, drawPolpoPreview } from "./polpo.js";
import { createFarfalla, drawFarfallaPreview } from "./farfalla.js";
import { createBruco, drawBrucoPreview } from "./bruco.js";

import { createPipistrello, drawPipistrelloPreview } from "./pipistrello.js";
import { createTermite, drawTermitePreview } from "./termite.js";
import { createMedusa, drawMedusaPreview } from "./medusa.js";
import { createMantide, drawMantidePreview } from "./mantide.js";
import { createStellaMarina, drawStellaMarinaPreview } from "./stella-marina.js";
import { createAnemone, drawAnemonePreview } from "./anemone.js";
import { createGirino, drawGirinoPreview } from "./girino.js";
import { createPesceArciere, drawPesceArcierePreview } from "./pesce-arciere.js";
import { createVongola, drawVongolaPreview } from "./vongola.js";
import { createMillepiedi, drawMillepiediPreview } from "./millepiedi.js";

import { createReefAmbush, drawReefAmbushPreview } from "./reef-ambush.js";

import { createRagnoPalombaro, drawRagnoPalombaroPreview } from "./ragno-palombaro.js";
import { createPlanaria, drawPlanariaPreview } from "./planaria.js";
import { createIdra, drawIdraPreview } from "./idra.js";
import { createGranchioDecoratore, drawGranchioDecoratorePreview } from "./granchio-decoratore.js";

import { createPozzaMaree, drawPozzaMareePreview } from "./pozza-maree.js";
import { createStanzaBuio, drawStanzaBuioPreview } from "./stanza-buio.js";

import { createCollembolo, drawCollemboloPreview } from "./collembolo.js";
import { createFormicaTessitrice, drawFormicaTessitricePreview } from "./formica-tessitrice.js";
import { createLarvaLuminosa, drawLarvaLuminosaPreview } from "./larva-luminosa.js";
import { createRotifero, drawRotiferoPreview } from "./rotifero.js";
import { createRagnoSaltatore, drawRagnoSaltatorePreview } from "./ragno-saltatore.js";

export const smallAnimals = {
  12: { create: createGerride, preview: drawGerridePreview, shade: "#437f7e", action: "REMATA" },
  13: { create: createPaguro, preview: drawPaguroPreview, shade: "#a77a57", action: "CAMBIA GUSCIO" },
  14: { create: createOnisco, preview: drawOniscoPreview, shade: "#71614f", action: "TIENI: APPALLOTTOLATI", horizontal: true },
  15: { create: createChiocciola, preview: drawChiocciolaPreview, shade: "#8c7953", action: "TIENI: ALLUNGA", horizontal: true, view: "Vista laterale" },
  16: { create: createLibellula, preview: drawLibellulaPreview, shade: "#5a8780", action: "SCATTO", view: "Vista laterale" },
  17: { create: createRana, preview: drawRanaPreview, shade: "#71925e", action: "CARICA SALTO", view: "Vista in prospettiva" },
  18: { create: createGeco, preview: drawGecoPreview, shade: "#6f877a", action: "TIENI: PRESA", view: "Vista frontale" },
  19: { create: createLombrico, preview: drawLombricoPreview, shade: "#946454", dual: true },
  20: { create: createPolpo, preview: drawPolpoPreview, shade: "#547b7d", action: "TIENI: INFILATI" },
  21: { create: createFarfalla, preview: drawFarfallaPreview, shade: "#a58957", action: "BATTITI", tapAction: true, view: "Vista laterale" },
  22: { create: createBruco, preview: drawBrucoPreview, shade: "#648355", action: "MORDI", tapAction: true, view: "Vista laterale" },
  23: { create: createPipistrello, preview: drawPipistrelloPreview, shade: "#5e5c72", aim: "MIRA", pressure: "ECO", movePad: "VOLA", view: "Vista laterale" },
  24: { create: createTermite, preview: drawTermitePreview, shade: "#a48361", aim: "SCEGLI", pressure: "SCAVA", secondary: "DEPOSITA" },
  25: { create: createMedusa, preview: drawMedusaPreview, shade: "#7194a1", pressure: "CONTRAI", view: "Vista laterale" },
  26: { create: createMantide, preview: drawMantidePreview, shade: "#879760", action: "PASSO LENTO", horizontal: true, movePad: true, view: "Vista laterale" },
  27: { create: createStellaMarina, preview: drawStellaMarinaPreview, shade: "#c78872", aim: "BRACCIO", action: "AGGANCIA", tapAction: true },
  29: { create: createAnemone, preview: drawAnemonePreview, shade: "#a47488", aim: "CORONA", pressure: "APRI", stationary: true },
  31: { create: createGirino, preview: drawGirinoPreview, shade: "#6d8b63", horizontal: true, noAction: true, movePad: true },
  32: { create: createPesceArciere, preview: drawPesceArcierePreview, shade: "#71a7a5", aim: "MIRA", pressure: "GETTO", view: "Vista laterale" },
  33: { create: createVongola, preview: drawVongolaPreview, shade: "#af9680", pressure: "VALVE", stationary: true, view: "Vista laterale" },
  34: { create: createMillepiedi, preview: drawMillepiediPreview, shade: "#96705a", action: "SOLLEVA DAVANTI", secondary: "APPALLOTTOLATI", tapAction: true, movePad: true, view: "Vista laterale" },
  36: { create: createReefAmbush, preview: drawReefAmbushPreview, shade: "#527c79", aim: "BRACCIO", action: "AFFERRA", fix: "FISSA", reefControls: true, movePad: "BASE", horizontal: true, tapAction: true, view: "Vista laterale" },
  37: { create: createRagnoPalombaro, preview: drawRagnoPalombaroPreview, shade: "#4b8a83", pressure: "ARIA", movePad: true, view: "Vista laterale" },
  38: { create: createGranchioDecoratore, preview: drawGranchioDecoratorePreview, shade: "#719778", pressure: "COLPETTO", secondary: "SPOSTA", fix: "DORSO", movePad: true, shellAudio: true },
  39: { create: createPlanaria, preview: drawPlanariaPreview, shade: "#839c7b", dual: true, action: "DIVIDI / RIUNISCI", tapAction: true },
  40: { create: createIdra, preview: drawIdraPreview, shade: "#71a685", pressure: "ASPIRA", fix: "SCAMBIA PRESA", movePad: true, view: "Vista laterale" },
  44: { create: createPozzaMaree, preview: drawPozzaMareePreview, shade: "#80a391", pressure: "COLPETTO", secondary: "PRENDI", fix: "FISSA", movePad: true, shellAudio: true },
  46: { create: createStanzaBuio, preview: drawStanzaBuioPreview, shade: "#7b7193", pressure: "ECO", fix: "ALI", movePad: true, aim: "MIRA", view: "Vista laterale" },
  47: { create: createCollembolo, preview: drawCollemboloPreview, shade: "#967b59", pressure: "SCATTO", movePad: true, view: "Vista laterale" },
  48: { create: createFormicaTessitrice, preview: drawFormicaTessitricePreview, shade: "#718657", dual: true, fix: "CUCI", view: "Vista frontale" },
  49: { create: createLarvaLuminosa, preview: drawLarvaLuminosaPreview, shade: "#557f85", horizontal: true, movePad: "FILO", pressure: "CALA", secondary: "RITIRA", fix: "LIBERA", view: "Vista laterale" },
  50: { create: createRotifero, preview: drawRotiferoPreview, shade: "#70a198", stationary: true, pressure: "CIGLIA DX", secondary: "CIGLIA SX", fix: "ANCORA", view: "Vista al microscopio" },
  51: { create: createRagnoSaltatore, preview: drawRagnoSaltatorePreview, shade: "#a17860", movePad: true, aim: "MIRA", pressure: "BALZO", view: "Vista in prospettiva" },
};

// Render at the habitat's native resolution before shrinking the catalog tile.
export function smallAnimalPreviewRenderer(canvas) {
  canvas.width = 320;
  canvas.height = 180;
  const source = canvas.getContext("2d");
  return (ctx, width, height, animal, time) => {
    animal.preview(source, time);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(canvas, 0, 0, width, height);
    ctx.restore();
  };
}
