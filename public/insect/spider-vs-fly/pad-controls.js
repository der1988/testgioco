// Port from Spider vs Fly, der1988/spider@cf9dc8090318d56802edff8d2d5eefb3c5e9e7ee (src/pad-controls.ts).
export function readLeftStick(pad) {
    return {
        x: pad.axes[0] ?? 0,
        y: pad.axes[1] ?? 0
    };
}
export function samplePlayStation(pad, previous) {
    const shoulders = {
        l1: !!pad.buttons[4]?.pressed,
        r1: !!pad.buttons[5]?.pressed
    };
    const x = pad.axes[2] ?? 0;
    const y = pad.axes[3] ?? 0;
    const length = Math.hypot(x, y);
    return {
        shoulders,
        movement: readLeftStick(pad),
        aim: length >= .22 ? {
            x: x / length,
            y: y / length
        } : undefined,
        jump: !!previous && shoulders.l1 && !previous.l1,
        fire: !!previous && shoulders.r1 && !previous.r1
    };
}
export function silkMotion({ x, y }, wasDown) {
    const down = wasDown ? y > .55 : y > .65 && y > Math.abs(x) + .17;
    return {
        down,
        detach: down && !wasDown,
        reel: y < -.5
    };
}
