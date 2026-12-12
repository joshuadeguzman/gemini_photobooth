/**
 * Browser side of the Gemini calls. The user's key (if any) is kept in localStorage
 * and sent only to our own /api routes in the x-gemini-key header.
 */
import { LIMITS } from "@/config/models";
import type { StyleId } from "@/config/prompts";

const KEY_STORE = "gpb.geminiKey";
const CLIENT_STORE = "gpb.clientId";
const ACTIVE_VIDEO = "gpb.activeVideo";

// Before the rename these keys started with "pbc.". Move them over once so a
// returning guest keeps their key and any video they were waiting on.
try {
  for (const k of ["geminiKey", "clientId", "activeVideo"]) {
    const old = localStorage.getItem(`pbc.${k}`);
    if (old !== null && localStorage.getItem(`gpb.${k}`) === null) localStorage.setItem(`gpb.${k}`, old);
    localStorage.removeItem(`pbc.${k}`);
  }
  localStorage.removeItem("pbc.muted");
} catch { /* no storage on the server, or storage blocked */ }

function safeGet(k: string): string | null {
  try { return localStorage.getItem(k); } catch { return null; }
}
function safeSet(k: string, v: string | null): void {
  try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* storage blocked */ }
}

export const keyStore = {
  get: (): string => safeGet(KEY_STORE) ?? "",
  set: (k: string) => safeSet(KEY_STORE, k.trim() || null),
  clear: () => safeSet(KEY_STORE, null),
};

export function clientId(): string {
  let id = safeGet(CLIENT_STORE);
  if (!id) {
    id = crypto.randomUUID();
    safeSet(CLIENT_STORE, id);
  }
  return id;
}

/** The video job this browser is waiting on, so a reload does not start a second one. */
/** What was asked for, kept with the job so a resumed video gets the right labels. */
export interface ActiveVideo {
  id: string;
  at: number;
  sceneId: string;
  style: StyleId;
  seconds: number;
}

export const activeVideo = {
  get(): ActiveVideo | null {
    try {
      const v = JSON.parse(safeGet(ACTIVE_VIDEO) ?? "null") as ActiveVideo | null;
      if (v && v.sceneId && Date.now() - v.at < LIMITS.poll.timeoutMs) return v;
    } catch { /* ignore */ }
    return null;
  },
  set: (v: ActiveVideo) => safeSet(ACTIVE_VIDEO, JSON.stringify(v)),
  clear: () => safeSet(ACTIVE_VIDEO, null),
};

function headers(): HeadersInit {
  const h: Record<string, string> = { "content-type": "application/json", "x-booth-client": clientId() };
  const k = keyStore.get();
  if (k) h["x-gemini-key"] = k;
  return h;
}

export interface FreeInfo {
  on: boolean;
  limit: number;
  left: number;
  seconds: number;
  usedHere: boolean;
}

export interface ServerConfig {
  /** True while this device can still get a free film on the booth's key. */
  serverKey: boolean;
  free?: FreeInfo;
  /** "blob" on deployments with a Blob store, "local" otherwise. */
  storage?: "blob" | "local";
}

export async function fetchConfig(): Promise<ServerConfig> {
  try {
    const r = await fetch("/api/config", { cache: "no-store", headers: { "x-booth-client": clientId() } });
    if (!r.ok) return { serverKey: false };
    return (await r.json()) as ServerConfig;
  } catch {
    return { serverKey: false };
  }
}

export class GenError extends Error {
  constructor(public kind: string, message: string) {
    super(message);
  }
}

async function fail(r: Response): Promise<never> {
  let body: { error?: unknown; message?: unknown } = {};
  try { body = await r.json(); } catch { /* not json */ }
  // The Vercel Firewall's rate limit answers 429 in its own shape ({ error: { code, message } }).
  if (typeof body.error !== "string" && r.status === 429) {
    throw new GenError("quota", "Lots of films from here at once! Wait a few minutes and try again.");
  }
  const kind = typeof body.error === "string" ? body.error : "server";
  throw new GenError(kind, typeof body.message === "string" ? body.message : "Something went wrong.");
}

export interface GenRequest {
  face: string; // data URL (JPEG)
  sceneId: string;
  style: StyleId;
}

