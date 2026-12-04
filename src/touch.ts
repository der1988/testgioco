type Axis = "both" | "horizontal" | "vertical" | "down" | "none";
type Layout = { axis: Axis; a?: string; b?: string; aim?: string; moveLabel?:string; pressure?: boolean };
type Stick = { x: number; y: number };
const neutral: Stick = { x: 0, y: 0 };

export function touchLayout(controls: string): Layout {
  const axes: Record<string, Axis> = {
    ARROWS: "both",
    "LEFT RIGHT": "horizontal",
    "UP DOWN": "vertical",
    DOWN: "down",
  };
  const direction = controls.match(
    /\b(ARROWS|LEFT +RIGHT|UP +DOWN|DOWN)\b/,
  )?.[0];
  return {
    axis: axes[direction?.replace(/ +/g, " ") ?? ""] ?? "none",
    a: /\bA\b/.test(controls) ? "A" : undefined,
    b: /\bS\b/.test(controls) ? "B" : undefined,
  };
}

function capture(element: HTMLElement, update: (event?: PointerEvent) => void) {
  let pointer: number | undefined;
  function release() {
    if (pointer === undefined) return;
    const id = pointer;
    pointer = undefined;
    if (element.hasPointerCapture(id)) element.releasePointerCapture(id);
    delete element.dataset.active;
    update();
  }
  element.addEventListener("pointerdown", (event) => {
    if (pointer !== undefined || event.button !== 0) return;
    event.preventDefault();
    pointer = event.pointerId;
    element.setPointerCapture(pointer);
    element.dataset.active = "";
    update(event);
  });
  element.addEventListener("pointermove", (event) => {
    if (event.pointerId === pointer) update(event);
  });
  for (const type of [
    "pointerup",
    "pointercancel",
    "lostpointercapture",
  ] as const)
    element.addEventListener(type, (event) => {
      if (event.pointerId === pointer) release();
    });
  return release;
}

function readStick(
  event: PointerEvent,
  element: HTMLElement,
  axis: Axis,
): Stick {
  const rect = element.getBoundingClientRect();
  const radius = rect.width * 0.43;
  const x =
    axis === "both" || axis === "horizontal"
      ? (event.clientX - rect.left - rect.width / 2) / radius
      : 0;
  const vertical = (event.clientY - rect.top - rect.height / 2) / radius;
  const y =
    axis === "horizontal"
      ? 0
      : axis === "down"
        ? Math.max(0, vertical)
        : vertical;
  const length = Math.hypot(x, y);
  const deadzone = 0.22;
  if (length <= deadzone) return neutral;
  const scale = (Math.min(1, length) - deadzone) / ((1 - deadzone) * length);
  return { x: x * scale, y: y * scale };
}

export function mountTouchControls(onChange: () => void) {
  const stage = document.querySelector<HTMLElement>("#stage")!;
  const left = document.querySelector<HTMLElement>("#touch-left")!;
  const right = document.querySelector<HTMLElement>("#touch-right")!;
  const move = document.querySelector<HTMLElement>("#touch-move")!;
  const aim = document.querySelector<HTMLElement>("#touch-aim")!;
  const aimLabel = document.querySelector<HTMLElement>("#touch-aim-label")!;
  const actions = document.querySelector<HTMLElement>("#touch-actions")!;
  const a = document.querySelector<HTMLButtonElement>("#touch-a")!;
  const b = document.querySelector<HTMLButtonElement>("#touch-b")!;
  const state = { move: neutral, aim: neutral, a: false, b: false };
  const pressure = { a: 0, b: 0 };
  const held = new Set<string>();
  const pressed = new Set<string>();
  let layout: Layout | undefined;

  function change() {
    const { x, y } = state.move;
    const digitalMove = !layout?.aim || layout.aim === "ARM";
    const keys = [
      digitalMove && Math.abs(x) > 0.22 && (x < 0 ? "left" : "right"),
      digitalMove && Math.abs(y) > 0.22 && (y < 0 ? "up" : "down"),
      state.a && "a",
      state.b && "s",
    ].filter((key): key is string => Boolean(key));
    for (const key of keys) if (!held.has(key)) pressed.add(key);
    held.clear();
    for (const key of keys) held.add(key);
    onChange();
  }

  const releaseSticks = (
    [
      ["move", move],
      ["aim", aim],
    ] as const
  ).map(([key, element]) =>
    capture(element, (event) => {
      state[key] = event
        ? readStick(
            event,
            element,
            key === "move" ? (layout?.axis ?? "none") : "both",
          )
        : neutral;
      element.style.setProperty("--stick-x", String(state[key].x));
      element.style.setProperty("--stick-y", String(state[key].y));
      change();
    }),
  );
  const releaseActions = (
    [
      ["a", a],
      ["b", b],
    ] as const
  ).map(([key, element]) =>
    capture(element, (event) => {
      if (layout?.pressure) {
        const rect = element.getBoundingClientRect();
        pressure[key] = event ? Math.max(.08, Math.min(1, 1 - (event.clientY - rect.top) / Math.max(1, rect.height))) : 0;
        element.style.setProperty("--pressure", `${pressure[key] * 100}%`);
      }
      if (state[key] === Boolean(event)) return;
      state[key] = Boolean(event);
      change();
    }),
  );

  function clear() {
    for (const release of [...releaseSticks, ...releaseActions]) release();
    held.clear();
    pressed.clear();
  }

  return {
    held,
    pressed,
    state,
    pressure,
    clear,
    show(next?: Layout) {
      clear();
      layout = next;
      if (next) stage.dataset.controls = next.aim ? "classic" : "arcade";
      else delete stage.dataset.controls;
      left.hidden = !next || next.axis === "none";
      right.hidden = !next?.a && !next?.b && !next?.aim;
      move.dataset.axis = next?.axis ?? "none";
      left.querySelector(".touch-caption")!.textContent = next?.moveLabel ?? (next?.aim === "RIGHT OAR" ? "LEFT OAR" : "MOVE");
      move.setAttribute(
        "aria-label",
        next?.moveLabel ?? (next?.aim === "RIGHT OAR" ? "Left oar" : next?.aim ? "Move stick" : "Direction pad"),
      );
      aim.hidden = aimLabel.hidden = !next?.aim;
      aim.setAttribute("aria-label", next?.aim ?? "");
      aimLabel.textContent = next?.aim ?? "";
      actions.hidden = !next?.a && !next?.b;
      actions.toggleAttribute("data-pressure", Boolean(next?.pressure));
      a.hidden = !next?.a;
      b.hidden = !next?.b;
      a.textContent = next?.a ?? "";
      b.textContent = next?.b ?? "";
      for (const [label, element] of [[next?.a, a], [next?.b, b]] as const) {
        if (next?.pressure && label) element.setAttribute("aria-label", `${label}: tocca più in alto per aumentare l’intensità`);
        else element.removeAttribute("aria-label");
      }
    },
  };
}
