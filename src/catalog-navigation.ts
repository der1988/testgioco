type Direction = "left" | "right" | "up" | "down";
type GamepadInput = Pick<Gamepad, "axes" | "buttons">;

export function catalogDirection(pad?: GamepadInput): Direction | undefined {
  const x =
    Number(Boolean(pad?.buttons[15]?.pressed)) -
    Number(Boolean(pad?.buttons[14]?.pressed));
  const y =
    Number(Boolean(pad?.buttons[13]?.pressed)) -
    Number(Boolean(pad?.buttons[12]?.pressed));
  if (x || y) return x ? (x > 0 ? "right" : "left") : y > 0 ? "down" : "up";
  const sx = pad?.axes[0] ?? 0;
  const sy = pad?.axes[1] ?? 0;
  if (Math.max(Math.abs(sx), Math.abs(sy)) < 0.5) return;
  return Math.abs(sx) >= Math.abs(sy)
    ? sx > 0
      ? "right"
      : "left"
    : sy > 0
      ? "down"
      : "up";
}

export function catalogRepeat() {
  let active: Direction | undefined;
  let next = 0;
  let started = 0;
  return (direction: Direction | undefined, now: number) => {
    if (active !== direction) {
      active = direction;
      started = now;
      next = now + 330;
      return direction;
    }
    if (!active || now < next) return;
    next = now + (now - started >= 1050 ? 70 : 120);
    return active;
  };
}

export function moveSelection(
  index: number,
  direction: Direction,
  count: number,
  columns: number,
) {
  if (direction === "left") return Math.max(0, index - 1);
  if (direction === "right") return Math.min(count - 1, index + 1);
  const next = index + (direction === "up" ? -columns : columns);
  if (
    next < 0 ||
    (direction === "down" &&
      Math.floor(index / columns) === Math.floor((count - 1) / columns))
  )
    return index;
  return Math.min(count - 1, next);
}
