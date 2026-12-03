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
  22: { create: createBruco, preview: drawBrucoPreview, shade: "#648355", action: "MORDI", tapAction: true, horizontal: true, view: "Vista laterale" },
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
