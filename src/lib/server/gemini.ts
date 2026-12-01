import "server-only";
import { GoogleGenAI } from "@google/genai";
import { API_VERSION } from "@/config/models";

/**
 * Key rules:
 *  - The guest's own key, sent from the browser in the `x-gemini-key` header,
 *    always comes first. It is used for that one call only: never logged,
 *    stored or returned.
 *  - The booth's GEMINI_API_KEY is only spent on capped free films, and only
 *    when FREE_VIDEO_LIMIT is set (see freeFilms.ts).
 */
export const KEY_HEADER = "x-gemini-key";
/** Random id kept in each browser so the server can allow one video at a time per browser. */
export const CLIENT_HEADER = "x-booth-client";

/** The key the visitor pasted in their browser, if it looks like a key. */
export function userKey(req: Request): string | null {
  const k = req.headers.get(KEY_HEADER)?.trim();
  // Plausible key characters only (Google keys today look like AIza + 35 chars).
  // Junk strings are rejected before they can start a job.
  if (!k || !/^[A-Za-z0-9._-]{30,200}$/.test(k)) return null;
  return k;
}

/**
 * The booth's own key. Only spent on free films (see freeFilms.ts), never on anything else.
 * BOOTH_GEMINI_API_KEY wins over GEMINI_API_KEY, so a key can be swapped by adding a new variable.
 */
export function boothKey(): string | null {
  return process.env.BOOTH_GEMINI_API_KEY?.trim() || process.env.GEMINI_API_KEY?.trim() || null;
}

/** For photos: only the visitor's own key. The booth key is reserved for the capped free films. */
export function resolveKey(req: Request): string | null {
  return userKey(req);
}

export function client(key: string): GoogleGenAI {
  return new GoogleGenAI({ apiKey: key, apiVersion: API_VERSION });
}

export type ErrorKind = "nokey" | "badkey" | "billing" | "quota" | "blocked" | "bad_request" | "model" | "timeout" | "server" | "free_gone" | "free_used";

export const FRIENDLY: Record<ErrorKind, string> = {
  nokey: "Add a Gemini API key in Settings to make the real thing. Until then, here is your free pixel preview.",
  badkey: "That Gemini key was not accepted. Check it in Settings.",
  billing: "Image and video generation need a Gemini key on a project with billing turned on.",
  quota: "Gemini is busy or this key hit its limit. Try again in a minute.",
  blocked: "Gemini would not make this one. It can refuse some photos, for example of well-known people or children. Here is your free pixel preview instead.",
  bad_request: "Gemini did not accept that request. Here is your free pixel preview instead.",
  model: "That Gemini model is not available for this key. Check src/config/models.ts. Here is your free pixel preview instead.",
  timeout: "Gemini took too long. Here is your free pixel preview instead.",
  free_gone: "The free films are all gone! Add your own Gemini key to keep going. Here is your free pixel preview instead.",
  free_used: "You already made your free film on this device. Add your own Gemini key for more. Here is your free pixel preview instead.",
  server: "Something went wrong on our side. Here is your free pixel preview instead.",
};

export const STATUS: Record<ErrorKind, number> = {
  nokey: 401, badkey: 401, billing: 402, quota: 429, blocked: 422, bad_request: 400, model: 502, timeout: 504, server: 502, free_gone: 429, free_used: 429,
};

/** Map any SDK or HTTP error to one of our kinds. Never echoes the raw message (it could contain request data). */
export function classifyError(e: unknown): ErrorKind {
  const err = e as { status?: number; message?: string; name?: string } | null;
  const status = typeof err?.status === "number" ? err.status : 0;
  const msg = String(err?.message ?? "").toLowerCase();
  if (err?.name === "AbortError" || msg.includes("timed out") || msg.includes("timeout")) return "timeout";
  if (msg.includes("api key not valid") || msg.includes("api_key_invalid") || status === 401) return "badkey";
  if (msg.includes("billing") || msg.includes("free tier") || msg.includes("limit: 0")) return "billing";
  if (status === 429 || msg.includes("resource_exhausted") || msg.includes("quota")) return "quota";
  if (msg.includes("safety") || msg.includes("blocked") || msg.includes("prohibited") || msg.includes("policy")) return "blocked";
  if (status === 403 || msg.includes("permission")) return "billing";
  if (status === 400) return "bad_request";
  if (status === 404 || msg.includes("not found")) return "model";
  return "server";
}

/**
 * Log a failed Gemini call for debugging, without the key: we log only the error
 * name, HTTP status and a short message with any copy of the key scrubbed out.
 */
export function logGeminiError(where: string, e: unknown, key: string, kind: ErrorKind): void {
  const err = e as { name?: string; status?: number; message?: string } | null;
  let msg = String(err?.message ?? e ?? "").slice(0, 400);
  if (key) msg = msg.split(key).join("[key]");
  msg = msg.replace(/AIza[0-9A-Za-z_-]{20,}/g, "[key]");
  console.warn(`[gemini] ${where} failed -> ${kind} (${err?.name ?? "Error"}${err?.status ? " " + err.status : ""}): ${msg}`);
}

export function errorResponse(kind: ErrorKind): Response {
  return Response.json({ error: kind, message: FRIENDLY[kind] }, { status: STATUS[kind], headers: { "cache-control": "no-store" } });
}

/** Parse `data:image/jpeg;base64,...` and check its size. */
export function parseImageDataUrl(s: unknown, maxBytes: number): { mimeType: string; data: string } | null {
  if (typeof s !== "string") return null;
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(s);
  if (!m) return null;
  const data = m[2]!;
  if ((data.length * 3) / 4 > maxBytes) return null;
  return { mimeType: m[1]!, data };
}
