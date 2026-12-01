/**
 * Face crop. Pure geometry here (unit tested), canvas work in cropToCanvas().
 *
 * If the browser has the FaceDetector API (Chrome with the Shape Detection API),
 * we use its box. Otherwise we guess: selfies put the face near the centre and a
 * bit above the middle.
 */

/**
 * Face sizes. The hero head is 14 world pixels and the hero layer is drawn at 4x
 * (56 screen pixels), so a 28px face lands on exact 2x2 blocks: real pixel art,
 * readable, not a pasted photo. `levels` is colour steps per channel.
 */
export const FACE_PX = { hero: 28, thumb: 96, levels: 6 } as const;

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CropOptions {
  /** How much bigger than the face box the crop is. 1.6 = the head plus some hair and chin. */
  margin?: number;
  /** Shift the crop up by this fraction of its size, to keep hair in. */
  lift?: number;
}

/** A square crop, inside the image, around the face (or a best guess). */
export function faceCropRect(imgW: number, imgH: number, face?: Box | null, opts: CropOptions = {}): Box {
  if (!(imgW > 0 && imgH > 0)) throw new Error("Image has no size");
  const margin = opts.margin ?? 1.6;
  const lift = opts.lift ?? 0.08;
  const short = Math.min(imgW, imgH);

  let side: number;
  let cx: number;
  let cy: number;
  if (face && face.w > 0 && face.h > 0) {
    side = Math.max(face.w, face.h) * margin;
    cx = face.x + face.w / 2;
    cy = face.y + face.h / 2 - side * lift;
  } else {
    // No detector: the middle 62% of the short side, a third of the way down.
    side = short * 0.62;
    cx = imgW / 2;
    cy = Math.max(0, (imgH - side) * 0.32) + side / 2;
  }

  side = Math.min(side, short);
  const x = Math.min(Math.max(0, cx - side / 2), imgW - side);
  const y = Math.min(Math.max(0, cy - side / 2), imgH - side);
  return { x: Math.round(x), y: Math.round(y), w: Math.round(side), h: Math.round(side) };
}

/** Round a value to `levels` steps (used to posterize the pixel face). */
export function quantize(v: number, levels: number): number {
  const st = 255 / (levels - 1);
  return Math.round(Math.round(v / st) * st);
}

/** True when pixel (x, y) of an n x n grid is inside the round face mask. */
export function inCircle(x: number, y: number, n: number): boolean {
  const c0 = (n - 1) / 2;
  const r = n / 2 + 0.3;
  return (x - c0) ** 2 + (y - c0) ** 2 <= r * r;
}

type Detector = { detect(src: CanvasImageSource): Promise<Array<{ boundingBox: DOMRectReadOnly }>> };

/** Find the biggest face with the browser's FaceDetector, if there is one. */
export async function detectFace(img: CanvasImageSource): Promise<Box | null> {
  const FD = (globalThis as unknown as { FaceDetector?: new (o: object) => Detector }).FaceDetector;
  if (!FD) return null;
  try {
    const faces = await new FD({ fastMode: true, maxDetectedFaces: 3 }).detect(img);
    let best: Box | null = null;
    for (const f of faces) {
      const b = f.boundingBox;
      if (!best || b.width * b.height > best.w * best.h) best = { x: b.x, y: b.y, w: b.width, h: b.height };
    }
    return best;
  } catch {
    return null;
  }
}

/** Crop `img` to `box` and scale it to an `n` x `n` canvas. */
export function cropToCanvas(img: CanvasImageSource, box: Box, n: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = n;
  c.height = n;
  const g = c.getContext("2d")!;
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";
  g.drawImage(img, box.x, box.y, box.w, box.h, 0, 0, n, n);
  return c;
}

/**
 * Turn a face crop into n x n pixel art that blends into the sprite:
 *   1. area-average down to n x n (smooth downsample, no aliasing),
 *   2. lift saturation and contrast a little, like hand-picked sprite colours,
 *   3. posterize to `levels` steps per channel (a small palette),
 *   4. darken the outer ring so the face melts into the head outline,
 *   5. cut it round.
 */
export function pixelFace(src: HTMLCanvasElement, n: number, levels: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = n;
  c.height = n;
  const g = c.getContext("2d")!;
  // Step down in halves for a clean area average.
  let cur: HTMLCanvasElement = src;
  while (cur.width / 2 > n) {
    const h = document.createElement("canvas");
    h.width = Math.round(cur.width / 2);
    h.height = Math.round(cur.height / 2);
    const hg = h.getContext("2d")!;
    hg.imageSmoothingEnabled = true;
    hg.imageSmoothingQuality = "high";
    hg.drawImage(cur, 0, 0, h.width, h.height);
    cur = h;
  }
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";
  g.drawImage(cur, 0, 0, n, n);
  const d = g.getImageData(0, 0, n, n);
  const a = d.data;
  const c0 = (n - 1) / 2;
  const rr = n / 2 + 0.3;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4;
      const [r, gg, b] = stylize(a[i]!, a[i + 1]!, a[i + 2]!);
      const edge = Math.sqrt((x - c0) ** 2 + (y - c0) ** 2) / rr; // 0 centre .. 1 rim
      const shade = edge > 0.86 ? 0.72 : 1;
      a[i] = levels < 256 ? quantize(r * shade, levels) : r;
      a[i + 1] = levels < 256 ? quantize(gg * shade, levels) : gg;
      a[i + 2] = levels < 256 ? quantize(b * shade, levels) : b;
      a[i + 3] = inCircle(x, y, n) ? 255 : 0;
    }
  g.putImageData(d, 0, 0);
  return c;
}

/** A touch more saturation and contrast, so posterized colours read as sprite colours. */
export function stylize(r: number, g: number, b: number, sat = 1.25, contrast = 1.12): [number, number, number] {
  const l = 0.299 * r + 0.587 * g + 0.114 * b;
  const f = (v: number) => {
    const s = l + (v - l) * sat;
    return Math.max(0, Math.min(255, (s - 128) * contrast + 128));
  };
  return [f(r), f(g), f(b)];
}

/** A drawn sample face, for people who don't want to use a photo. */
export function sampleFace(n: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = n;
  c.height = n;
  const g = c.getContext("2d")!;
  const k = n / 14;
  const p = (x: number, y: number, w: number, h: number, col: string) => {
    g.fillStyle = col;
    g.fillRect(Math.round(x * k), Math.round(y * k), Math.ceil(w * k), Math.ceil(h * k));
  };
  p(1, 1, 12, 12, "#f1c27d"); p(1, 0, 12, 4, "#2b1d14"); p(0, 2, 2, 6, "#2b1d14"); p(12, 2, 2, 6, "#2b1d14");
  p(4, 6, 2, 2, "#23212b"); p(8, 6, 2, 2, "#23212b"); p(3, 9, 2, 1, "#ffadad"); p(9, 9, 2, 1, "#ffadad");
  p(5, 10, 4, 1, "#c0392b");
  const d = g.getImageData(0, 0, n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!inCircle(x, y, n)) d.data[(y * n + x) * 4 + 3] = 0;
  g.putImageData(d, 0, 0);
  return c;
}
