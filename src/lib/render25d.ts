/**
 * 2.5D renderer for the free pixel preview.
 *
 * Each scene is split into depth layers (sky, far, mid, ground, optional front).
 * Every layer is drawn crisp on its own 90x120 canvas, then placed on the target
 * with its own zoom and offset:
 *
 *   - A follow camera tracks the hero (a moving average of the hero position,
 *     so it is smooth and fully determined by t: stills and recordings repeat).
 *   - The camera eases in (zooms) over the first 2 seconds, so it feels like a
 *     dolly move into the place.
 *   - Near layers zoom and pan more than far layers. That is the parallax.
 *   - Offsets are clamped so a full-width layer never shows its edge.
 */
import { H, W, ctx2d, makeCanvas, type G } from "./pixel";
import type { SceneDef } from "@/scenes/types";
import { renderDiorama } from "./render3d";

export interface CameraState {
  x: number;
  y: number;
  zoom: number;
}

export const CAMERA = {
  /** Zoom at t = 0 and after the ease-in. 1 = the whole 90x120 world. */
  zoomFrom: 1.1,
  zoomTo: 1.26,
  easeSeconds: 2,
  /** Seconds of hero history the camera averages over (higher = lazier camera). */
  lag: 0.5,
  /** How strongly each layer follows the camera, scaled by its depth. */
  panX: 0.9,
  panY: 0.5,
} as const;

const easeOutCubic = (p: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, p)), 3);

export function cameraAt(scene: SceneDef, t: number): CameraState {
  const n = 8;
  let x = 0;
  let y = 0;
  for (let i = 0; i < n; i++) {
    const p = scene.preview.heroAt(Math.max(0, t - (CAMERA.lag * i) / n));
    x += p.x + 7; // head is 14px wide; aim at its centre
    y += p.y + 12;
  }
  const zoom = CAMERA.zoomFrom + (CAMERA.zoomTo - CAMERA.zoomFrom) * easeOutCubic(t / CAMERA.easeSeconds);
  return { x: x / n, y: y / n, zoom };
}

/** Where a layer of a given depth sits for this camera: its scale and the world point at screen centre. */
export function layerView(cam: CameraState, depth: number): { scale: number; cx: number; cy: number } {
  const scale = 1 + (cam.zoom - 1) * (0.3 + 0.7 * depth);
  const maxX = (W / 2) * (1 - 1 / scale);
  const maxY = (H / 2) * (1 - 1 / scale);
  const clamp = (v: number, m: number) => Math.max(-m, Math.min(m, v));
  const cx = W / 2 + clamp((cam.x - W / 2) * CAMERA.panX * depth, maxX);
  const cy = H / 2 + clamp((cam.y - H / 2) * CAMERA.panY * depth, maxY);
  return { scale, cx, cy };
}

/** The hero layer is drawn at this multiple of the 90x120 grid so the face keeps detail. */
export const HERO_SCALE = 4;

const scratch: Record<number, { c: HTMLCanvasElement; g: G }> = {};
function layerCanvas(scale = 1): { c: HTMLCanvasElement; g: G } {
  if (!scratch[scale]) {
    const c = makeCanvas(W * scale, H * scale);
    scratch[scale] = { c, g: ctx2d(c) };
  }
  return scratch[scale]!;
}

export interface ComposeOptions {
  face: CanvasImageSource | null;
  withHero?: boolean;
  /** false = flat 2D (no camera), used for tiny thumbnails if needed. */
  camera?: boolean;
}

/**
 * Draw `scene` at time `t` onto any target canvas (3:4). Uses the 3D diorama
 * (real perspective, orbiting camera) and falls back to flat 2D without WebGL.
 */
export function composeScene(target: G, scene: SceneDef, t: number, opts: ComposeOptions): void {
  if (opts.camera !== false && renderDiorama(target, scene, t, opts)) return;
  composeFlat(target, scene, t, opts);
}

/** Flat 2.5D version: layered parallax with a follow camera, no WebGL needed. */
export function composeFlat(target: G, scene: SceneDef, t: number, opts: ComposeOptions): void {
  const tw = target.canvas.width;
  const th = target.canvas.height;
  const k = tw / W;
  const cam = opts.camera === false ? { x: W / 2, y: H / 2, zoom: 1 } : cameraAt(scene, t);
  const { c, g } = layerCanvas();

  target.imageSmoothingEnabled = false;
  target.clearRect(0, 0, tw, th);

  const place = (src: HTMLCanvasElement, depth: number) => {
    const v = layerView(cam, depth);
    const s = v.scale * k;
    target.drawImage(src, tw / 2 - v.cx * s, th / 2 - v.cy * s, W * s, H * s);
  };

  const drawLayer = (depth: number, fn: (g: G) => void, scale = 1) => {
    const L = scale === 1 ? { c, g } : layerCanvas(scale);
    L.g.setTransform(1, 0, 0, 1, 0, 0);
    L.g.clearRect(0, 0, L.c.width, L.c.height);
    L.g.setTransform(scale, 0, 0, scale, 0, 0);
    L.g.imageSmoothingEnabled = false;
    fn(L.g);
    // Only smooth when shrinking a hi-res hero layer onto a small target.
    target.imageSmoothingEnabled = scale > 1 && k < scale;
    place(L.c, depth);
    target.imageSmoothingEnabled = false;
  };

  const p = scene.preview;
  const back = p.layers.filter((l) => l.name !== "front");
  const front = p.layers.filter((l) => l.name === "front");
  for (const l of back) drawLayer(l.depth, (g2) => l.draw(g2, t));
  if (opts.withHero !== false) drawLayer(p.heroDepth, (g2) => p.drawHero(g2, t, opts.face, scene.shirt), HERO_SCALE);
  for (const l of front) drawLayer(l.depth, (g2) => l.draw(g2, t));
  if (p.overlay) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, H);
    p.overlay(g, t);
    target.drawImage(c, 0, 0, tw, th);
  }
}
