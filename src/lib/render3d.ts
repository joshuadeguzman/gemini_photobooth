/**
 * Free preview with real perspective: the scene becomes a small diorama in three.js.
 *
 *   - Each layer (sky, far, mid, ground, front) is a card at its own distance.
 *     At the resting camera every card lines up exactly like the flat 2D picture.
 *   - The ground card tilts back around its horizon row, so it recedes into the
 *     distance like a real floor.
 *   - The hero stands on a billboard card that always faces the camera.
 *   - The camera follows the hero, pushes in over the first 2 seconds and slowly
 *     orbits, so near layers sweep past far ones: real parallax, not a flat slide.
 *
 * Layers are still drawn with the 2D pixel helpers, then used as textures with
 * nearest-neighbour filtering. The 3D view itself renders at the target's full
 * resolution, so edges and perspective stay smooth while the art stays crisp.
 *
 * One shared WebGL renderer draws every target (booth screen, cards, print,
 * exports). If WebGL is missing, callers fall back to the flat 2D renderer.
 */
import * as THREE from "three";
import { H, W, ctx2d, makeCanvas, type G } from "./pixel";
import type { PreviewLayer, SceneDef } from "@/scenes/types";

export const ORBIT = {
  /** Vertical field of view in degrees. */
  fov: 38,
  /** Camera distance from the near plane of the diorama. */
  camZ: 7,
  /** Distance range for layers: depth 1 sits at `near`, depth 0 at `far`. */
  near: 1.2,
  far: 22,
  /** Orbit swing in radians and its speed. */
  yaw: 0.26,
  yawSpeed: 0.45,
  /** Push-in: fraction of the distance covered over `easeSeconds`. */
  push: 0.16,
  easeSeconds: 2,
  /** How far the camera's aim follows the hero (0 = fixed, 1 = locked on). */
  follow: 0.55,
  /** How far the ground tilts back from vertical, in radians. */
  groundTilt: 1.15,
  /** Hero texture resolution, as a multiple of the 90x120 grid. */
  heroScale: 4,
} as const;

const distFor = (depth: number) => ORBIT.far - (ORBIT.far - ORBIT.near) * depth;
const easeOut = (p: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, p)), 3);
const halfTan = Math.tan(((ORBIT.fov / 2) * Math.PI) / 180);

/** Height (world units) of a card at this depth so it exactly fills the resting view. */
function cardHeight(depth: number): number {
  return 2 * (ORBIT.camZ + distFor(depth)) * halfTan;
}

interface Card {
  layer: PreviewLayer | "hero";
  canvas: HTMLCanvasElement;
  g: G;
  tex: THREE.CanvasTexture;
  obj: THREE.Object3D;
  mesh: THREE.Mesh;
  depth: number;
}

interface Diorama {
  scene: THREE.Scene;
  cards: Card[];
  hero: Card;
  overlay?: { canvas: HTMLCanvasElement; g: G };
}

let renderer: THREE.WebGLRenderer | null = null;
let failed = false;
const camera = new THREE.PerspectiveCamera(ORBIT.fov, W / H, 0.05, 200);
const dioramas = new Map<string, Diorama>();

function getRenderer(): THREE.WebGLRenderer | null {
  if (failed) return null;
  if (renderer) return renderer;
  try {
    const c = document.createElement("canvas");
    renderer = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: false, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    return renderer;
  } catch {
    failed = true;
    return null;
  }
}

function texFor(canvas: HTMLCanvasElement, wide: boolean, smooth = false): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas);
  // The sky is smoothed into a soft gradient; everything else keeps crisp pixels.
  t.magFilter = smooth ? THREE.LinearFilter : THREE.NearestFilter;
  t.minFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  if (wide) {
    // Backdrops repeat (mirrored) sideways so the orbit never shows an edge.
    t.wrapS = THREE.MirroredRepeatWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
  }
  return t;
}

/** Wide layers are 3x wider (mirrored) and a bit taller (edge rows stretched). */
const WIDE_X = 3;
const TALL_Y = 1.5;

