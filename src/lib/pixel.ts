/* Tiny pixel-art helpers shared by the booth screen, scene cards and the print.
   Everything is drawn on a 90x120 grid and scaled up with nearest-neighbour. */

export const W = 90;
export const H = 120;

export type G = CanvasRenderingContext2D;

/** Seeded PRNG (mulberry32) so scenes look the same every frame. */
export function R(seed: number): () => number {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rect(g: G, x: number, y: number, w: number, h: number, c: string): void {
  g.fillStyle = c;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** Horizontal colour bands from y0 to y1. */
export function bands(g: G, cs: string[], y0: number, y1: number, x0 = 0, w = W): void {
  const h = (y1 - y0) / cs.length;
  cs.forEach((c, i) => rect(g, x0, y0 + i * h, w, Math.ceil(h) + 1, c));
}

/* 3x5 pixel font */
const F: Record<string, string> = {
  A: "010101111101101", B: "110101110101110", C: "011100100100011", D: "110101101101110",
  E: "111100110100111", F: "111100110100100", G: "011100101101011", H: "101101111101101",
  I: "111010010010111", J: "001001001101010", K: "101101110101101", L: "100100100100111",
  M: "101111111101101", N: "110101101101101", O: "010101101101010", P: "110101110100100",
  Q: "010101101110011", R: "110101110101101", S: "011100010001110", T: "111010010010010",
  U: "101101101101111", V: "101101101101010", W: "101101111111101", X: "101101010101101",
  Y: "101101010010010", Z: "111001010100111",
  "0": "111101101101111", "1": "010110010010111", "2": "110001010100111", "3": "110001010001110",
  "4": "101101111001001", "5": "111100110001110", "6": "011100111101111", "7": "111001010010010",
  "8": "111101111101111", "9": "111101111001110",
  "'": "010010000000000", "!": "010010010000010", ".": "000000000000010", "-": "000000111000000",
  "%": "101001010100101", "?": "110001010000010", " ": "000000000000000",
};

export function text(g: G, s: string, x: number, y: number, k: number, c: string): void {
  g.fillStyle = c;
  for (const ch of s) {
    const b = F[ch] ?? F[" "]!;
    for (let i = 0; i < 15; i++) {
      if (b[i] === "1") g.fillRect(x + (i % 3) * k, y + Math.floor(i / 3) * k, k, k);
    }
    x += 4 * k;
  }
}

export function textW(s: string, k: number): number {
  return s.length * 4 * k - k;
}

export function centerText(g: G, s: string, y: number, k: number, c: string): void {
  text(g, s, Math.round((W - textW(s, k)) / 2), y, k, c);
}

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

export function ctx2d(c: HTMLCanvasElement): G {
  const g = c.getContext("2d");
  if (!g) throw new Error("2D canvas is not available");
  g.imageSmoothingEnabled = false;
  return g;
}
