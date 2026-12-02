const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function flyTargeting() {
  const state = { selecting: false, target: undefined, candidate: undefined, cursor: { x: 0, y: 0 } };
  let held = false, moved = false;
  return {
    state,
    step(dt, button, aim, fly, motes) {
      if (state.target?.cool > 0) state.target = undefined;
      if (button && !held) {
        state.selecting = true; moved = false;
        state.cursor = { x: fly.x, y: fly.y - fly.z };
      }
      if (state.selecting) {
        if (Math.hypot(aim?.x ?? 0, aim?.y ?? 0) > .2) {
          moved = true;
          state.cursor.x = clamp(state.cursor.x + aim.x * dt * 115, 14, 306);
          state.cursor.y = clamp(state.cursor.y + aim.y * dt * 115, 14, 162);
        }
        state.candidate = undefined;
        let nearest = 20;
        for (const mote of motes) {
          const gap = Math.hypot(mote.x - state.cursor.x, mote.y - mote.z - state.cursor.y);
          if (!mote.cool && gap < nearest) { nearest = gap; state.candidate = mote; }
        }
        if (!button) {
          state.target = moved ? state.candidate : undefined;
          state.selecting = false;
        }
      }
      held = button;
      return state.selecting ? .22 : 1;
    },
    assist(x, y, aim, fly) {
      const target = state.target;
      if (!target || !fly.wings || state.selecting) return { x, y, aim };
      const dx = target.x - fly.x, dy = target.y - fly.y, len = Math.hypot(dx, dy) || 1;
      return {
        x: clamp(x * .82 + dx / len * .24, -1, 1),
        y: clamp(y * .82 + dy / len * .24, -1, 1),
        aim: { x: aim?.x ?? 0, y: clamp((aim?.y ?? 0) * .85 + (fly.z - target.z) * .018, -1, 1) },
      };
    },
  };
}
