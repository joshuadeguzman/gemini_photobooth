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
  /** Called if the job fails, e.g. to give a free-film slot back. */
  onFail?: () => Promise<void>;
}

/** Shape of the part of an Omni interaction we read. */
interface OmniResult {
  status?: string;
  output_video?: { data?: string; uri?: string; mime_type?: string };
}

export async function startVideoJob(a: StartArgs): Promise<VideoJob> {
  const job: VideoJob = { id: randomUUID(), clientId: a.clientId, status: "running", startedAt: Date.now() };
  await saveJob(job);
  await setLock(a.clientId, job.id);

  const finish = async (patch: Partial<VideoJob>) => {
    Object.assign(job, patch, { finishedAt: Date.now() });
    await saveJob(job);
    await setLock(a.clientId, null);
    if (job.status === "failed") await a.onFail?.().catch(() => undefined);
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
      if (out?.data) {
        video = Buffer.from(out.data, "base64");
      } else if (out?.uri && /^https:\/\/[a-z0-9.-]+\.googleapis\.com\//.test(out.uri)) {
        const r = await fetch(out.uri, { headers: { "x-goog-api-key": a.key } });
        if (!r.ok) return finish({ status: "failed", error: r.status === 403 ? "billing" : "server" });
        video = Buffer.from(await r.arrayBuffer());
      } else {
        console.warn(`[gemini] video: no output_video in response (keys: ${Object.keys(res ?? {}).join(", ")})`);
        return finish({ status: "failed", error: "blocked" });
      }
      const mimeType = out?.mime_type ?? "video/mp4";
      // ~60% smaller at the same visible quality; keeps the original if anything fails.
      const small = await compressVideo(video);
      const stored = await saveVideo(job.id, small.video, small.compressed ? "video/mp4" : mimeType);
      const blurhash = (await blurhashOf(small.video)) ?? undefined;
      await finish({ status: "done", mimeType, videoPath: stored?.path, videoUrl: stored?.url, blurhash });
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