export async function generatePhoto(req: GenRequest): Promise<{ image: string; prompt: string }> {
  const r = await fetch("/api/image", { method: "POST", headers: headers(), body: JSON.stringify({ ...req, consent: true }) });
  if (!r.ok) return fail(r);
  return r.json();
}

export async function startVideo(req: GenRequest & { seconds: number }): Promise<{ id: string; resumed: boolean }> {
  const r = await fetch("/api/video", {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ ...req, consent: true, costConfirmed: true }),
  });
  if (r.status === 409) {
    throw new GenError("busy", "A video is already being made in this browser. Wait for it to finish, then try again.");
  }
  if (!r.ok) return fail(r);
  const b = (await r.json()) as { id: string };
  return { id: b.id, resumed: false };
}

/**
 * Download a file that the server may send in Range pieces (private Blob films are
 * served at most 4 MB per response). Works with plain 200 responses too.
 */
/**
 * One Range piece, retried up to 4 times: event Wi-Fi drops connections, and a
 * finished film should not be lost to one blip.
 */
async function fetchPiece(url: string, start: number): Promise<{ r: Response; piece: Blob }> {
  let last: unknown;
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt) await new Promise((res) => setTimeout(res, 800 * attempt));
    try {
      const r = await fetch(url, { cache: "no-store", headers: { range: `bytes=${start}-` } });
      if (r.status === 404) throw new GenError("lost", "That video is no longer available.");
      if (!r.ok) throw new Error(`status ${r.status}`);
      return { r, piece: await r.blob() };
    } catch (e) {
      if (e instanceof GenError) throw e;
      last = e;
    }
  }
  throw new GenError("download", `Your film is made, but it didn't download (${String((last as Error)?.message ?? last)}). Tap Roll it! again to pick it up.`);
}

export async function fetchInPieces(url: string): Promise<Blob> {
  const parts: Blob[] = [];
  let start = 0;
  let type = "video/mp4";
  for (let guard = 0; guard < 64; guard++) {
    const { r, piece } = await fetchPiece(url, start);
    type = r.headers.get("content-type") ?? type;
    parts.push(piece);
    const cr = r.headers.get("content-range"); // bytes a-b/total
    const m = cr ? /bytes (\d+)-(\d+)\/(\d+)/.exec(cr) : null;
    if (r.status !== 206 || !m) break;
    const end = Number(m[2]);
    const total = Number(m[3]);
    if (end + 1 >= total) break;
    start = end + 1;
  }
  return new Blob(parts, { type });
}

/**
 * Poll a video job with exponential backoff until it is done, then download it.
 * One pass, no automatic retries: a failure ends the wait.
 */
export async function waitForVideo(
  id: string,
  onProgress: (elapsedMs: number) => void,
  signal?: AbortSignal,
): Promise<Blob> {
  const { firstMs, factor, maxMs, timeoutMs } = LIMITS.poll;
  const t0 = Date.now();
  let wait: number = firstMs;
  const tick = setInterval(() => onProgress(Date.now() - t0), 250);
  try {
    for (;;) {
      await new Promise((res) => setTimeout(res, wait));
      if (signal?.aborted) throw new GenError("cancelled", "Cancelled.");
      if (Date.now() - t0 > timeoutMs) throw new GenError("timeout", "Gemini took too long. Here is your free pixel preview instead.");
      let s: { status: string; error?: string; message?: string };
      try {
        const r = await fetch(`/api/video/status?id=${encodeURIComponent(id)}`, { cache: "no-store" });
        if (r.status === 404) throw new GenError("lost", "That video job was lost (the server may have restarted).");
        if (!r.ok) throw new Error(`status ${r.status}`);
        s = (await r.json()) as typeof s;
      } catch (e) {
        if (e instanceof GenError) throw e;
        // A network blip or a bad gateway: the job is still running, so just try again later.
        wait = Math.min(maxMs, Math.round(wait * factor));
        continue;
      }
      if (s.status === "failed") throw new GenError(s.error ?? "server", s.message ?? "The video failed.");
      if (s.status === "done") {
        return await fetchInPieces(`/api/video/file?id=${encodeURIComponent(id)}`);
      }
      wait = Math.min(maxMs, Math.round(wait * factor));
    }
  } finally {
    clearInterval(tick);
  }
}
