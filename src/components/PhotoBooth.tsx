"use client";
/**
 * The whole booth flow, one screen at a time:
 *   start -> photo (your face) -> scene (where in Cebu) -> make (photo or video + style)
 *   -> countdown, flash, developing -> result (the print slides out)
 *
 * Two modes:
 *   free    the 2.5D pixel preview, drawn in the browser (src/lib/render25d.ts)
 *   gemini  Nano Banana for photos, Gemini Omni for videos, through our /api routes
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { IMAGE_MODEL, LIMITS, VIDEO_MODEL, estimateVideoUsd, formatUsd } from "@/config/models";
import { STYLES, STYLE_IDS, type StyleId } from "@/config/prompts";
import { GenError, activeVideo, fetchConfig, generatePhoto, keyStore, startVideo, waitForVideo } from "@/lib/client/api";
import { dataUrlToBlob, downloadBlob, previewPng, previewVideo } from "@/lib/client/exporter";
import { FACE_PX, cropToCanvas, detectFace, faceCropRect, pixelFace, sampleFace } from "@/lib/faceCrop";
import { H, R, W, centerText, ctx2d, rect, type G } from "@/lib/pixel";
import { buildPrompt, type Output } from "@/lib/prompt";
import { composeScene } from "@/lib/render25d";
import { SCENES, sceneById } from "@/scenes";
import type { SceneDef } from "@/scenes/types";
import { Booth3D } from "./Booth3D";
import { SettingsSheet } from "./SettingsSheet";
import { Webcam } from "./Webcam";

type Step = "start" | "photo" | "scene" | "make" | "result";
type Phase = "idle" | "count" | "dev" | "gen" | "result";
type Mode = "free" | "gemini";

interface Face {
  small: HTMLCanvasElement; // FACE_PX.hero, drawn into the 14x14 head at 4x detail
  big: HTMLCanvasElement; // same face, shown big on the booth screen
  thumb: HTMLCanvasElement; // FACE_PX.thumb, smooth, for the drop zone
  jpeg: string | null; // head-and-shoulders crop for Gemini (null for the sample face)
}

interface Result {
  sceneId: string;
  out: Output;
  style: StyleId;
  seconds: number;
  mode: Mode;
  image?: string; // data URL from Nano Banana
  imageEl?: HTMLImageElement;
  videoUrl?: string; // object URL of the Omni MP4
  fallback?: string; // why we show the free preview instead of Gemini
}

const ORDER: Step[] = ["photo", "scene", "make", "result"];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function PhotoBooth() {
  const [step, setStep] = useState<Step>("start");
  const [face, setFace] = useState<Face | null>(null);
  const [faceLabel, setFaceLabel] = useState<{ t: string; s: string }>({ t: "Upload a selfie", s: "Tap here or drop a photo." });
  const [sceneId, setSceneId] = useState(SCENES[0]!.id);
  const [style, setStyle] = useState<StyleId>("pixel");
  const [out, setOut] = useState<Output>("photo");
  const [seconds, setSeconds] = useState<number>(VIDEO_MODEL.defaultSeconds);
  const [mode, setMode] = useState<Mode>("free");
  const [consent, setConsent] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [result, setResult] = useState<Result | null>(null);
  const [printOut, setPrintOut] = useState(false);
  const [toast, setToast] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [serverKey, setServerKey] = useState(false);
  const [localKey, setLocalKey] = useState("");
  const [over, setOver] = useState(false);
  const [busySaving, setBusySaving] = useState(false);

  const hasKey = serverKey || localKey.length > 0;
  const scene = sceneById(sceneId) ?? SCENES[0]!;

  // Mutable mirror of what the render loop needs, so the loop never re-subscribes.
  const live = useRef({ step, phase, face, sceneId, result, count: 3, progress: 0, t0: 0, genLabel: "" });
  live.current.step = step;
  live.current.phase = phase;
  live.current.face = face;
  live.current.sceneId = sceneId;
  live.current.result = result;
  const fastRef = useRef(false);
  fastRef.current = phase === "count";

  const thumbs = useRef<Map<string, HTMLCanvasElement>>(new Map());
  const printCanvas = useRef<HTMLCanvasElement | null>(null);
  const printVideo = useRef<HTMLVideoElement | null>(null);
  const flashRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setLocalKey(keyStore.get());
    void fetchConfig().then((c) => setServerKey(c.serverKey));
  }, []);

  useEffect(() => {
    if (!hasKey && mode === "gemini") setMode("free");
  }, [hasKey, mode]);

  /* ---------- faces ---------- */
  const applyImage = useCallback(async (img: HTMLImageElement | HTMLCanvasElement) => {
    const w = img instanceof HTMLImageElement ? img.naturalWidth : img.width;
    const h = img instanceof HTMLImageElement ? img.naturalHeight : img.height;
    const box = await detectFace(img);
    const tight = cropToCanvas(img, faceCropRect(w, h, box, { margin: 1.5 }), 192);
    const wide = cropToCanvas(img, faceCropRect(w, h, box, { margin: 2.6, lift: 0.02 }), LIMITS.geminiFacePx);
    setFace({
      small: pixelFace(tight, FACE_PX.hero, FACE_PX.levels),
      big: pixelFace(tight, FACE_PX.hero, FACE_PX.levels),
      thumb: pixelFace(tight, FACE_PX.thumb, 256),
      jpeg: wide.toDataURL("image/jpeg", 0.9),
    });
    setFaceLabel({ t: "That's you!", s: "Tap to change it." });
  }, []);

  const loadFile = useCallback(
    (f: File | undefined) => {
      if (!f || !/^image\//.test(f.type)) return;
      const u = URL.createObjectURL(f);
      const img = new Image();
      img.onload = () => {
        void applyImage(img).finally(() => URL.revokeObjectURL(u));
      };
      img.src = u;
    },
    [applyImage],
  );

  const useSample = () => {
    setFace({ small: sampleFace(FACE_PX.hero), big: sampleFace(FACE_PX.hero), thumb: sampleFace(FACE_PX.thumb), jpeg: null });
    setFaceLabel({ t: "Sample face", s: "Tap to change it." });
    setMode("free");
  };

  /* ---------- steps ---------- */
  const go = useCallback(
    (s: Step) => {
      if ((s === "scene" || s === "make") && !face) s = "photo";
      if (s !== "result") {
        setPrintOut(false);
        if (live.current.phase === "result") setPhase("idle");
      }
      setStep(s);
      setToast("");
      requestAnimationFrame(() => {
        const h = document.querySelector<HTMLElement>(`.panel[data-p="${s}"] h2`);
        if (h && s !== "start") { h.tabIndex = -1; h.focus({ preventScroll: true }); }
      });
    },
    [face],
  );

  // Free the old video when a new result replaces it.
  useEffect(() => () => { if (result?.videoUrl) URL.revokeObjectURL(result.videoUrl); }, [result]);

  /* ---------- the render loop: booth screen, scene cards, print ---------- */
  const onTick = useCallback((sg: G, t: number) => {
    const L = live.current;
    drawScreen(sg, t, L, printVideo.current);
    if (L.step === "scene") {
      for (const sc of SCENES) {
        const c = thumbs.current.get(sc.id);
        if (c) composeScene(ctx2d(c), sc, t % 6, { face: L.face?.small ?? null });
      }
    }
    if (L.step === "result" && L.result && printCanvas.current && showFreePrint(L.result)) {
      const sc = sceneById(L.result.sceneId)!;
      const rt = L.result.out === "video" ? (t - L.t0) % L.result.seconds : sc.still;
      composeScene(ctx2d(printCanvas.current), sc, rt, { face: L.face?.small ?? null });
    }
  }, []);

  /* ---------- snap ---------- */
  const busy = phase === "count" || phase === "dev" || phase === "gen";
  const geminiReady = mode === "gemini" && hasKey && !!face?.jpeg;
  const canSnap = !busy && !!face && (mode === "free" || (geminiReady && consent));

  const snap = async (costConfirmed = false) => {
    if (!canSnap || !face) return;
    if (mode === "gemini" && out === "video" && !costConfirmed) {
      setConfirmOpen(true);
      return;
    }
    setConfirmOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
    for (const n of [3, 2, 1]) {
      live.current.count = n;
      setPhase("count");
      await sleep(650);
    }
    flashRef.current?.classList.add("on");
    await sleep(60);
    flashRef.current?.classList.remove("on");

    const base: Result = { sceneId, out, style, seconds, mode };
    let res: Result = { ...base, mode: "free" };

    if (mode === "gemini" && face.jpeg) {
      live.current.progress = 0;
      live.current.genLabel = out === "photo" ? "PRINTING" : "FILMING";
      setPhase("gen");
      try {
        if (out === "photo") {
          const t0 = Date.now();
          const tick = setInterval(() => (live.current.progress = 1 - Math.exp(-(Date.now() - t0) / 9000)), 200);
          try {
            const r = await generatePhoto({ face: face.jpeg, sceneId, style });
            const imageEl = new Image();
            imageEl.src = r.image;
            await imageEl.decode().catch(() => undefined);
            res = { ...base, image: r.image, imageEl };
          } finally {
            clearInterval(tick);
          }
        } else {
          const prev = activeVideo.get();
          const started = prev ? { id: prev.id, resumed: true } : await startVideo({ face: face.jpeg, sceneId, style, seconds });
          activeVideo.set(started.id);
          if (started.resumed) setToast("Picking up the video that was already being made in this browser.");
          try {
            const blob = await waitForVideo(started.id, (ms) => {
              live.current.progress = Math.min(0.97, 1 - Math.exp(-ms / LIMITS.videoTypicalMs));
            });
            res = { ...base, videoUrl: URL.createObjectURL(blob) };
          } finally {
            activeVideo.clear();
          }
        }
      } catch (e) {
        const msg = e instanceof GenError ? e.message : "Something went wrong. Here is your free pixel preview instead.";
        res = { ...base, mode: "free", fallback: msg };
      }
    } else {
      setPhase("dev");
      await sleep(1100);
    }

    live.current.t0 = performance.now() / 1000;
    setResult(res);
    setPhase("result");
    go("result");
    requestAnimationFrame(() => requestAnimationFrame(() => setPrintOut(true)));
  };

  /* ---------- saving ---------- */
  const save = async () => {
    if (!result || busySaving) return;
    const sc = sceneById(result.sceneId)!;
    const name = `pixel-booth-${sc.id}-${result.style}`;
    setBusySaving(true);
    try {
      if (result.image) {
        const b = await dataUrlToBlob(result.image);
        downloadBlob(b, `${name}.${b.type.includes("jpeg") ? "jpg" : "png"}`);
      } else if (result.videoUrl) {
        downloadBlob(await (await fetch(result.videoUrl)).blob(), `${name}.mp4`);
      } else if (result.out === "photo") {
        downloadBlob(await previewPng(sc, face?.small ?? null), `${name}.png`);
      } else {
        setToast(`Recording ${result.seconds} seconds...`);
        const v = await previewVideo(sc, face?.small ?? null, result.seconds);
        downloadBlob(v.blob, `${name}.${v.ext}`);
      }
      setToast("Saved!");
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Couldn't save that one.");
    } finally {
      setBusySaving(false);
    }
  };

  const prompt = useMemo(() => {
    const r = result ?? { sceneId, out, style, seconds };
    return buildPrompt({ scene: sceneById(r.sceneId)!, style: r.style, out: r.out, seconds: r.seconds });
  }, [result, sceneId, out, style, seconds]);

  const copyPrompt = async (btn: HTMLButtonElement) => {
    try {
      await navigator.clipboard.writeText(prompt.text);
      btn.textContent = "Copied";
    } catch {
      btn.textContent = "Select it";
    }
    setTimeout(() => (btn.textContent = "Copy"), 1400);
  };

  const idx = ORDER.indexOf(step);
  const isRes = step === "result";
  const gemPrice = out === "photo" ? formatUsd(IMAGE_MODEL.usdPerImage) : formatUsd(estimateVideoUsd(seconds));

  return (
    <>
      <div className={`flash`} ref={flashRef} />
      <div className="wrap">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button className="brand" type="button" onClick={() => go("start")}>
            PIXEL BOOTH <span>CEBU</span>
          </button>
          <div className="flex items-center gap-3">
            {step !== "start" && (
              <ol className="track" aria-label="Steps">
                {(["You", "Place", "Style", "Print"] as const).map((label, i) => (
                  <li key={label} className={i === idx ? "on" : i < idx ? "done" : ""}>
                    <b>{i + 1}</b>
                    <span>{label}</span>
                  </li>
                ))}
              </ol>
            )}
            <button className="btn small" type="button" onClick={() => setSettingsOpen(true)} aria-label="Settings and Gemini key">
              {hasKey ? "Key ✓" : "Key"}
            </button>
          </div>
        </div>

        <section className={`stage ${isRes ? "withprint" : ""}`}>
          <Booth3D onTick={onTick} fastRef={fastRef} />
          {isRes && result && (
            <div aria-live="polite">
              <div className={`print ${printOut ? "out" : ""}`} data-testid="print">
                <p className="eyebrow">Your Cebu film</p>
                <p className="made">Made in DevFest Cebu.</p>
                <div className="media">
                  {result.image ? (
                    <img src={result.image} alt={`You at ${sceneById(result.sceneId)!.name}, made by Gemini`} className={result.style === "pixel" ? "" : "real"} />
                  ) : result.videoUrl ? (
                    <video ref={printVideo} src={result.videoUrl} autoPlay loop muted playsInline controls className="real tall" />
                  ) : (
                    <canvas ref={printCanvas} width={540} height={720} aria-label="Your pixel preview" />
                  )}
                </div>
                <p className="cap">{sceneById(result.sceneId)!.name.toUpperCase()}</p>
                <p className="meta">
                  {sceneById(result.sceneId)!.move} · {result.out === "photo" ? "photo" : `${result.seconds}s video`} · {STYLES[result.style].name}
                  {result.mode === "gemini" ? " · Gemini" : " · pixel preview"}
                </p>
              </div>
            </div>
          )}
        </section>

        {step === "start" && (
          <section className="panel" data-p="start">
            <h2>Be the star of Cebu</h2>
            <p className="lede">
              Your face goes on a pixel hero. Pick a spot in Cebu and watch yourself run, swim, dance or splash there. Add a Gemini key to turn it into a real photo or video.
            </p>
            <div className="actions">
              <button className="btn primary big" type="button" onClick={() => go("photo")}>
                Step inside
              </button>
            </div>
          </section>
        )}

        {step === "photo" && (
          <section className="panel" data-p="photo">
            <h2>First, your face</h2>
            <p className="lede">A front-facing selfie works best. It stays on this device unless you use Gemini.</p>
            <label
              className={`drop ${over ? "over" : ""}`}
              onDragEnter={(e) => { e.preventDefault(); setOver(true); }}
              onDragOver={(e) => { e.preventDefault(); setOver(true); }}
              onDragLeave={(e) => { e.preventDefault(); setOver(false); }}
              onDrop={(e) => { e.preventDefault(); setOver(false); loadFile(e.dataTransfer.files[0]); }}
            >
              <FaceThumb face={face} />
              <div>
                <b>{faceLabel.t}</b>
                <span>{faceLabel.s}</span>
              </div>
              <input ref={fileRef} type="file" accept="image/*" hidden data-testid="file" onChange={(e) => loadFile(e.target.files?.[0])} />
            </label>
            <Webcam onShot={(c) => void applyImage(c)} onUnavailable={() => fileRef.current?.click()} />
            <div className="actions">
              <button className="btn ghost" type="button" onClick={useSample}>
                Use a sample face
              </button>
              <button className="btn primary" type="button" disabled={!face} onClick={() => go("scene")}>
                Next
              </button>
            </div>
          </section>
        )}

        {step === "scene" && (
          <section className="panel" data-p="scene">
            <h2>Where in Cebu?</h2>
            <p className="lede">Each place has its own move.</p>
            <div className="scenes">
              {SCENES.map((sc) => (
                <button key={sc.id} type="button" className="scene" aria-pressed={sc.id === sceneId} onClick={() => setSceneId(sc.id)} data-testid={`scene-${sc.id}`}>
                  <canvas
                    width={W * 2}
                    height={H * 2}
                    ref={(c) => {
                      if (c) thumbs.current.set(sc.id, c);
                      else thumbs.current.delete(sc.id);
                    }}
                  />
                  <b>{sc.name}</b>
                  <small>{sc.move}</small>
                </button>
              ))}
            </div>
            <div className="actions">
              <button className="btn ghost" type="button" onClick={() => go("photo")}>Back</button>
              <button className="btn primary" type="button" onClick={() => go("make")}>Next</button>
            </div>
          </section>
        )}

        {step === "make" && (
          <section className="panel" data-p="make">
            <h2>Photo or video?</h2>
            <p className="lede">You at {scene.name}: {scene.move.toLowerCase()}.</p>

            <div className="seg" role="group" aria-label="Output">
              <button type="button" aria-pressed={out === "photo"} onClick={() => setOut("photo")}>Photo</button>
              <button type="button" aria-pressed={out === "video"} onClick={() => setOut("video")}>Video</button>
            </div>
            {out === "video" && (
              <>
                <p className="label">Length</p>
                <div className="seg" role="group" aria-label="Length">
                  {VIDEO_MODEL.durations.map((s) => (
                    <button key={s} type="button" aria-pressed={seconds === s} onClick={() => setSeconds(s)}>
                      {s}s
                    </button>
                  ))}
                </div>
              </>
            )}
            <p className="label">Style</p>
            <div className="seg" role="group" aria-label="Style">
              {STYLE_IDS.map((k) => (
                <button key={k} type="button" aria-pressed={style === k} onClick={() => setStyle(k)}>
                  {STYLES[k].name}
                </button>
              ))}
            </div>
            <p className="label">Made by</p>
            <div className="seg" role="group" aria-label="Made by">
              <button type="button" aria-pressed={mode === "free"} onClick={() => setMode("free")}>Free preview</button>
              <button
                type="button"
                aria-pressed={mode === "gemini"}
                disabled={!face?.jpeg}
                onClick={() => (hasKey ? setMode("gemini") : setSettingsOpen(true))}
              >
                Gemini
              </button>
            </div>

            {mode === "free" ? (
              <p className="note">
                The free preview is drawn in your browser: pixel layers with a moving camera. {face && !face.jpeg ? "Gemini needs a real photo, not the sample face." : hasKey ? "" : "Add a Gemini key (top right) to make a real photo or video."}
              </p>
            ) : (
              <>
                <p className="note">
                  {out === "photo" ? `${IMAGE_MODEL.label} makes a 3:4 photo.` : `${VIDEO_MODEL.label} makes a ${seconds}s vertical video with sound.`} Estimated cost on your key: <b>{gemPrice}</b>. Image and video generation need a key with billing.
                </p>
                <label className="check">
                  <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} data-testid="consent" />
                  <span>This is my photo, or I have permission to use it.</span>
                </label>
              </>
            )}

            <div className="actions">
              <button className="btn ghost" type="button" onClick={() => go("scene")}>Back</button>
              <button className="btn primary big" type="button" disabled={!canSnap} onClick={() => void snap()}>
                {out === "photo" ? "Snap it!" : "Roll it!"}
              </button>
            </div>
          </section>
        )}

        {step === "result" && result && (
          <section className="panel" data-p="result">
            <h2>{result.out === "photo" ? "Your Cebu photo is ready!" : "Your Cebu clip is ready!"}</h2>
            {result.fallback && <p className="warn" role="status">{result.fallback}</p>}
            <p className="lede">
              {result.mode === "gemini"
                ? `Made by ${result.out === "photo" ? IMAGE_MODEL.label : VIDEO_MODEL.label} from your face and the prompt below. It carries an invisible SynthID watermark.`
                : "This is a pixel preview made in your browser. With a Gemini key, the app sends the prompt below to Nano Banana for photos and to Gemini Omni for videos."}
            </p>
            <div className="actions">
              <button className="btn primary" type="button" onClick={() => void save()} disabled={busySaving}>
                {result.out === "photo" ? "Save photo" : "Save video"}
              </button>
              <button className="btn" type="button" onClick={() => go("scene")}>Try another place</button>
              <button className="btn ghost" type="button" onClick={() => go("photo")}>New face</button>
            </div>
            <div className="toast" role="status">{toast}</div>
            <details>
              <summary>The prompt for Gemini</summary>
              <div className="prompt">
                <p className="model">{prompt.model}</p>
                <pre data-testid="prompt">{prompt.text}</pre>
                <button className="btn small" type="button" onClick={(e) => void copyPrompt(e.currentTarget)}>Copy</button>
              </div>
            </details>
          </section>
        )}
        {step !== "result" && toast && <div className="toast text-center">{toast}</div>}
      </div>

      {settingsOpen && (
        <SettingsSheet
          serverKey={serverKey}
          localKey={localKey}
          onSave={(k) => { keyStore.set(k); setLocalKey(keyStore.get()); }}
          onClear={() => { keyStore.clear(); setLocalKey(""); }}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {confirmOpen && (
        <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-labelledby="confirm-title" onClick={() => setConfirmOpen(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <h3 id="confirm-title">Make this video?</h3>
            <p>
              A {seconds}-second {VIDEO_MODEL.resolution} video from {VIDEO_MODEL.label} costs about <b>{formatUsd(estimateVideoUsd(seconds))}</b> on {serverKey ? "the booth's" : "your"} Gemini key. It can take a minute or two. One video at a time.
            </p>
            <div className="actions">
              <button className="btn ghost" type="button" onClick={() => setConfirmOpen(false)}>Cancel</button>
              <button className="btn primary" type="button" onClick={() => void snap(true)} autoFocus>
                Make it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function showFreePrint(r: Result): boolean {
  return !r.image && !r.videoUrl;
}

function FaceThumb({ face }: { face: Face | null }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const g = ctx2d(c);
    g.clearRect(0, 0, FACE_PX.thumb, FACE_PX.thumb);
    if (face) {
      g.imageSmoothingEnabled = true;
      g.drawImage(face.thumb, 0, 0, FACE_PX.thumb, FACE_PX.thumb);
    }
  }, [face]);
  return <canvas ref={ref} width={FACE_PX.thumb} height={FACE_PX.thumb} />;
}

/* ---------- booth screen ---------- */
interface Live {
  step: Step;
  phase: Phase;
  face: Face | null;
  sceneId: string;
  result: Result | null;
  count: number;
  progress: number;
  t0: number;
  genLabel: string;
}

function drawCover(sg: G, src: CanvasImageSource, sw: number, sh: number) {
  if (!sw || !sh) return;
  const s = Math.max(W / sw, H / sh);
  const w = sw * s, h = sh * s;
  sg.imageSmoothingEnabled = true;
  sg.drawImage(src, (W - w) / 2, (H - h) / 2, w, h);
  sg.imageSmoothingEnabled = false;
}

function drawScreen(sg: G, t: number, L: Live, video: HTMLVideoElement | null) {
  sg.imageSmoothingEnabled = false;
  const sc: SceneDef = sceneById(L.sceneId) ?? SCENES[0]!;

  if (L.phase === "count") {
    rect(sg, 0, 0, W, H, "#ef476f");
    centerText(sg, String(L.count), 32, 10, "#fffdf8");
    centerText(sg, "SMILE!", 96, 2, "#ffd56b");
    return;
  }
  if (L.phase === "dev" || L.phase === "gen") {
    const r = R(Math.floor(t * 20));
    for (let y = 0; y < H; y += 2)
      for (let x = 0; x < W; x += 2) {
        const v = Math.floor(r() * 60 + 30);
        rect(sg, x, y, 2, 2, `rgb(${v},${v},${v + 12})`);
      }
    rect(sg, 0, 50, W, L.phase === "gen" ? 30 : 16, "#23212b");
    centerText(sg, L.phase === "gen" ? L.genLabel : "DEVELOPING", 56, 1, "#7ef0e0");
    if (L.phase === "gen") {
      const p = Math.max(0, Math.min(1, L.progress));
      rect(sg, 10, 66, 70, 6, "#4a4760");
      rect(sg, 10, 66, Math.round(70 * p), 6, "#ffcf4a");
      centerText(sg, `${Math.round(p * 100)}%`, 74, 1, "#fffdf8");
    }
    return;
  }
  if (L.phase === "result" && L.result) {
    const r = L.result;
    if (r.imageEl?.complete) return drawCover(sg, r.imageEl, r.imageEl.naturalWidth, r.imageEl.naturalHeight);
    if (r.videoUrl && video && video.readyState >= 2) return drawCover(sg, video, video.videoWidth, video.videoHeight);
    const rs = sceneById(r.sceneId)!;
    composeScene(sg, rs, r.out === "video" ? (t - L.t0) % r.seconds : rs.still, { face: L.face?.small ?? null });
    return;
  }
  if ((L.step === "scene" || L.step === "make") && L.face) {
    composeScene(sg, sc, t % 6, { face: L.face.small });
    rect(sg, 0, H - 16, W, 16, "#23212b");
    centerText(sg, "READY?", H - 13, 2, "#ffd56b");
    return;
  }
  rect(sg, 0, 0, W, H, "#1d1f2b");
  for (let y = 0; y < H; y += 3) rect(sg, 0, y, W, 1, "#23263a");
  if (L.step === "photo" && L.face) {
    sg.imageSmoothingEnabled = true;
    sg.drawImage(L.face.big, 17, 26, 56, 56);
    sg.imageSmoothingEnabled = false;
    centerText(sg, "HI!", 92, 3, "#ffd56b");
    return;
  }
  centerText(sg, "PIXEL", 18, 2, "#7ef0e0");
  centerText(sg, "BOOTH", 32, 2, "#7ef0e0");
  rect(sg, 33, 54, 24, 16, "#ffcf4a"); rect(sg, 40, 50, 10, 4, "#ffcf4a");
  rect(sg, 40, 57, 10, 10, "#23212b"); rect(sg, 42, 59, 6, 6, "#3a86ff"); rect(sg, 52, 56, 3, 2, "#ef476f");
  if (Math.floor(t * 2) % 2) centerText(sg, L.step === "photo" ? "ADD FACE" : "STEP IN", 86, 2, "#fffdf8");
}
