"use client";
/**
 * The whole booth flow, one screen at a time:
 *   start -> photo (your face) -> scene (pick a place) -> make (photo or video + style)
 *   -> countdown, flash, developing -> result (the print slides out)
 *
 * Two modes:
 *   free    the 2.5D pixel preview, drawn in the browser (src/lib/render25d.ts)
 *   gemini  Nano Banana for photos, Gemini Omni for videos, through our /api routes
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { IMAGE_MODEL, LIMITS, OUTPUTS, VIDEO_MODEL, estimateVideoUsd, formatUsd } from "@/config/models";
import { STYLES, STYLE_IDS, type StyleId } from "@/config/prompts";
import { BRAND } from "@/config/brand";
import { GenError, activeVideo, clientId, fetchConfig, generatePhoto, keyStore, startVideo, waitForVideo, type FreeInfo } from "@/lib/client/api";
import { dataUrlToBlob, downloadBlob, previewPng, previewVideo } from "@/lib/client/exporter";
import { sfx, startDeveloping, setMuted } from "@/lib/client/sfx";
import { FACE_PX, cropToCanvas, detectFace, faceCropRect, pixelFace } from "@/lib/faceCrop";
import { H, R, W, centerText, ctx2d, makeCanvas, rect, type G } from "@/lib/pixel";
import { buildPrompt, type Output } from "@/lib/prompt";
import { composeScene } from "@/lib/render25d";
import { SCENES, sceneById } from "@/scenes";
import { BOOTH_EVENT, OPEN_EVENTS, type EventId } from "@/config/events";
import type { SceneDef } from "@/scenes/types";
import { Booth3D, type BoothShow } from "./Booth3D";
import { QrCard } from "./QrCard";
import { SettingsSheet } from "./SettingsSheet";
import { Webcam } from "./Webcam";

/** An event's places. Every event has at least one (a test checks this). */
function scenesOf(id: EventId): SceneDef[] {
  const list = SCENES.filter((s) => s.event === id);
  return list.length ? list : SCENES;
}

/** "Da Nang", "Da Nang or Cebu", "Da Nang, Cebu or Zamboanga City": the open events' cities. */
const OPEN_CITIES = (() => {
  const c = OPEN_EVENTS.map((e) => e.city.split(",")[0]!);
  return c.length > 1 ? `${c.slice(0, -1).join(", ")} or ${c[c.length - 1]}` : c[0]!;
})();

type Step = "start" | "photo" | "scene" | "make" | "result";
type Phase = "idle" | "count" | "dev" | "gen" | "print" | "result";
type Mode = "free" | "gemini";

interface Face {
  small: HTMLCanvasElement; // FACE_PX.hero pixel-art face for the hero sprite
  big: HTMLCanvasElement; // same face, shown big on the booth screen
  thumb: HTMLCanvasElement; // same face, scaled up crisp in the drop zone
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
  jobId?: string; // the video job, used by "Add to gallery" on deployments
  fallback?: string; // why we show the free preview instead of Gemini
}

const ORDER: Step[] = ["photo", "scene", "make", "result"];

/** Timings of the booth show (ms). */
const SHOW = { freeDevelopMs: 2600, printMs: 1600, holdMs: 700 } as const;

