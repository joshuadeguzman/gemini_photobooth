import "server-only";
import { createHash } from "node:crypto";
import { API_VERSION, VIDEO_MODEL } from "@/config/models";

/**
 * Cheap check that a guest's key is real before any job or storage write.
 * Looks up the video model's metadata (free, no generation). A key Google
 * rejects stops here, so fake keys can't make the booth write Blob files.
 * Google hiccups (timeouts, 5xx) count as "maybe": the real call decides.
 * Results are remembered for 30 minutes per instance, by a hash of the key.
 */
const seen = new Map<string, { ok: boolean; at: number }>();
const TTL_MS = 30 * 60 * 1000;

export async function keyWorks(key: string): Promise<boolean> {
  const id = createHash("sha256").update(key).digest("hex");
  const hit = seen.get(id);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.ok;
  let ok = true;
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/${API_VERSION}/models/${VIDEO_MODEL.id}`, {
      headers: { "x-goog-api-key": key },
      redirect: "error",
      signal: AbortSignal.timeout(5000),
    });
    if (r.status === 400 || r.status === 401 || r.status === 403) ok = false;
  } catch {
    ok = true; // network trouble: don't block a real guest
  }
  seen.set(id, { ok, at: Date.now() });
  if (seen.size > 2000) for (const [k, v] of seen) if (Date.now() - v.at > TTL_MS) seen.delete(k);
  return ok;
}
