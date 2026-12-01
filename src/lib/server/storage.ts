import "server-only";
import { copy, del, get, list, put, setTtl } from "@vercel/blob";

/**
 * Where video jobs and gallery films live.
 *
 *   memory + disk  Local booth (default). Jobs in this process's memory,
 *                  gallery films in ./gallery.
 *   Vercel Blob    When a Blob store is connected to the Vercel project: either
 *                  BLOB_STORE_ID (keyless OIDC, Vercel's default) or
 *                  BLOB_READ_WRITE_TOKEN is set. Needed on serverless, where
 *                  requests land on different instances and the file system is
 *                  read-only.
 *
 * Blob access follows the store: "private" by default (Vercel's default, and
 * right for films of real people), "public" with BLOB_ACCESS=public.
 *   private  films are served through our routes, behind the passcode gate,
 *            in chunks of at most CHUNK bytes (under Vercel's response limit).
 *   public   the browser is redirected to the Blob CDN. URLs are unguessable
 *            (UUIDs and random suffixes).
 * Job files expire after JOB_TTL_DAYS.
 */
export const usingBlob = (): boolean => Boolean(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN);
export const blobAccess = (): "public" | "private" => (process.env.BLOB_ACCESS === "public" ? "public" : "private");

/** Largest piece of a film one response carries (Vercel caps function responses at 4.5 MB). */
export const CHUNK = 4 * 1024 * 1024;

const JOB_TTL_DAYS = 1;

export interface JobRecord {
  id: string;
  clientId: string;
  status: "running" | "done" | "failed";
  startedAt: number;
  finishedAt?: number;
  error?: string;
  mimeType?: string;
  /** Blob mode: the finished video's pathname and URL in the store. */
  videoPath?: string;
  videoUrl?: string;
  /** Blurry preview of the film (see filmName.ts). */
  blurhash?: string;
  /** Set once the film was added to the gallery, so it can't be copied again and again. */
  galleryFile?: string;
  /** What the film was made with, so the gallery files it under the right place and event. */
  sceneId?: string;
  style?: string;
}

/* ---------- memory (local) ---------- */
const g = globalThis as unknown as { __gpbJobs?: Map<string, JobRecord>; __gpbVideos?: Map<string, Buffer>; __gpbLocks?: Map<string, string> };
const memJobs = (g.__gpbJobs ??= new Map());
const memVideos = (g.__gpbVideos ??= new Map());
const memLocks = (g.__gpbLocks ??= new Map());

/* ---------- blob helpers ---------- */
async function blobJson<T>(pathname: string): Promise<T | null> {
  try {
    const r = await get(pathname, { access: blobAccess(), useCache: false });
    if (!r || r.statusCode !== 200) return null;
    return (await new Response(r.stream).json()) as T;
  } catch {
    return null;
  }
}

async function putJson(pathname: string, data: unknown): Promise<void> {
  await put(pathname, JSON.stringify(data), {
    access: blobAccess(),
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json",
    cacheControlMaxAge: 60,
  });
}

/* ---------- jobs ---------- */
export async function saveJob(rec: JobRecord): Promise<void> {
  if (!usingBlob()) {
    memJobs.set(rec.id, { ...rec });
    return;
  }
  await putJson(`jobs/${rec.id}.json`, rec);
  await setTtl(`jobs/${rec.id}.json`, { ttlDays: JOB_TTL_DAYS }).catch(() => undefined);
}

export async function loadJob(id: string): Promise<JobRecord | null> {
  if (!usingBlob()) return memJobs.get(id) ?? null;
  return blobJson<JobRecord>(`jobs/${id}.json`);
}

/** Set a blob to expire after JOB_TTL_DAYS, retrying twice. True when it worked. */
async function expireInADay(pathOrUrl: string): Promise<boolean> {
  for (let i = 0; i < 3; i++) {
    try {
      await setTtl(pathOrUrl, { ttlDays: JOB_TTL_DAYS });
      return true;
    } catch {
      await new Promise((r) => setTimeout(r, 300 * (i + 1)));
    }
  }
  return false;
}

/** Store the finished video. Returns where it is in Blob mode. */
export async function saveVideo(id: string, video: Buffer, mimeType: string): Promise<{ path: string; url: string } | undefined> {
  if (!usingBlob()) {
    memVideos.set(id, video);
    return undefined;
  }
  const r = await put(`jobs/${id}.mp4`, video, { access: blobAccess(), addRandomSuffix: true, contentType: mimeType });
  // The privacy policy promises unpublished films are gone within a day. If the
  // expiry can't be set, delete the film now rather than keep it forever.
  if (!(await expireInADay(r.url))) {
    await del(r.url).catch(() => undefined);
    throw new Error("could not set the film's expiry");
  }
  return { path: r.pathname, url: r.url };
}

