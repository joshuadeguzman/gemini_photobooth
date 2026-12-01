/* Save the free preview as a PNG or a short WebM/MP4, and save Gemini results. */
import { H, W, ctx2d, makeCanvas } from "@/lib/pixel";
import { composeScene } from "@/lib/render25d";
import type { SceneDef } from "@/scenes/types";

export function downloadBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function dataUrlToBlob(u: string): Promise<Blob> {
  return (await fetch(u)).blob();
}

export function previewPng(scene: SceneDef, face: CanvasImageSource | null): Promise<Blob> {
  const c = makeCanvas(W * 8, H * 8);
  composeScene(ctx2d(c), scene, scene.still, { face });
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("PNG failed"))), "image/png"));
}

export function recordMime(): string | null {
  if (typeof MediaRecorder === "undefined") return null;
  return ["video/mp4;codecs=avc1", "video/webm;codecs=vp9", "video/webm", "video/mp4"].find((m) => MediaRecorder.isTypeSupported(m)) ?? null;
}

/** Record `seconds` of the 2.5D preview in real time. */
export async function previewVideo(scene: SceneDef, face: CanvasImageSource | null, seconds = 4): Promise<{ blob: Blob; ext: string }> {
  const mime = recordMime();
  if (!mime) throw new Error("This browser can't record video.");
  const c = makeCanvas(W * 6, H * 6);
  const g = ctx2d(c);
  composeScene(g, scene, 0, { face });
  const rec = new MediaRecorder(c.captureStream(30), { mimeType: mime, videoBitsPerSecond: 4_000_000 });
  const parts: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && parts.push(e.data);
  const done = new Promise((res) => (rec.onstop = res));
  rec.start();
  const t0 = performance.now();
  await new Promise<void>((res) => {
    const f = () => {
      const t = (performance.now() - t0) / 1000;
      composeScene(g, scene, Math.min(t, seconds), { face });
      if (t < seconds) requestAnimationFrame(f);
      else res();
    };
    f();
  });
  rec.stop();
  await done;
  const type = mime.split(";")[0]!;
  return { blob: new Blob(parts, { type }), ext: type.includes("mp4") ? "mp4" : "webm" };
}
