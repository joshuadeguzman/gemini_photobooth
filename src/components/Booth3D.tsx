"use client";
/**
 * The 3D pixel arcade booth (three.js). Rendered at 1/2 or 1/3 resolution and scaled
 * up with nearest-neighbour, so it looks like pixel art. Drag to turn it.
 *
 * The booth screen is a 90x120 canvas texture. The parent draws on it through
 * `onTick`, which runs about 15 times a second.
 */
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { H, W, ctx2d, makeCanvas, rect, text, textW } from "@/lib/pixel";

/** What the booth should be doing right now. The parent mutates this; the loop reads it. */
export interface BoothShow {
  /** Countdown: bulbs chase faster and the LED blinks. */
  fast: boolean;
  /** Generating: lights flicker inside the booth and the curtain glows. */
  glow: boolean;
  /** Show mode: the camera moves in closer. */
  zoom: boolean;
  /** Print slide-out progress 0..1, or -1 for no print. */
  print: number;
  /** The picture on the printed strip (3:4). */
  paper: HTMLCanvasElement | null;
}

export interface BoothProps {
  /** Draw the booth screen (90x120). Also a good place to animate other canvases. */
  onTick: (screen: CanvasRenderingContext2D, t: number) => void;
  showRef: React.RefObject<BoothShow>;
}

