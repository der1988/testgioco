import { createGerride, drawGerridePreview } from "./gerride.js";
import { createPaguro, drawPaguroPreview } from "./paguro.js";
import { createOnisco, drawOniscoPreview } from "./onisco.js";

export const smallAnimals = {
  12: { create: createGerride, preview: drawGerridePreview, shade: "#437f7e", action: "REMATA" },
  13: { create: createPaguro, preview: drawPaguroPreview, shade: "#a77a57", action: "CAMBIA GUSCIO" },
  14: { create: createOnisco, preview: drawOniscoPreview, shade: "#71614f", action: "TIENI: APPALLOTTOLATI" },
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
