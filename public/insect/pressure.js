const unit = value => Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
const sample = button => Number.isFinite(button?.value) ? unit(button.value) : Number(Boolean(button?.pressed));

// Keys emulate a progressive trigger, but release immediately so a charged
// pulse fires when the player lets go, just as on a controller or touch strip.
export function readPressures(pad, touchR, touchL, keys, dt, previous = {}) {
  const key = (held, old) => held ? Math.min(1, (old || 0) + Math.max(0, dt) * 2.3) : 0;
  const keyR = key(keys.right, previous.keyR), keyL = key(keys.left, previous.keyL);
  return {
    right: Math.max(sample(pad?.buttons?.[7]), unit(touchR), keyR),
    left: Math.max(sample(pad?.buttons?.[6]), unit(touchL), keyL),
    keyR,
    keyL,
  };
}

export function touchPressure(clientY, top, height) {
  return Math.max(.08, unit(1 - (clientY - top) / Math.max(1, height)));
}