export function Booth3D({ onTick, showRef }: BoothProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const cvRef = useRef<HTMLCanvasElement>(null);
  const tickRef = useRef(onTick);
  tickRef.current = onTick;

  useEffect(() => {
    const box = boxRef.current!;
    const cv = cvRef.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: false, alpha: true });
    } catch {
      // No WebGL: keep the screen updating so the rest of the app still works.
      const scr = makeCanvas(W, H);
      const sg = ctx2d(scr);
      const id = setInterval(() => tickRef.current(sg, performance.now() / 1000), 66);
      return () => clearInterval(id);
    }
    renderer.setPixelRatio(1);
    renderer.setClearColor(0x000000, 0);
    renderer.localClippingEnabled = true;

    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    scene.add(new THREE.HemisphereLight(0xffffff, 0xd9c7a7, 2.6));
    const dl = new THREE.DirectionalLight(0xffffff, 1.6);
    dl.position.set(4, 8, 6);
    scene.add(dl);

    const G = new THREE.Group();
    scene.add(G);
    const disposables: Array<{ dispose(): void }> = [];
    const M = (c: number) => {
      const m = new THREE.MeshLambertMaterial({ color: c });
      disposables.push(m);
      return m;
    };
    const B = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      disposables.push(geo);
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      G.add(m);
      return m;
    };

    B(4.6, 0.25, 2.6, M(0xe7dfcf), 0.6, 0.12, 0);
    const bodyMat = M(0xffcf4a);
    B(2.6, 3.7, 1.8, bodyMat, 0, 2.1, 0);
    B(2.7, 0.2, 1.9, M(0x2ec4b6), 0, 0.33, 0);
    B(2.7, 0.2, 1.9, M(0x2ec4b6), 0, 3.95, 0);
    B(1.62, 2.06, 0.08, M(0x23212b), 0, 2.35, 0.92);

    // the screen
    const scr = makeCanvas(W, H);
    const sg = ctx2d(scr);
    const stex = new THREE.CanvasTexture(scr);
    stex.magFilter = THREE.NearestFilter;
    stex.minFilter = THREE.NearestFilter;
    stex.generateMipmaps = false;
    stex.colorSpace = THREE.SRGBColorSpace;
    const screenMat = new THREE.MeshBasicMaterial({ map: stex });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 1.89), screenMat);
    screen.position.set(0, 2.35, 0.97);
    G.add(screen);

    // lens and LED
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.18, 12), M(0x23212b));
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 3.62, 0.95);
    G.add(ring);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.2, 10), new THREE.MeshBasicMaterial({ color: 0x3a86ff }));
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, 3.62, 0.98);
    G.add(lens);
    const ledMat = new THREE.MeshBasicMaterial({ color: 0xef476f });
    B(0.08, 0.08, 0.05, ledMat, 0.42, 3.62, 0.93);
    B(1.1, 0.12, 0.06, M(0x23212b), 0, 0.95, 0.92);

    // marquee with a pixel sign
    const mc = makeCanvas(32, 8);
    const mg = ctx2d(mc);
    rect(mg, 0, 0, 32, 8, "#ef476f");
    text(mg, "SMILE!", (32 - textW("SMILE!", 1)) / 2, 2, 1, "#fffdf8");
    const mtex = new THREE.CanvasTexture(mc);
    mtex.magFilter = THREE.NearestFilter;
    mtex.minFilter = THREE.NearestFilter;
    mtex.generateMipmaps = false;
    mtex.colorSpace = THREE.SRGBColorSpace;
    const pinkM = M(0xef476f);
    const mq = new THREE.Mesh(new THREE.BoxGeometry(3, 0.7, 0.5), [pinkM, pinkM, pinkM, pinkM, new THREE.MeshBasicMaterial({ map: mtex }), pinkM]);
    mq.position.set(0, 4.45, 0.55);
    G.add(mq);
    const bulbs: THREE.MeshBasicMaterial[] = [];
    for (const y of [4.86, 4.04])
      for (let i = 0; i < 10; i++) {
        const m = new THREE.MeshBasicMaterial({ color: 0xfff3b0 });
        bulbs.push(m);
        B(0.12, 0.12, 0.06, m, -1.35 + i * 0.3, y, 0.8);
      }

    // curtain booth and stool
    B(0.12, 3.9, 0.12, M(0x23212b), 1.45, 2.2, -0.7);
    B(0.12, 3.9, 0.12, M(0x23212b), 2.95, 2.2, -0.7);
    B(1.6, 0.1, 0.1, M(0x23212b), 2.2, 4.1, -0.7);
    const slats: THREE.Mesh[] = [];
    const slatMats: THREE.MeshLambertMaterial[] = [];
    for (let i = 0; i < 9; i++) {
      const m = M(i % 2 ? 0xd63a5e : 0xef476f);
      slatMats.push(m);
      slats.push(B(0.17, 3.5, 0.08, m, 1.55 + i * 0.16, 2.3, -0.62));
    }

    // Lights inside the booth and in front of the screen. Off until the show starts.
    const inside = new THREE.PointLight(0xffd1e6, 0, 7, 1.4);
    inside.position.set(2.2, 2.6, 0.3);
    G.add(inside);
    const screenGlow = new THREE.PointLight(0x9fe8ff, 0, 5, 1.6);
    screenGlow.position.set(0, 2.4, 1.9);
    G.add(screenGlow);

    // The printed strip: slides out of the slot. Clipped so the part still inside the booth is hidden.
    let paperTex: THREE.CanvasTexture | null = null;
    const clip = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.93);
    const paperMat = new THREE.MeshBasicMaterial({ color: 0xfffdf8, side: THREE.DoubleSide, clippingPlanes: [clip] });
    const PW = 1.02, PH = 1.36;
    const paperGeo = new THREE.PlaneGeometry(PW, PH);
    paperGeo.translate(0, -PH / 2, 0); // top edge at the pivot
    const paper = new THREE.Mesh(paperGeo, paperMat);
    const paperPivot = new THREE.Group();
    paperPivot.position.set(0, 0.95, 0.93);
    paperPivot.rotation.x = -0.6; // hangs down and out over the front of the base
    paperPivot.add(paper);
    paperPivot.visible = false;
    G.add(paperPivot);
    let paperSrc: HTMLCanvasElement | null = null;
    disposables.push(paperGeo, paperMat);
    B(0.8, 0.12, 0.8, M(0x3a86ff), 2.2, 0.85, -0.4);
    B(0.12, 0.7, 0.12, M(0x23212b), 2.2, 0.45, -0.4);

    const size = () => {
      const w = box.clientWidth, h = box.clientHeight;
      // Render at 1/2 or 1/3 resolution for the chunky pixel look, but never so low
      // that the 90px-wide screen gets fewer than ~90 rendered pixels (text would break).
      // The screen is about a quarter of the view's width.
      const pix = Math.max(1, Math.min(3, Math.floor(w / 420)));
      renderer.setSize(Math.max(1, Math.round(w / pix)), Math.max(1, Math.round(h / pix)), false);
      cam.aspect = w / Math.max(1, h);
      cam.updateProjectionMatrix();
      // setSize clears the canvas. Draw again right away so resizes (first load,
      // layout slides) never show a blank frame.
      renderer.render(scene, cam);
    };
    const ro = new ResizeObserver(size);
    ro.observe(box);
    size();

    let rotT = -0.25, rot = -0.25;
    let drag: { x: number; r: number } | null = null;
    const down = (e: PointerEvent) => { drag = { x: e.clientX, r: rotT }; cv.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => { if (drag) rotT = Math.max(-1.1, Math.min(1.1, drag.r + (e.clientX - drag.x) / 160)); };
    const up = () => { drag = null; };
    cv.addEventListener("pointerdown", down);
    cv.addEventListener("pointermove", move);
    cv.addEventListener("pointerup", up);
    cv.addEventListener("pointercancel", up);

    let raf = 0, last = 0;
    /**
     * Camera framing that always fits the booth in the box, whatever its shape:
     * far enough back for both the height and the width. Rest frames booth +
     * curtain; show mode frames just the booth.
     */
    const tanV = Math.tan(((cam.fov / 2) * Math.PI) / 180);
    const FRAME = {
      rest: { cx: 0.7, cy: 2.45, halfW: 2.75, halfH: 2.75 },
      show: { cx: 0.15, cy: 2.45, halfW: 1.95, halfH: 2.7 },
    } as const;
    const camGoal = new THREE.Vector3(), look = new THREE.Vector3(0.7, 2.45, 0), lookGoal = new THREE.Vector3();
    const frameGoal = (zoom: boolean) => {
      const f = zoom ? FRAME.show : FRAME.rest;
      const dist = Math.max(f.halfH / tanV, f.halfW / (tanV * cam.aspect)) * 1.04;
      camGoal.set(f.cx, f.cy + 0.3, dist);
      lookGoal.set(f.cx, f.cy, 0);
    };
    frameGoal(false);
    cam.position.copy(camGoal);
    cam.lookAt(look);
    const loop = (ms: number) => {
      const t = ms / 1000;
      const show = showRef.current;
      // In show mode the booth faces you; otherwise it idles and can be dragged.
      const goal = show.zoom ? Math.sin(t * 0.6) * 0.05 : rotT + (drag ? 0 : Math.sin(t * 0.5) * 0.12);
      rot += (goal - rot) * 0.08;
      G.rotation.y = rot;
      frameGoal(show.zoom);
      cam.position.lerp(camGoal, 0.06);
      look.lerp(lookGoal, 0.06);
      cam.lookAt(look);

      // Flickering lights inside the booth while it "develops".
      const flick = show.glow ? 0.55 + 0.45 * Math.abs(Math.sin(t * 23) * Math.sin(t * 7.3 + 1.7)) : 0;
      inside.intensity = show.glow ? 6 * flick : show.fast ? 2.5 : 0;
      screenGlow.intensity = show.glow ? 3 + 2 * Math.sin(t * 9) : show.fast ? 3 : 0;
      slatMats.forEach((m) => m.emissive.setRGB(0.55 * flick, 0.12 * flick, 0.25 * flick));
      bodyMat.emissive.setRGB(0.18 * flick, 0.12 * flick, 0);

      // The print.
      if (show.print >= 0 && show.paper) {
        if (paperSrc !== show.paper) {
          // A new picture can have a different size, so it needs a new texture.
          paperSrc = show.paper;
          paperTex?.dispose();
          paperTex = new THREE.CanvasTexture(show.paper);
          paperTex.colorSpace = THREE.SRGBColorSpace;
          paperMat.map = paperTex;
          paperMat.color.setHex(0xffffff);
          paperMat.needsUpdate = true;
        }
        paperPivot.visible = true;
        const p = 1 - Math.pow(1 - Math.min(1, show.print), 3);
        paper.position.y = (1 - p) * PH; // starts tucked inside, slides out
      } else {
        paperPivot.visible = false;
      }
      const fast = show.fast || show.glow;
      bulbs.forEach((m, i) => m.color.setHex((Math.floor(t * (fast ? 10 : 3)) + i) % 3 === 0 ? 0xfff3b0 : 0xc9a227));
      ledMat.color.setHex(fast && Math.floor(t * (show.glow ? 12 : 6)) % 2 ? 0xffffff : 0xef476f);
      slats.forEach((s, i) => (s.position.z = -0.62 + Math.sin(t * 1.6 + i * 0.7) * 0.04));
      if (ms - last > 66) {
        last = ms;
        tickRef.current(sg, t);
        stex.needsUpdate = true;
      }
      renderer.render(scene, cam);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      cv.removeEventListener("pointerdown", down);
      cv.removeEventListener("pointermove", move);
      cv.removeEventListener("pointerup", up);
      cv.removeEventListener("pointercancel", up);
      disposables.forEach((d) => d.dispose());
      stex.dispose();
      paperTex?.dispose();
      mtex.dispose();
      renderer.dispose();
    };
  }, [showRef]);

  return (
    <div className="boothbox" ref={boxRef}>
      <canvas ref={cvRef} aria-label="A 3D pixel art photo booth. Drag to turn it." data-testid="booth" />
    </div>
  );
}
