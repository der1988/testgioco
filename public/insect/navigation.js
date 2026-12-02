export function padMenuIntent(pad, previous = {}) {
  const x = pad?.axes[0] ?? 0,
    y = pad?.axes[1] ?? 0;
  const pressed = (index) => Boolean(pad?.buttons[index]?.pressed);
  const dx = Number(pressed(15)) - Number(pressed(14));
  const dy = Number(pressed(13)) - Number(pressed(12));
  const state = {
    x: dx || (Math.abs(x) > Math.max(0.45, Math.abs(y)) ? Math.sign(x) : 0),
    y: dy || (Math.abs(y) > Math.max(0.45, Math.abs(x)) ? Math.sign(y) : 0),
    confirm: pressed(0),
    back: pressed(1),
    reset: pressed(2),
  };
  return {
    state,
    x: state.x === previous.x ? 0 : state.x,
    y: state.y === previous.y ? 0 : state.y,
    confirm: state.confirm && !previous.confirm,
    back: state.back && !previous.back,
    reset: state.reset && !previous.reset,
  };
}
