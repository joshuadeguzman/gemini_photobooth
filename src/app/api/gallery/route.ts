import { promises as fs } from "node:fs";
import path from "node:path";
import { STYLES, type StyleId } from "@/config/prompts";
import { GALLERY_DIR, GALLERY_MAX_BYTES, listGallery, newFileName } from "@/lib/server/gallery";
import { sceneById } from "@/scenes";
import { copyJobToGallery, saveJob, usingBlob } from "@/lib/server/storage";
import { getJob } from "@/lib/server/videoJobs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/gallery -> { items } newest first. */
export async function GET(): Promise<Response> {
  return Response.json({ items: await listGallery() }, { headers: { "cache-control": "no-store" } });
}

/**
 * POST /api/gallery  (opt-in "Add to gallery")
 * headers: x-scene, x-style, x-gallery-consent: yes
 * Blob mode (deployments): JSON body { jobId }. The finished job video is copied
 *   inside Blob storage, so nothing big passes through this function.
 * Disk mode (local booth): body is the MP4 bytes (content-type video/mp4).
 */
export async function POST(req: Request): Promise<Response> {
  const sceneB = sceneById(req.headers.get("x-scene") ?? "");
  const styleB = req.headers.get("x-style") ?? "";
  if (usingBlob()) {
    if (!sceneB || !(styleB in STYLES) || req.headers.get("x-gallery-consent") !== "yes") return Response.json({ error: "bad_request" }, { status: 400 });
    const body = (await req.json().catch(() => ({}))) as { jobId?: unknown };
    const job = typeof body.jobId === "string" && /^[0-9a-f-]{36}$/.test(body.jobId) ? await getJob(body.jobId) : null;
    const source = job?.videoPath ?? job?.videoUrl;
    if (!job || !source) return Response.json({ error: "missing" }, { status: 404 });
    if (job.galleryFile) return Response.json({ file: job.galleryFile }, { status: 200 }); // already added
    const file = newFileName(sceneB.id, styleB as StyleId, new Date(), job.blurhash);
    await copyJobToGallery(source, file);
    await saveJob({ ...job, galleryFile: file });
    return Response.json({ file }, { status: 201 });
  }
  if (process.env.VERCEL) {
    return Response.json({ error: "read_only", message: "Add a Vercel Blob store to save films on this deployment." }, { status: 501 });
  }
  const scene = sceneById(req.headers.get("x-scene") ?? "");
  const style = req.headers.get("x-style") ?? "";
  if (!scene || !(style in STYLES) || req.headers.get("x-gallery-consent") !== "yes") {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }
  if (!(req.headers.get("content-type") ?? "").startsWith("video/mp4")) {
    return Response.json({ error: "bad_request" }, { status: 415 });
  }
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > GALLERY_MAX_BYTES) return Response.json({ error: "too_big" }, { status: 413 });

  const buf = Buffer.from(await req.arrayBuffer());
  // An MP4 has an "ftyp" box near the start. Reject anything else.
  if (buf.length < 12 || buf.length > GALLERY_MAX_BYTES || buf.subarray(4, 8).toString("latin1") !== "ftyp") {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }
  await fs.mkdir(GALLERY_DIR, { recursive: true });
  const file = newFileName(scene.id, style as StyleId);
  await fs.writeFile(path.join(GALLERY_DIR, file), buf, { flag: "wx" });
  return Response.json({ file }, { status: 201 });
}
