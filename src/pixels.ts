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
    this.c.strokeStyle = color;
    this.c.lineWidth = width;
    this.c.lineCap = "round";
    this.c.beginPath();
    this.c.moveTo(x, y);
    this.c.lineTo(x2, y2);
    this.c.stroke();
  }
  disk(x: number, y: number, r: number, color: string) {
    this.c.fillStyle = color;
    this.c.beginPath();
    this.c.arc(x, y, Math.max(0.5, r), 0, Math.PI * 2);
    this.c.fill();
  }
  ring(x: number, y: number, r: number, color: string) {
    this.c.strokeStyle = color;
    this.c.lineWidth = 0.65;
    this.c.beginPath();
    this.c.arc(x, y, Math.max(0.5, r), 0, Math.PI * 2);
    this.c.stroke();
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