/** Lines under the booth while it works. Shown in order, one every few seconds. */
const SHOW_LINES = {
  count: ["Look at the lens!", "Big smile!", "Here we go!"],
  free: ["Developing your pixels...", "Mixing the sunset...", "Adding a bit of Cebu sparkle..."],
  photo: ["Sending your face to Nano Banana...", "Building the scene around you...", "Getting the light just right...", "Almost there..."],
  video: ["Sending your face to Gemini Omni...", "Setting up the camera move...", "Directing the scene...", "Rolling film...", "Adding the sound...", "Final touches, hang tight..."],
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function PhotoBooth() {
  const [step, setStep] = useState<Step>("start");
  const [face, setFace] = useState<Face | null>(null);
  const [faceLabel, setFaceLabel] = useState<{ t: string; s: string }>({ t: "Upload a selfie", s: "Tap here or drop a photo." });
  // The guest picks an event, then one of that event's places.
  const [eventId, setEventId] = useState<EventId>(BOOTH_EVENT);
  const eventScenes = scenesOf(eventId);
  const [sceneId, setSceneId] = useState(() => scenesOf(BOOTH_EVENT)[0]!.id);
  const pickPerEvent = useRef<Partial<Record<EventId, string>>>({});
  const [style, setStyle] = useState<StyleId>("pixel");
  const [out, setOut] = useState<Output>(OUTPUTS[0] ?? "video");
  const [seconds, setSeconds] = useState<number>(VIDEO_MODEL.defaultSeconds);
  // Gemini makes every film. The pixel preview only appears if Gemini fails.
  const mode: Mode = "gemini";
  const [consent, setConsent] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [result, setResult] = useState<Result | null>(null);
  const [printOut, setPrintOut] = useState(false);
  const [toast, setToast] = useState("");
  const [sfxMuted, setSfxMuted] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("photobooth_sfx_muted");
      const isMuted = saved === "true";
      if (isMuted) {
        setSfxMuted(true);
        setMuted(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleSfx = () => {
    setSfxMuted((prev) => {
      const next = !prev;
      setMuted(next);
      try {
        localStorage.setItem("photobooth_sfx_muted", String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };
  const [settingsOpen, setSettingsOpen] = useState(false);
  /** Set when the key sheet opens because the free films ran out for this guest. */
  const [keyReason, setKeyReason] = useState<"gone" | "used" | null>(null);
  const openKey = (reason: "gone" | "used" | null = null) => {
    setKeyReason(reason);
    setSettingsOpen(true);
  };
  /** The guest agreed to the photo disclaimer, Terms and Privacy for this face. */
  const [agreed, setAgreed] = useState(false);
  const [agreeOpen, setAgreeOpen] = useState(false);
  const [agreeTick, setAgreeTick] = useState(false);
  // A new face is a new guest (or a new photo): ask again.
  useEffect(() => setAgreed(false), [face]);
  // Escape closes the disclaimer wherever focus is.
  useEffect(() => {
    if (!agreeOpen) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAgreeOpen(false);
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [agreeOpen]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [serverKey, setServerKey] = useState(false);
  const [free, setFree] = useState<FreeInfo | null>(null);
  const [storage, setStorage] = useState<"blob" | "local">("local");
  const [localKey, setLocalKey] = useState("");
  const [over, setOver] = useState(false);
  const [busySaving, setBusySaving] = useState(false);
  const [shared, setShared] = useState<"no" | "asking" | "saving" | "done">("no");

  // Button sounds, from one place: places/styles chirp, Back goes down, everything else blips.
  // The Snap/Roll button stays quiet because the countdown makes its own sounds.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const el = (e.target as HTMLElement | null)?.closest<HTMLElement>("button, a.btn");
      if (!el || (el as HTMLButtonElement).disabled || el.dataset.sfx === "none") return;
      if (el.closest(".scene, .seg")) sfx.select();
      else if (/^(back|cancel|not now|close)$/i.test(el.textContent?.trim() ?? "")) sfx.back();
      else sfx.blip();
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  const hasKey = serverKey || localKey.length > 0;
  /** No key of their own, so this film is one of the booth's free ones. */
  const usingFree = !localKey && serverKey && !!free;
  const freeGoneHere = !localKey && !!free?.on && (free.left === 0 || free.usedHere);
  const refreshConfig = useCallback(() => {
    void fetchConfig().then((c) => {
      setServerKey(c.serverKey);
      setFree(c.free ?? null);
    });
  }, []);
  // Free films are always the short length.
  useEffect(() => {
    if (usingFree && free && seconds !== free.seconds) setSeconds(free.seconds);
  }, [usingFree, free, seconds]);
  const scene = sceneById(sceneId) ?? SCENES[0]!;

  // Mutable mirror of what the render loop needs, so the loop never re-subscribes.
  const live = useRef({ step, phase, face, sceneId, result, count: 3, progress: 0, t0: 0, genLabel: "" });
  live.current.step = step;
  live.current.phase = phase;
  live.current.face = face;
  live.current.sceneId = sceneId;
  live.current.result = result;
  const showing = phase === "count" || phase === "dev" || phase === "gen" || phase === "print";
  const showRef = useRef<BoothShow>({ fast: false, glow: false, zoom: false, print: -1, paper: null });
  showRef.current.fast = phase === "count";
  showRef.current.glow = phase === "dev" || phase === "gen";
  showRef.current.zoom = showing;
  /** Layout: start = booth centred, side = booth left + panel right, show = booth big in the middle. */
  const layout = showing ? "show" : step === "start" ? "start" : "side";
  // While Gemini works: warn before closing or reloading, and keep the screen awake.
  useEffect(() => {
    if (phase !== "gen") return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = ""; // browsers show their own "Leave site?" message
    };
    addEventListener("beforeunload", warn);
    let lock: { release(): Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request(type: "screen"): Promise<{ release(): Promise<void> }> } };
    void nav.wakeLock?.request("screen").then((l) => (lock = l)).catch(() => undefined);
    return () => {
      removeEventListener("beforeunload", warn);
      void lock?.release().catch(() => undefined);
    };
  }, [phase]);

  const lastLayout = useRef(layout);
  useEffect(() => {
    if (lastLayout.current !== layout) sfx.whoosh();
    lastLayout.current = layout;
  }, [layout]);

  const thumbs = useRef<Map<string, HTMLCanvasElement>>(new Map());
  const printCanvas = useRef<HTMLCanvasElement | null>(null);
  const printVideo = useRef<HTMLVideoElement | null>(null);
  const flashRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setLocalKey(keyStore.get());
    void fetchConfig().then((c) => {
      setServerKey(c.serverKey);
      setFree(c.free ?? null);
      setStorage(c.storage ?? "local");
    });
  }, []);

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
      thumb: pixelFace(tight, FACE_PX.hero, FACE_PX.levels),
      jpeg: wide.toDataURL("image/jpeg", 0.9),
    });
    setFaceLabel({ t: "That's you!", s: "Tap to change it." });
    sfx.ding();
  }, []);

  const loadFile = useCallback(
    (f: File | undefined) => {
      if (!f || !/^image\//.test(f.type)) return;
      const u = URL.createObjectURL(f);
      const img = new Image();
      img.onload = () => {
        void applyImage(img).finally(() => URL.revokeObjectURL(u));
      };
      img.onerror = () => {
        URL.revokeObjectURL(u);
        setFaceLabel({ t: "Can't read that photo", s: "Try a JPEG or PNG selfie." });
      };
      img.src = u;
    },
    [applyImage],
  );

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
        // Templates show a plain silhouette hero; your face only appears in the result.
        if (c) composeScene(ctx2d(c), sc, t % 6, { face: null });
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
  // A video this browser already started (say its download failed) can always be
  // picked up again, even with no key or free film left: it is already paid for.
  const [pendingVideo, setPendingVideo] = useState(false);
  useEffect(() => setPendingVideo(!!activeVideo.get()), [step, phase]);
  const geminiReady = (hasKey || pendingVideo) && !!face?.jpeg;
  const canSnap = !busy && geminiReady && consent;
  /** Roll it: without a key (or a free film left) it asks for a key instead. */
  const roll = () => {
    if (!hasKey && !pendingVideo) openKey(free?.on && free.usedHere ? "used" : "gone");
    else void snap();
  };

  /** Guards against a double tap starting two shows. */
  const snapping = useRef(false);

  const snap = async (costConfirmed = false) => {
    if (snapping.current || !canSnap || !face) return;
    if (mode === "gemini" && out === "video" && !costConfirmed) {
      setConfirmOpen(true);
      return;
    }
    setConfirmOpen(false);
    snapping.current = true;
    /** Set when the free films ran out mid-show; the key sheet opens after the result. */
    let keyAfterShow: "gone" | "used" | null = null;
    window.scrollTo({ top: 0, behavior: "smooth" });
    try {

    // 1. The booth steps forward: it grows to the middle of the screen.
    live.current.count = 3;
    setPhase("count");
    await sleep(700);
    // 2. Countdown with the marquee bulbs racing.
    for (const n of [3, 2, 1]) {
      live.current.count = n;
      sfx.count(n);
      await sleep(700);
    }
    // 3. Flash.
    sfx.shutter();
    flashRef.current?.classList.add("on");
    await sleep(70);
    flashRef.current?.classList.remove("on");

    // 4. Developing: lights flicker inside the booth while we make the picture.
    const base: Result = { sceneId, out, style, seconds, mode };
    let res: Result = { ...base, mode: "free" };
    live.current.progress = 0;
    const gem = mode === "gemini" && !!face.jpeg;
    live.current.genLabel = gem ? (out === "photo" ? "DEVELOPING" : "FILMING") : "DEVELOPING";
    setPhase(gem ? "gen" : "dev");
    const stopHum = startDeveloping();

    if (gem && face.jpeg) {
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
          let job = prev;
          if (!job) {
            const started = await startVideo({ face: face.jpeg, sceneId, style, seconds });
            job = { id: started.id, at: Date.now(), sceneId, style, seconds };
            activeVideo.set(job);
          } else {
            setToast("Picking up the video that was already being made in this browser.");
          }
          // A resumed video keeps the place, style and length it was made with.
          const made: Result = { ...base, sceneId: job.sceneId, style: job.style, seconds: job.seconds };
          try {
            const blob = await waitForVideo(job.id, (ms) => {
              live.current.progress = Math.min(0.97, 1 - Math.exp(-ms / LIMITS.videoTypicalMs));
            });
            res = { ...made, videoUrl: URL.createObjectURL(blob), jobId: job.id };
            activeVideo.clear();
          } catch (e) {
            // Forget the job only once it has really ended; on a timeout it may still finish.
            // A failed download keeps it too: the film is made, Roll it! picks it up again.
            if (e instanceof GenError && e.kind !== "timeout" && e.kind !== "download") activeVideo.clear();
            res = { ...made };
            throw e;
          }
        }
      } catch (e) {
        const msg = e instanceof GenError ? e.message : "Something went wrong. Here is your free pixel preview instead.";
        // The free films ran out between loading the page and pressing Roll it:
        // offer a key once the show is over.
        if (e instanceof GenError && (e.kind === "free_gone" || e.kind === "free_used" || e.kind === "nokey")) {
          keyAfterShow = e.kind === "free_used" ? "used" : "gone";
        }
        res = { ...res, mode: "free", fallback: msg, videoUrl: undefined, image: undefined, imageEl: undefined };
      }
    } else {
      // Free mode is instant, but give the booth a moment to put on its show.
      const t0 = Date.now();
      while (Date.now() - t0 < SHOW.freeDevelopMs) {
        live.current.progress = (Date.now() - t0) / SHOW.freeDevelopMs;
        await sleep(80);
      }
    }
    live.current.progress = 1;
    stopHum();

    // 5. Printing: the strip slides out of the booth's slot.
    showRef.current.paper = await paperFor(res, face.small);
    live.current.result = res;
    setPhase("print");
    sfx.print(SHOW.printMs / 1000);
    const p0 = performance.now();
    while (performance.now() - p0 < SHOW.printMs) {
      showRef.current.print = (performance.now() - p0) / SHOW.printMs;
      await sleep(16);
    }
    showRef.current.print = 1;
    await sleep(SHOW.holdMs);

    // 6. The booth steps back to the left and the print card lands beside it.
    showRef.current.print = -1;
    live.current.t0 = performance.now() / 1000;
    setResult(res);
    setShared("no");
    setPhase("result");
    if (gem) refreshConfig(); // free films left / used on this device
    if (res.fallback) sfx.sad();
    else sfx.tada();
    go("result");
    if (keyAfterShow) openKey(keyAfterShow);
    requestAnimationFrame(() => requestAnimationFrame(() => setPrintOut(true)));
    } catch {
      // Never leave the booth stuck mid-show.
      showRef.current.print = -1;
      setPhase("idle");
      go("make");
      sfx.sad();
      setToast("Something went wrong with the booth. Please try again.");
    } finally {
      snapping.current = false;
    }
  };

  /* ---------- saving ---------- */
  const save = async () => {
    if (!result || busySaving) return;
    const sc = sceneById(result.sceneId)!;
    const name = `gemini-photobooth-${sc.id}-${result.style}`;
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

  /**
   * Share this guest's own film: the phone's share sheet (Instagram, TikTok...) with the
   * hashtags as text where the browser can share files, otherwise a normal download.
   */
  const shareFilm = async () => {
    if (!result?.videoUrl || busySaving) return;
    const sc = sceneById(result.sceneId)!;
    try {
      const blob = await (await fetch(result.videoUrl)).blob();
      const file = new File([blob], `gemini-photobooth-${sc.id}-${result.style}.mp4`, { type: blob.type || "video/mp4" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text: BRAND.shareTags });
        return;
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return; // closed the share sheet
    }
    await save();
    setToast(`Saved! Post it with ${BRAND.shareTags}`);
  };

  const copyTags = async (btn: HTMLButtonElement) => {
    try {
      await navigator.clipboard.writeText(BRAND.shareTags);
      btn.textContent = "Copied";
    } catch {
      btn.textContent = "Select them";
    }
    setTimeout(() => (btn.textContent = "Copy hashtags"), 1400);
  };

  /** Opt-in: copy this Gemini film into the booth gallery (/gallery). */
  const addToGallery = async () => {
    if (!result?.videoUrl || shared === "saving" || shared === "done") return;
    setShared("saving");
    try {
      const headers = { "x-scene": result.sceneId, "x-style": result.style, "x-gallery-consent": "yes", "x-booth-client": clientId() };
      // Deployments copy the film inside Blob storage by job id; a local booth uploads the bytes.
      const r =
        storage === "blob" && result.jobId
          ? await fetch("/api/gallery", { method: "POST", headers: { ...headers, "content-type": "application/json" }, body: JSON.stringify({ jobId: result.jobId }) })
          : await fetch("/api/gallery", { method: "POST", headers: { ...headers, "content-type": "video/mp4" }, body: await (await fetch(result.videoUrl)).blob() });
      if (!r.ok) throw new Error("upload failed");
      setShared("done");
      setToast("Added to the gallery!");
    } catch {
      setShared("asking");
      setToast("Couldn't add it to the gallery. Try again.");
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
  const gemPrice = out === "photo" ? formatUsd(IMAGE_MODEL.usdPerImage) : formatUsd(estimateVideoUsd(seconds));

  return (
    <>
      <div className={`flash`} ref={flashRef} />
      <div className="wrap">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button className="brand" type="button" onClick={() => go("start")} disabled={showing}>
            {BRAND.logo[0]} <span>{BRAND.logo[1]}</span>
          </button>
          <div className="flex flex-wrap items-center justify-end gap-2">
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
            <a className="btn small ghost" href="/gallery">Films</a>
            <button
              className="btn small"
              type="button"
              aria-pressed={!sfxMuted}
              onClick={toggleSfx}
            >
              {sfxMuted ? "SFX: Off" : "SFX: On"}
            </button>
            <button className="btn small" type="button" onClick={() => openKey()} aria-label="Settings and Gemini key">
              {hasKey ? "Key ✓" : "Key"}
            </button>
          </div>
        </div>

        <main className={`main ${step === "start" ? "start-grid" : ""}`}>
        {step === "start" && <QrCard />}
        <section className="stage" data-layout={layout}>
          <div className="boothcol">
            <Booth3D onTick={onTick} showRef={showRef} />
            {showing && <ShowCaption phase={phase} live={live} gemini={mode === "gemini" && !!face?.jpeg} out={out} />}
          </div>
          <div className="sidecol" inert={layout !== "side"} aria-hidden={layout !== "side"}>
        {step === "photo" && (
            <section className="panel" data-p="photo">
              <h2>First, your face</h2>
              <p className="lede">A front-facing selfie works best. It stays on this device unless you use Gemini.</p>
              <label
                className={`drop ${over ? "over" : ""}`}
                tabIndex={0}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileRef.current?.click(); } }}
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
                <button
                  className="btn primary"
                  type="button"
                  disabled={!face}
                  onClick={() => {
                    if (agreed) go("scene");
                    else {
                      setAgreeTick(false);
                      setAgreeOpen(true);
                    }
                  }}
                >
                  Next
                </button>
              </div>
            </section>
          )}
  
          {step === "scene" && (
            <section className="panel" data-p="scene">
              <h2>Pick a place</h2>
              <p className="lede">Each place has its own move.</p>
              {OPEN_EVENTS.length > 1 && (
              <div className="seg events" role="group" aria-label="Event">
                {OPEN_EVENTS.map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    aria-pressed={eventId === e.id}
                    data-testid={`event-${e.id}`}
                    onClick={() => {
                      if (e.id === eventId) return;
                      // Remember the pick in this event, and restore the one from the other.
                      pickPerEvent.current[eventId] = sceneId;
                      setEventId(e.id);
                      setSceneId(pickPerEvent.current[e.id] ?? scenesOf(e.id)[0]!.id);
                    }}
                  >
                    {e.name}
                  </button>
                ))}
              </div>
              )}
              <div className="scenes">
                {eventScenes.map((sc) => (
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
              <h2>{OUTPUTS.length > 1 ? "Photo or video?" : "Make your video"}</h2>
              <p className="lede">You at {scene.name}: {scene.move.toLowerCase()}.</p>
  
              {OUTPUTS.length > 1 && (
                <div className="seg" role="group" aria-label="Output">
                  {OUTPUTS.map((o) => (
                    <button key={o} type="button" aria-pressed={out === o} onClick={() => setOut(o)}>
                      {o === "photo" ? "Photo" : "Video"}
                    </button>
                  ))}
                </div>
              )}
              {out === "video" && (
                <>
                  <p className="label">Length</p>
                  <div className="seg" role="group" aria-label="Length">
                    {(usingFree && free ? [free.seconds] : VIDEO_MODEL.durations).map((s) => (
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
              {(
                <>
                  <p className="note">
                    {out === "photo" ? `${IMAGE_MODEL.label} makes a 3:4 photo.` : `${VIDEO_MODEL.label} makes a ${seconds}s vertical video with sound.`}{" "}
                    {usingFree && free ? (
                      <>
                        <b>Free film on us!</b> {free.left} of {free.limit} left.
                      </>
                    ) : !hasKey ? (
                      <>
                        {freeGoneHere && free?.usedHere ? "You already made your free film." : "The free films are all gone for now."} Add your own Gemini key to keep going.
                      </>
                    ) : (
                      <>
                        Estimated cost on your key: <b>{gemPrice}</b>. Image and video generation need a key with billing.
                      </>
                    )}
                  </p>
                  <label className="check">
                    <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} data-testid="consent" />
                    <span>This is my photo, or I have permission to use it.</span>
                  </label>
                </>
              )}
  
              <div className="actions">
                <button className="btn ghost" type="button" onClick={() => go("scene")}>Back</button>
                <button className="btn primary big" type="button" data-sfx="none" disabled={busy || !face?.jpeg || ((hasKey || pendingVideo) && !consent)} onClick={roll}>
                  {out === "photo" ? "Snap it!" : "Roll it!"}
                </button>
              </div>
            </section>
          )}
  
          {step === "result" && result && (
            <div className="result-wrap">
              <div aria-live="polite">
                <div className={`print ${printOut ? "out" : ""}`} data-testid="print">
                  <p className="eyebrow">{BRAND.cardEyebrow}</p>
                  <p className="made">{BRAND.filmHeadline}</p>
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
              <section className="panel" data-p="result">
              <h2>{result.out === "photo" ? "Your photo is ready!" : "Your film is ready!"}</h2>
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
                {result.videoUrl && shared !== "done" && (
                  <button className="btn" type="button" onClick={() => setShared("asking")} disabled={shared === "saving"}>
                    Add to gallery
                  </button>
                )}
                {shared === "done" && <a className="btn" href="/gallery">See the gallery</a>}
                <button className="btn" type="button" onClick={() => go("scene")}>Try another place</button>
                <button className="btn ghost" type="button" onClick={() => go("photo")}>New face</button>
              </div>
              {result.mode === "gemini" && result.videoUrl && (
                <div className="share" data-testid="share">
                  <p className="m-0">
                    <b>Show it off!</b> Save your film and post it with <span className="tags" data-testid="share-tags">{BRAND.shareTags}</span>
                  </p>
                  <p className="m-0 small">Post only your own film, and only if everyone in it is OK with that.</p>
                  <div className="actions">
                    <button className="btn primary small" type="button" onClick={() => void shareFilm()} disabled={busySaving}>Share my film</button>
                    <button className="btn small" type="button" onClick={(e) => void copyTags(e.currentTarget)}>Copy hashtags</button>
                  </div>
                </div>
              )}
              {shared === "asking" && result.videoUrl && (
                <div className="warn">
                  <p className="m-0">Your film will play on the booth&apos;s gallery page for everyone at the event. Only add it if everyone in it is OK with that.</p>
                  <div className="actions">
                    <button className="btn ghost small" type="button" onClick={() => setShared("no")}>Not now</button>
                    <button className="btn primary small" type="button" onClick={() => void addToGallery()}>Yes, add it</button>
                  </div>
                </div>
              )}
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
            </div>
          )}
  
          </div>
        </section>

        {step === "start" && (
          <section className="panel" data-p="start">
            <h2>Be the star of your own film</h2>
            <p className="lede">
              Snap a selfie, pick a spot in {OPEN_CITIES}, and Gemini Omni makes you the star of a short film there.
            </p>
            <div className="actions">
              <button className="btn primary big" type="button" onClick={() => go("photo")}>
                Step inside
              </button>
            </div>
            <p className="note legal-note">
              <a href="/terms">Terms</a> · <a href="/privacy">Privacy</a> · We never sell your data.
            </p>
          </section>
        )}

        {step !== "result" && toast && <div className="toast text-center">{toast}</div>}
        </main>
      </div>

      {agreeOpen && (
        <div
          className="sheet-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="agree-title"
          onClick={() => setAgreeOpen(false)}
          data-testid="agree-dialog"
        >
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <h3 id="agree-title">Before we start</h3>
            <ul className="agree-list">
              <li>
                <b>Your film may be shared.</b> If you add it to the gallery, it is shown publicly on this website, may be played on screens at the event, and may be shared by others.
              </li>
              <li>
                <b>Your photo goes to Google Gemini</b> only when you make a Gemini film, under Google&apos;s Gemini API terms. We don&apos;t store your photo.
              </li>
              <li>
                <b>We don&apos;t sell your data</b>, use it for ads, or use it to train AI. Films that aren&apos;t added to the gallery are deleted within a day.
              </li>
              <li>Only use your own photo, or one you have permission to use.</li>
            </ul>
            <label className="check">
              <input type="checkbox" checked={agreeTick} onChange={(e) => setAgreeTick(e.target.checked)} data-testid="agree-check" autoFocus />
              <span>
                I agree to the{" "}
                <a className="underline" href="/terms" target="_blank" rel="noreferrer">Terms</a> and{" "}
                <a className="underline" href="/privacy" target="_blank" rel="noreferrer">Privacy Policy</a>.
              </span>
            </label>
            <div className="actions">
              <button className="btn ghost" type="button" onClick={() => setAgreeOpen(false)}>Cancel</button>
              <button
                className="btn primary"
                type="button"
                disabled={!agreeTick}
                data-testid="agree"
                onClick={() => {
                  setAgreed(true);
                  setAgreeOpen(false);
                  go("scene");
                }}
              >
                I agree
              </button>
            </div>
          </div>
        </div>
      )}

      {settingsOpen && (
        <SettingsSheet
          free={free}
          localKey={localKey}
          reason={keyReason}
          onSave={(k) => { keyStore.set(k); setLocalKey(keyStore.get()); }}
          onClear={() => { keyStore.clear(); setLocalKey(""); }}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {confirmOpen && (
        <div
          className="sheet-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-title"
          onClick={() => setConfirmOpen(false)}
          onKeyDown={(e) => { if (e.key === "Escape") setConfirmOpen(false); }}
        >
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <h3 id="confirm-title">{usingFree ? "Make your free film?" : "Make this video?"}</h3>
            {usingFree && free ? (
              <p>
                This {seconds}-second film is <b>on us</b>. There are {free.left} of {free.limit} free films left. It can take a minute or two.
              </p>
            ) : (
              <p>
                A {seconds}-second {VIDEO_MODEL.resolution} video from {VIDEO_MODEL.label} costs about <b>{formatUsd(estimateVideoUsd(seconds))}</b> on your Gemini key. It can take a minute or two. One video at a time.
              </p>
            )}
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

/** The picture on the strip that slides out of the booth: a little white-bordered print. */
async function paperFor(r: Result, face: HTMLCanvasElement | null): Promise<HTMLCanvasElement> {
  const c = makeCanvas(300, 400);
  const g = c.getContext("2d")!;
  g.fillStyle = "#fffdf8";
  g.fillRect(0, 0, 300, 400);
  const x = 16, y = 16, w = 268, h = 330;
  const cover = (src: CanvasImageSource, sw: number, sh: number) => {
    const k = Math.max(w / sw, h / sh);
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.drawImage(src, x + (w - sw * k) / 2, y + (h - sh * k) / 2, sw * k, sh * k);
    g.restore();
  };
  try {
    if (r.imageEl) cover(r.imageEl, r.imageEl.naturalWidth, r.imageEl.naturalHeight);
    else if (r.videoUrl) {
      const v = document.createElement("video");
      v.muted = true;
      v.src = r.videoUrl;
      await new Promise<void>((res) => {
        v.onloadeddata = () => { v.currentTime = Math.min(1, v.duration / 2 || 0); };
        v.onseeked = () => res();
        v.onerror = () => res();
        setTimeout(res, 2000);
      });
      if (v.videoWidth) cover(v, v.videoWidth, v.videoHeight);
    } else {
      const sc = sceneById(r.sceneId)!;
      const tmp = makeCanvas(W * 4, H * 4);
      composeScene(ctx2d(tmp), sc, sc.still, { face });
      cover(tmp, tmp.width, tmp.height);
    }
  } catch { /* leave the print blank */ }
  g.fillStyle = "#23212b";
  g.font = "bold 20px Georgia, serif";
  g.textAlign = "center";
  g.fillText(BRAND.filmHeadline, 150, 378);
  return c;
}

/** Status line and progress under the booth during the show. */
function ShowCaption({ phase, live, gemini, out }: { phase: Phase; live: React.RefObject<Live>; gemini: boolean; out: Output }) {
  const [, tick] = useState(0);
  const [i, setI] = useState(0);
  useEffect(() => {
    const a = setInterval(() => tick((n) => n + 1), 200);
    const b = setInterval(() => setI((n) => n + 1), 2600);
    return () => { clearInterval(a); clearInterval(b); };
  }, []);
  useEffect(() => setI(0), [phase]);
  const lines =
    phase === "count" ? SHOW_LINES.count
    : phase === "print" ? ["Printing your film..."]
    : !gemini ? SHOW_LINES.free
    : out === "photo" ? SHOW_LINES.photo : SHOW_LINES.video;
  const line = lines[Math.min(i, lines.length - 1)]!;
  const pct = Math.round(Math.max(0, Math.min(1, live.current.progress)) * 100);
  const showBar = phase === "gen" || phase === "dev" || phase === "print";
  return (
    <div className="showcap" role="status" aria-live="polite">
      <p key={line} className="showline">{line}</p>
      {showBar && (
        <div className="showbar" aria-hidden="true">
          <span style={{ width: `${phase === "print" ? 100 : pct}%` }} />
        </div>
      )}
      {phase === "gen" && (
        <div className="keepopen" role="alert">
          <b>Please keep this tab open</b>
          <span>
            Don&apos;t close the tab or your browser, and don&apos;t lock your phone, until your film is printed.
            {out === "video" ? " It takes about a minute or two." : ""}
          </span>
        </div>
      )}
    </div>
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
      g.imageSmoothingEnabled = false;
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
  if (L.phase === "print") {
    rect(sg, 0, 0, W, H, "#1d1f2b");
    for (let y = 0; y < H; y += 3) rect(sg, 0, y, W, 1, "#23263a");
    centerText(sg, "PRINTING", 44, 2, "#7ef0e0");
    const k = Math.floor(t * 6) % 4;
    for (let i = 0; i < 3; i++) rect(sg, 33 + i * 9, 66, 6, 6, i < k ? "#ffcf4a" : "#4a4760");
    centerText(sg, "TAKE IT!", 90, 1, "#fffdf8");
    return;
  }
  if ((L.step === "scene" || L.step === "make") && L.face) {
    composeScene(sg, sc, t % 6, { face: null });
    rect(sg, 0, H - 16, W, 16, "#23212b");
    centerText(sg, "READY?", H - 13, 2, "#ffd56b");
    return;
  }
  rect(sg, 0, 0, W, H, "#1d1f2b");
  for (let y = 0; y < H; y += 3) rect(sg, 0, y, W, 1, "#23263a");
  if (L.step === "photo" && L.face) {
    sg.drawImage(L.face.big, 17, 26, 56, 56);
    centerText(sg, "HI!", 92, 3, "#ffd56b");
    return;
  }
  centerText(sg, "GEMINI", 11, 2, "#7ef0e0");
  centerText(sg, "PHOTO", 24, 2, "#7ef0e0");
  centerText(sg, "BOOTH", 37, 2, "#7ef0e0");
  rect(sg, 33, 54, 24, 16, "#ffcf4a"); rect(sg, 40, 50, 10, 4, "#ffcf4a");
  rect(sg, 40, 57, 10, 10, "#23212b"); rect(sg, 42, 59, 6, 6, "#3a86ff"); rect(sg, 52, 56, 3, 2, "#ef476f");
  if (Math.floor(t * 2) % 2) centerText(sg, L.step === "photo" ? "ADD FACE" : "STEP IN", 86, 2, "#fffdf8");
}
