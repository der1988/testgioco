const bitmap: Record<string, string> = {
  A: "2|5|7|5|5",
  B: "6|5|6|5|6",
  C: "3|4|4|4|3",
  D: "6|5|5|5|6",
  E: "7|4|6|4|7",
  F: "7|4|6|4|4",
  G: "3|4|5|5|3",
  H: "5|5|7|5|5",
  I: "7|2|2|2|7",
  J: "1|1|1|5|2",
  K: "5|5|6|5|5",
  L: "4|4|4|4|7",
  M: "5|7|7|5|5",
  N: "5|7|7|7|5",
  O: "2|5|5|5|2",
  P: "6|5|6|4|4",
  Q: "2|5|5|7|3",
  R: "6|5|6|5|5",
  S: "3|4|2|1|6",
  T: "7|2|2|2|2",
  U: "5|5|5|5|7",
  V: "5|5|5|5|2",
  W: "5|5|7|7|5",
  X: "5|5|2|5|5",
  Y: "5|5|2|2|2",
  Z: "7|1|2|4|7",
  0: "7|5|5|5|7",
  1: "2|6|2|2|7",
  2: "6|1|2|4|7",
  3: "6|1|2|1|6",
  4: "5|5|7|1|1",
  5: "7|4|6|1|6",
  6: "3|4|7|5|7",
  7: "7|1|2|2|2",
  8: "7|5|7|5|7",
  9: "7|5|7|1|6",
  ".": "0|0|0|0|2",
  ":": "0|2|0|2|0",
  ">": "4|2|1|2|4",
  "?": "6|1|2|0|2",
  "!": "2|2|2|0|2",
  "+": "0|2|7|2|0",
  "-": "0|0|7|0|0",
  "/": "1|1|2|4|4",
  "%": "4|1|2|4|1",
  ",": "0|0|0|2|4",
  "'": "2|4|0|0|0",
};
const font = Object.fromEntries(
  Object.entries(bitmap).map(([letter, glyph]) => [
    letter,
    glyph.split("|").map(Number),
  ]),
);

export class Pixels {
  constructor(readonly c: CanvasRenderingContext2D) {}
  rect(x: number, y: number, w: number, h: number, color: string) {
    if (w <= 0 || h <= 0) return;
    this.c.fillStyle = color;
    this.c.fillRect(
      Math.round(x),
      Math.round(y),
      Math.max(1, Math.round(w)),
      Math.max(1, Math.round(h)),
    );
  }
  line(x: number, y: number, x2: number, y2: number, color: string, width = 1) {
    const steps = Math.ceil(Math.max(Math.abs(x2 - x), Math.abs(y2 - y)));
    for (let i = 0; i <= steps; i++) {
      const t = i / Math.max(1, steps);
      this.rect(
        x + (x2 - x) * t - (width - 1) / 2,
        y + (y2 - y) * t - (width - 1) / 2,
        width,
        width,
        color,
      );
    }
  }
  disk(x: number, y: number, r: number, color: string) {
    const size = Math.max(1, Math.round(r));
    for (let row = -size; row <= size; row++) {
      const span = Math.floor(Math.sqrt(size * size - row * row));
      this.rect(x - span, y + row, 2 * span + 1, 1, color);
    }
  }
  ring(x: number, y: number, r: number, color: string) {
    const count = Math.min(440, Math.max(10, Math.ceil(r * 6)));
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      this.rect(x + Math.cos(angle) * r, y + Math.sin(angle) * r, 1, 1, color);
    }
  }
  text(
    value: string,
    x: number,
    y: number,
    color = "#f1eddd",
    scale = 1,
    align: "left" | "center" | "right" = "left",
  ) {
    const width = (value.length * 4 - 1) * scale;
    x -= align === "center" ? width / 2 : align === "right" ? width : 0;
    for (const letter of value.toUpperCase()) {
      font[letter]?.forEach((bits, row) => {
        for (let col = 0; col < 3; col++)
          if (bits & (4 >> col))
            this.rect(x + col * scale, y + row * scale, scale, scale, color);
      });
      x += 4 * scale;
    }
  }
}
