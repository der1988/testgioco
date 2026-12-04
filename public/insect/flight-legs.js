// Three pairs with the same progressive joint fold on the mosquito and fly.
export const footLength = tuck => 7.7 - 5.2 * tuck;
export function foldLegs(tuck, pressure, dt) {
  const target = Math.max(0, Math.min(1, pressure || 0));
  return target + (tuck - target) * Math.exp(-16 * dt);
}
export function legArt(index, side, tuck, sway) {
  const offset = index - 1;
  const hip = offset * 2.2;
  const knee = hip + offset * (1.8 + tuck) + side;
  return {
    hip, knee,
    kneeY: 2.1 + (1 - tuck) * 1.8 + side * .25,
    tip: knee + offset * (2.6 - tuck * .48) - tuck * 3.2 + sway,
  };
}
