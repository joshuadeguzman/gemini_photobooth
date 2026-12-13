import { FREE_FILMS, LIMITS, VIDEO_MODEL, isVideoSeconds } from "@/config/models";
import { STYLES, type StyleId } from "@/config/prompts";
import { buildPrompt } from "@/lib/prompt";
import { CLIENT_HEADER, boothKey, errorResponse, parseImageDataUrl, userKey } from "@/lib/server/gemini";
import { claimFreeFilm, freeFilmsOn, releaseFreeFilm } from "@/lib/server/freeFilms";
import { allow } from "@/lib/server/rateLimit";
import { keyWorks } from "@/lib/server/keyCheck";

/**
 * Failures where Gemini produced nothing, so nothing was billed: only these give a
 * free-film slot back. A timeout or a failure after the video came back keeps the
 * slot, so the booth can never pay for more films than FREE_VIDEO_LIMIT.
 */
const NOTHING_BILLED = new Set(["nokey", "badkey", "billing", "quota", "bad_request", "model", "blocked", "server_start"]);
import { runningJobFor, startVideoJob } from "@/lib/server/videoJobs";
import { sceneById } from "@/scenes";
import { isOpenEvent } from "@/config/events";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** The Omni call keeps this function alive via waitUntil, up to this many seconds. */
export const maxDuration = 300;

/**
 * POST /api/video  (start a video job)
 * headers: x-booth-client: <random id kept in this browser>, x-gemini-key (optional)
 * body: { face, sceneId, style, seconds, consent: true, costConfirmed: true }
 * 202: { id, prompt }
 * 409: { error: "busy", id } when this browser already has a video running
 */
export async function POST(req: Request): Promise<Response> {
  // The visitor's own key always wins. Without one, the booth key pays for a
  // capped free film (see freeFilms.ts). Without either, there is nothing to spend.
  // At most 6 video starts per address per 10 minutes (per instance).
  if (!allow(req, "video", 6, 10 * 60 * 1000)) {
    return Response.json({ error: "quota", message: "Lots of films from here at once! Wait a few minutes and try again." }, { status: 429 });
  }
  const own = userKey(req);
  if (!own && !freeFilmsOn()) return errorResponse("nokey");

  const clientId = req.headers.get(CLIENT_HEADER) ?? "";
  if (!/^[a-zA-Z0-9-]{8,64}$/.test(clientId)) return errorResponse("bad_request");

  const busy = await runningJobFor(clientId);
  if (busy) return Response.json({ error: "busy", message: "A video is already being made in this browser." }, { status: 409 });

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return errorResponse("bad_request");
  }
  const scene = typeof body.sceneId === "string" ? sceneById(body.sceneId) : undefined;
  const style = typeof body.style === "string" && body.style in STYLES ? (body.style as StyleId) : null;
  const face = parseImageDataUrl(body.face, LIMITS.maxUploadBytes);
  const seconds = body.seconds ?? VIDEO_MODEL.defaultSeconds;
  if (!scene || !isOpenEvent(scene.event) || !style || !face || !isVideoSeconds(seconds) || body.consent !== true || body.costConfirmed !== true) {
    return errorResponse("bad_request");
  }

  // A guest key Google rejects stops here, before any job or storage write.
  if (own && !(await keyWorks(own))) return errorResponse("badkey");

  let key = own;
  let length: number = seconds;
  let onFail: ((kind: string) => Promise<void>) | undefined;
  let free = false;
  if (!key) {
    const claim = await claimFreeFilm(clientId);
    if (!claim.ok) return errorResponse(claim.reason);
    key = boothKey()!;
    length = FREE_FILMS.seconds; // free films are always the short, cheap length
    onFail = async (kind) => {
      if (NOTHING_BILLED.has(kind)) await releaseFreeFilm(clientId, claim.slot);
    };
    free = true;
  }

  const prompt = buildPrompt({ scene, style, out: "video", seconds: length }).text;
  let job;
  try {
    job = await startVideoJob({ key, clientId, prompt, face, seconds: length, sceneId: scene.id, style, onFail });
  } catch {
    await onFail?.("server_start").catch(() => undefined);
    return errorResponse("server");
  }
  return Response.json({ id: job.id, prompt, free, seconds: length }, { status: 202, headers: { "cache-control": "no-store" } });
}
