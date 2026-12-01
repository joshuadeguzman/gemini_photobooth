import "server-only";
import { randomUUID } from "node:crypto";
import { waitUntil } from "@vercel/functions";
import { LIMITS, VIDEO_MODEL } from "@/config/models";
import { blurhashOf, compressVideo } from "./compress";
import { classifyError, client, logGeminiError, type ErrorKind } from "./gemini";
import { forgetMemoryJobsOlderThan, loadJob, lockFor, saveJob, saveVideo, setLock, type JobRecord } from "./storage";

/**
 * Omni has no background mode, and one call can take minutes. So each video is a job:
 *
 *   POST /api/video          start a job, returns { id }
 *   GET  /api/video/status   { status: "running" | "done" | "failed", elapsedMs, error? }
 *   GET  /api/video/file     the finished MP4 (redirect to Blob, or streamed from memory)
 *
 * The Omni call keeps running after POST answers: `waitUntil` tells Vercel to keep
 * the function alive until it ends (up to the route's maxDuration). Job state lives
 * in storage.ts: memory locally, Vercel Blob on serverless, so any instance can
 * answer the status check.
 *
 * The API key lives only inside the running call. It is never stored.
 */

export type VideoJob = JobRecord;

export async function getJob(id: string): Promise<VideoJob | null> {
  forgetMemoryJobsOlderThan(LIMITS.videoJobTtlMs + LIMITS.videoCallTimeoutMs);
  const j = await loadJob(id);
  // A job that ran past the call timeout without finishing was lost (instance died).
  if (j && j.status === "running" && Date.now() - j.startedAt > LIMITS.videoCallTimeoutMs + 60_000) {
    return { ...j, status: "failed", error: "timeout" };
  }
  return j;
}

export async function runningJobFor(clientId: string): Promise<VideoJob | null> {
  const id = await lockFor(clientId);
  if (!id) return null;
  const j = await getJob(id);
  return j && j.status === "running" ? j : null;
}

export interface StartArgs {
  key: string;
  clientId: string;
  prompt: string;
  face: { mimeType: string; data: string };
  seconds: number;
  /** Recorded on the job so "Add to gallery" files the film correctly. */
  sceneId: string;
  style: string;
  /** Called if the job fails, with the error kind (e.g. to give a free-film slot back). */
  onFail?: (kind: string) => Promise<void>;
}

/** Shape of the part of an Omni interaction we read. */
interface OmniResult {
  status?: string;
  output_video?: { data?: string; uri?: string; mime_type?: string };
}

export async function startVideoJob(a: StartArgs): Promise<VideoJob> {
  const job: VideoJob = { id: randomUUID(), clientId: a.clientId, status: "running", startedAt: Date.now(), sceneId: a.sceneId, style: a.style };
  await saveJob(job);
  await setLock(a.clientId, job.id);

  /** True once Gemini has produced (and billed) the video. */
  let generated = false;
  const finish = async (patch: Partial<VideoJob>) => {
    Object.assign(job, patch, { finishedAt: Date.now() });
    await saveJob(job);
    await setLock(a.clientId, null);
    // After generation the film was paid for, so the reason doesn't matter: keep the slot.
    if (job.status === "failed") await a.onFail?.(generated ? "after_generation" : job.error ?? "server").catch(() => undefined);
  };

  const run = async () => {
    const ai = client(a.key);
    const call = ai.interactions.create({
      model: VIDEO_MODEL.id,
      input: [
        { type: "image", data: a.face.data, mime_type: a.face.mimeType },
        { type: "text", text: a.prompt },
      ],
      response_format: {
        type: "video",
        aspect_ratio: VIDEO_MODEL.aspectRatio,
        resolution: VIDEO_MODEL.resolution,
        duration: `${a.seconds}s`,
      },
    } as never) as Promise<unknown>;

    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_, rej) => {
      timer = setTimeout(() => rej(Object.assign(new Error("timeout"), { name: "AbortError" })), LIMITS.videoCallTimeoutMs);
    });
    try {
      const res = (await Promise.race([call, timeout])) as OmniResult;
      const out = res?.output_video;
      if (res?.status && res.status !== "completed") {
        console.warn(`[gemini] video ended with status ${res.status}`);
        return finish({ status: "failed", error: "blocked" });
      }
      let video: Buffer;
      if (out?.data || out?.uri) generated = true;
      if (out?.data) {
        video = Buffer.from(out.data, "base64");
      } else if (out?.uri && out.uri.startsWith("https://generativelanguage.googleapis.com/")) {
        // Only Gemini's own host ever gets the key; any other URL is ignored.
        // No automatic redirects: a redirect would carry the key header along.
        let r = await fetch(out.uri, { headers: { "x-goog-api-key": a.key }, redirect: "manual" });
        const loc = r.headers.get("location");
        if (r.status >= 300 && r.status < 400 && loc) {
          const next = new URL(loc, out.uri);
          if (next.protocol !== "https:" || !/\.(googleapis|googleusercontent)\.com$/.test(next.hostname)) {
            return finish({ status: "failed", error: "server" });
          }
          r = await fetch(next, { redirect: "error" }); // the signed redirect needs no key
        }
        if (!r.ok) return finish({ status: "failed", error: "server" });
        if (Number(r.headers.get("content-length") ?? 0) > 200 * 1024 * 1024) return finish({ status: "failed", error: "server" });
        video = Buffer.from(await r.arrayBuffer());
      } else {
        console.warn(`[gemini] video: no output_video in response (keys: ${Object.keys(res ?? {}).join(", ")})`);
        return finish({ status: "failed", error: "blocked" });
      }
      const mimeType = out?.mime_type ?? "video/mp4";
      // ~60% smaller at the same visible quality; keeps the original if anything fails.
      // The function has 300 s in all. Compression and the preview need up to ~45 s;
      // if there isn't that much left, store the original rather than be cut off.
      const timeLeft = 300_000 - (Date.now() - job.startedAt);
      const small = timeLeft > 60_000 ? await compressVideo(video) : { video, compressed: false };
      const stored = await saveVideo(job.id, small.video, small.compressed ? "video/mp4" : mimeType);
      const blurhash = timeLeft > 40_000 ? (await blurhashOf(small.video)) ?? undefined : undefined;
      await finish({ status: "done", mimeType: small.compressed ? "video/mp4" : mimeType, videoPath: stored?.path, videoUrl: stored?.url, blurhash });
    } finally {
      clearTimeout(timer);
    }
  };

  const work = run().catch(async (e) => {
    const kind: ErrorKind = classifyError(e);
    logGeminiError("video", e, a.key, kind);
    await finish({ status: "failed", error: kind }).catch(() => undefined);
  });
  // Keep the serverless function alive until the video is done. Locally the promise just runs.
  waitUntil(work);
  return job;
}
