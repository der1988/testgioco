export type MarineGlowPaint = (x: number, y: number, width: number, height: number, color: string) => void;
export type MarineGlowSplash = { x: number; age: number; power: number };
export function drawMarineGlowHabitat(paint: MarineGlowPaint, time?: number, surface?: number): void;
export function drawMarineGlowSurface(paint: MarineGlowPaint, time: number, surface: number, splashes?: readonly MarineGlowSplash[]): void;