function build(sd: SceneDef): Diorama {
  const scene = new THREE.Scene();
  const p = sd.preview;
  const cards: Card[] = [];
  const floorRow = p.floorRow ?? 96;

  const makeCard = (layer: PreviewLayer | "hero", depth: number, scale: number): Card => {
    const canvas = makeCanvas(W * scale, H * scale);
    const g = ctx2d(canvas);
    const isHero = layer === "hero";
    const name = isHero ? "hero" : layer.name;
    const wide = name === "sky" || name === "far" || name === "ground";
    const tex = texFor(canvas, wide, name === "sky");
    const h = cardHeight(depth);
    const w = (h * W) / H;
    // The hero and front layers always draw over the tilted floor (it would hide their feet).
    const onTop = isHero || name === "front";
    const mat = new THREE.MeshBasicMaterial({
      map: tex, transparent: true, alphaTest: 0.02, side: THREE.DoubleSide,
      depthWrite: !onTop, depthTest: !onTop,
    });
    let mesh: THREE.Mesh;
    const obj = new THREE.Group();
    const z = -distFor(depth);

    if (name === "ground") {
      // Only the rows below the horizon, tilted back so they recede like a floor.
      const frac = (H - floorRow) / H;
      const gh = h * frac * 2.4; // longer, so the floor reaches past the bottom of the frame
      mesh = new THREE.Mesh(new THREE.PlaneGeometry(w * WIDE_X, gh), mat);
      tex.repeat.set(WIDE_X, frac);
      tex.offset.set(-(WIDE_X - 1) / 2, 0);
      mesh.position.set(0, -gh / 2, 0);
      obj.add(mesh);
      obj.position.set(0, h / 2 - (floorRow / H) * h, z);
      obj.rotation.x = -ORBIT.groundTilt;
    } else if (wide) {
      mesh = new THREE.Mesh(new THREE.PlaneGeometry(w * WIDE_X, h * TALL_Y), mat);
      tex.repeat.set(WIDE_X, TALL_Y);
      tex.offset.set(-(WIDE_X - 1) / 2, -(TALL_Y - 1) / 2);
      obj.add(mesh);
      obj.position.set(0, 0, z);
    } else {
      mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      obj.add(mesh);
      obj.position.set(0, 0, z);
    }
    mesh.renderOrder = isHero ? 1000 : name === "front" ? 1001 : Math.round(depth * 100);
    scene.add(obj);
    return { layer, canvas, g, tex, obj, mesh, depth };
  };

  // The ground's rows above the horizon are cut away, so keep the full image on a
  // vertical "far ground" card too: it fills the gap between horizon and floor.
  for (const l of p.layers.filter((l) => l.name !== "front")) {
    if (l.name === "ground") cards.push(makeCard({ ...l, name: "mid" }, Math.min(l.depth, 0.92) - 0.06, 1));
    cards.push(makeCard(l, l.depth, 1));
  }
  const hero = makeCard("hero", p.heroDepth, ORBIT.heroScale);
  for (const l of p.layers.filter((l) => l.name === "front")) cards.push(makeCard(l, Math.min(l.depth, 1.12), 1));

  let overlay: Diorama["overlay"];
  if (p.overlay) {
    const c = makeCanvas(W, H);
    overlay = { canvas: c, g: ctx2d(c) };
  }
  return { scene, cards, hero, overlay };
}

/** World position of a 90x120 pixel on the card at this depth (resting view). */
function worldOf(px: number, py: number, depth: number): THREE.Vector3 {
  const h = cardHeight(depth);
  const s = h / H;
  return new THREE.Vector3((px - W / 2) * s, (H / 2 - py) * s, -distFor(depth));
}

function heroFocus(sd: SceneDef, t: number): { x: number; y: number } {
  // Average the hero over the last half second so the camera glides.
  let x = 0, y = 0;
  const n = 6;
  for (let i = 0; i < n; i++) {
    const p = sd.preview.heroAt(Math.max(0, t - (0.5 * i) / n));
    x += p.x + 7;
    y += p.y + 14;
  }
  return { x: x / n, y: y / n };
}

export interface Render3DOptions {
  face: CanvasImageSource | null;
  withHero?: boolean;
}

/** Render the scene at time t into `target`. Returns false if WebGL is unavailable. */
export function renderDiorama(target: G, sd: SceneDef, t: number, opts: Render3DOptions): boolean {
  const r = getRenderer();
  if (!r) return false;
  let d = dioramas.get(sd.id);
  if (!d) {
    d = build(sd);
    dioramas.set(sd.id, d);
  }

  // Redraw every layer texture for this moment.
  for (const c of d.cards) {
    const l = c.layer as PreviewLayer;
    c.g.setTransform(1, 0, 0, 1, 0, 0);
    c.g.clearRect(0, 0, c.canvas.width, c.canvas.height);
    c.g.imageSmoothingEnabled = false;
    l.draw(c.g, t);
    c.tex.needsUpdate = true;
  }
  const hc = d.hero;
  hc.g.setTransform(1, 0, 0, 1, 0, 0);
  hc.g.clearRect(0, 0, hc.canvas.width, hc.canvas.height);
  hc.obj.visible = opts.withHero !== false;
  if (hc.obj.visible) {
    hc.g.setTransform(ORBIT.heroScale, 0, 0, ORBIT.heroScale, 0, 0);
    hc.g.imageSmoothingEnabled = false;
    sd.preview.drawHero(hc.g, t, opts.face, sd.shirt);
    hc.tex.needsUpdate = true;
  }

  // Camera: aim at the hero, push in, orbit.
  const f = heroFocus(sd, t);
  const focus = worldOf(f.x, f.y, sd.preview.heroDepth);
  const center = worldOf(W / 2, H / 2, sd.preview.heroDepth);
  const aim = center.clone().lerp(focus, ORBIT.follow);
  const rest = ORBIT.camZ + distFor(sd.preview.heroDepth);
  const dist = rest * (1 - ORBIT.push * easeOut(t / ORBIT.easeSeconds));
  const yaw = Math.sin(t * ORBIT.yawSpeed) * ORBIT.yaw;
  camera.position.set(aim.x + Math.sin(yaw) * dist, aim.y + 0.35, aim.z + Math.cos(yaw) * dist);
  camera.lookAt(aim);
  // Hero card always faces the camera, pivoting around its own centre.
  hc.obj.quaternion.copy(camera.quaternion);

  const tw = target.canvas.width, th = target.canvas.height;
  camera.aspect = tw / th;
  camera.updateProjectionMatrix();
  r.setSize(tw, th, false);
  r.render(d.scene, camera);
  target.imageSmoothingEnabled = true;
  target.drawImage(r.domElement, 0, 0, tw, th);
  target.imageSmoothingEnabled = false;

  if (d.overlay && sd.preview.overlay) {
    const o = d.overlay;
    o.g.clearRect(0, 0, W, H);
    sd.preview.overlay(o.g, t);
    target.drawImage(o.canvas, 0, 0, tw, th);
  }
  return true;
}
