import { drawAquariumRoomPreview } from "./aquarium-art.js";
import { drawMeadowRoom, drawMeadowLedge, drawMeadowHopper } from "./meadow-art.js";
import { drawBeetleRoomPreview } from "./beetle-art.js";
import { drawStickRoomPreview } from "./stick-art.js";
import { drawFlyRoomPreview } from "./fly-art.js";
import { drawBird, drawMeadow } from "./art.js";
import { hopWorld, ledges, ledgeHeight } from "./jump.js";

const meadowSample = hopWorld({ sling: true }).state;
export const classicHabitatPreviews = {
  1: { shade: "#899774", preview(ctx, t) {
    drawMeadowRoom(ctx, t);
    drawMeadow(ctx, t);
    for (const [x, y, w] of ledges) drawMeadowLedge(ctx, {x,y,w,h:ledgeHeight}, t);
    drawBird(ctx, { x: 247, y: 58, facing: -1 }, t);
    drawMeadowHopper(ctx, {...meadowSample,x:113}, 0, t);
    drawMeadow(ctx,t,true);
  } },
  4: { shade: "#a38463", preview: drawBeetleRoomPreview },
  5: { shade: "#73865e", preview: drawStickRoomPreview },
  10: { shade: "#929471", preview: drawFlyRoomPreview },
  11: { shade: "#718d84", preview: drawAquariumRoomPreview },
};
