import "server-only";
import { randomUUID } from "node:crypto";
import { LIMITS, VIDEO_MODEL } from "@/config/models";
import { classifyError, client, logGeminiError, type ErrorKind } from "./gemini";

/**
 * Omni has no background mode, and one call can take minutes. So the server runs
 * each video as a job in memory:
 *
 *   POST /api/video          start a job, returns { id }
 *   GET  /api/video/status   { status: "running" | "done" | "failed", elapsedMs, error? }
 *   GET  /api/video/file     streams the finished MP4 once, then frees it
 *
 * The API key lives only inside the running call. It is not kept on the job.
 * Jobs are forgotten after LIMITS.videoJobTtlMs. No database: restart = jobs gone.
 */

export interface VideoJob {
  id: string;
  clientId: string;
  status: "running" | "done" | "failed";
  startedAt: number;
  finishedAt?: number;
  error?: ErrorKind;
  video?: Buffer;
  mimeType?: string;
}

const g = globalThis as unknown as { __pbcJobs?: Map<string, VideoJob> };
const jobs: Map<string, VideoJob> = (g.__pbcJobs ??= new Map());

function sweep(): void {
  const now = Date.now();
  for (const [id, j] of jobs) if (now - j.startedAt > LIMITS.videoJobTtlMs + LIMITS.videoCallTimeoutMs) jobs.delete(id);
}

export function getJob(id: string): VideoJob | undefined {
  sweep();
  return jobs.get(id);
}

export function runningJobFor(clientId: string): VideoJob | undefined {
  sweep();
  for (const j of jobs.values()) if (j.clientId === clientId && j.status === "running") return j;
  return undefined;
}

export function takeVideo(id: string): { video: Buffer; mimeType: string } | null {
  const j = jobs.get(id);
  if (!j || j.status !== "done" || !j.video) return null;
  const out = { video: j.video, mimeType: j.mimeType ?? "video/mp4" };
  jobs.delete(id);
  return out;
}

export interface StartArgs {
  key: string;
  clientId: string;
  prompt: string;
  face: { mimeType: string; data: string };
  seconds: number;
}

/** Shape of the part of an Omni interaction we read. */
interface OmniResult {
  status?: string;
  output_video?: { data?: string; uri?: string; mime_type?: string };
}

export function startVideoJob(a: StartArgs): VideoJob {
  const job: VideoJob = { id: randomUUID(), clientId: a.clientId, status: "running", startedAt: Date.now() };
  jobs.set(job.id, job);

  const fail = (kind: ErrorKind) => {
    job.status = "failed";
    job.error = kind;
    job.finishedAt = Date.now();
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
        return fail("blocked");
      }
      if (out?.data) {
        job.video = Buffer.from(out.data, "base64");
      } else if (out?.uri && /^https:\/\/[a-z0-9.-]+\.googleapis\.com\//.test(out.uri)) {
        const r = await fetch(out.uri, { headers: { "x-goog-api-key": a.key } });
        if (!r.ok) return fail(r.status === 403 ? "billing" : "server");
        job.video = Buffer.from(await r.arrayBuffer());
      } else {
        console.warn(`[gemini] video: no output_video in response (keys: ${Object.keys(res ?? {}).join(", ")})`);
        return fail("blocked");
      }
      job.mimeType = out?.mime_type ?? "video/mp4";
      job.status = "done";
      job.finishedAt = Date.now();
    } finally {
      clearTimeout(timer);
    }
  };

  // Not awaited on purpose: the request returns right away and the browser polls.
  run().catch((e) => {
    const kind = classifyError(e);
    logGeminiError("video", e, a.key, kind);
    fail(kind);
  });
  return job;
}