/** Parse a Range header and cap the piece at CHUNK bytes. `size` may be unknown. */
export function clampRange(header: string | null, size?: number): { start: number; end: number } {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header ?? "");
  let start = 0;
  let end = CHUNK - 1;
  if (m && m[1]) {
    start = Number(m[1]);
    end = m[2] ? Number(m[2]) : start + CHUNK - 1;
  } else if (m && m[2] && size !== undefined) {
    start = Math.max(0, size - Number(m[2])); // suffix range: last N bytes
    end = size - 1;
  }
  end = Math.min(end, start + CHUNK - 1);
  if (size !== undefined) end = Math.min(end, size - 1);
  return { start, end };
}

/**
 * Serve a stored film as a 206 piece of at most CHUNK bytes. Video players send
 * Range requests on their own; our downloader asks piece by piece.
 */
export async function serveBlob(pathname: string, rangeHeader: string | null): Promise<Response> {
  const { start, end } = clampRange(rangeHeader);
  const r = await get(pathname, { access: blobAccess(), headers: { range: `bytes=${start}-${end}` } }).catch(() => null);
  if (!r || r.statusCode !== 200) return new Response("Not found", { status: 404 });
  const cr = r.headers.get("content-range"); // "bytes 0-4194303/7340032"
  const total = cr ? Number(cr.split("/")[1]) : NaN;
  const headers: Record<string, string> = {
    "content-type": r.headers.get("content-type") ?? "video/mp4",
    "accept-ranges": "bytes",
    "cache-control": "private, max-age=300",
  };
  if (!cr || !Number.isFinite(total)) {
    // The store sent the whole file (it was small): plain 200.
    return new Response(r.stream, { status: 200, headers });
  }
  const len = r.headers.get("content-length");
  if (len) headers["content-length"] = len;
  headers["content-range"] = cr;
  return new Response(r.stream, { status: 206, headers });
}

/** Memory mode only: hand over the video once and free it. */
export function takeMemoryVideo(id: string): Buffer | null {
  const v = memVideos.get(id) ?? null;
  memVideos.delete(id);
  memJobs.delete(id);
  return v;
}

export function forgetMemoryJobsOlderThan(ms: number): void {
  const now = Date.now();
  for (const [id, j] of memJobs) if (now - j.startedAt > ms) { memJobs.delete(id); memVideos.delete(id); }
}

/* ---------- one running video per browser ---------- */
export async function lockFor(clientId: string): Promise<string | null> {
  if (!usingBlob()) return memLocks.get(clientId) ?? null;
  return (await blobJson<{ id: string }>(`clients/${clientId}.json`))?.id ?? null;
}

export async function setLock(clientId: string, jobId: string | null): Promise<void> {
  if (!usingBlob()) {
    if (jobId) memLocks.set(clientId, jobId);
    else memLocks.delete(clientId);
    return;
  }
  await putJson(`clients/${clientId}.json`, { id: jobId });
  await setTtl(`clients/${clientId}.json`, { ttlDays: JOB_TTL_DAYS }).catch(() => undefined);
}

/* ---------- gallery ---------- */
export interface BlobFilm {
  /** Name without Blob's random suffix: carries place, style and time. */
  file: string;
  /** Name in the store, with its suffix: used to serve it. */
  stored: string;
  url: string;
  uploadedAt: number;
}

export async function listBlobFilms(): Promise<BlobFilm[]> {
  if (!usingBlob()) return [];
  const out: BlobFilm[] = [];
  let cursor: string | undefined;
  do {
    const page = await list({ prefix: "gallery/", cursor, limit: 1000 });
    for (const b of page.blobs) {
      // Blob adds "-<random>" before ".mp4"; drop it so the name parses like a local film.
      const stored = b.pathname.slice("gallery/".length);
      // Blob's suffix is mixed-case letters and digits only, so it never eats the "-bh..." segment.
      const file = /-bh[A-Za-z0-9_-]{38}\.mp4$/.test(stored) ? stored : stored.replace(/-[A-Za-z0-9]{16,}(\.mp4)$/, "$1");
      if (stored.endsWith(".mp4")) out.push({ file, stored, url: b.url, uploadedAt: new Date(b.uploadedAt).getTime() });
    }
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return out;
}

/**
 * Copy a finished job video into the gallery (Blob to Blob, nothing passes through us).
 * A random suffix keeps the public URL unguessable: the name alone (place, style,
 * time) would let someone find films without going through the passcode gate.
 */
export async function copyJobToGallery(videoPathOrUrl: string, file: string): Promise<string> {
  const r = await copy(videoPathOrUrl, `gallery/${file}`, { access: blobAccess(), addRandomSuffix: true, contentType: "video/mp4" });
  return r.url;
}
