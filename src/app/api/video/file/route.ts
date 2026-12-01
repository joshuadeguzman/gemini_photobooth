import { blobAccess, serveBlob, takeMemoryVideo } from "@/lib/server/storage";
import { getJob } from "@/lib/server/videoJobs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/video/file?id=<job id>
 * Blob, private store: served in Range pieces of at most 4 MB, behind the passcode gate.
 * Blob, public store: redirects to the Blob CDN.
 * Memory mode: streams the MP4 once, then the server forgets it.
 */
export async function GET(req: Request): Promise<Response> {
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!/^[0-9a-f-]{36}$/.test(id)) return Response.json({ status: "missing" }, { status: 404 });
  const job = await getJob(id);
  if (!job || job.status !== "done") return Response.json({ status: "missing" }, { status: 404 });
  if (job.videoPath) {
    if (blobAccess() === "public" && job.videoUrl) return Response.redirect(job.videoUrl, 302);
    return serveBlob(job.videoPath, req.headers.get("range"));
  }

  const video = takeMemoryVideo(id);
  if (!video) return Response.json({ status: "missing" }, { status: 404 });
  const bytes = new Uint8Array(video);
  return new Response(bytes, {
    headers: {
      "content-type": job.mimeType ?? "video/mp4",
      "content-length": String(bytes.length),
      "cache-control": "no-store",
      "content-disposition": `inline; filename="gemini-photobooth-${id.slice(0, 8)}.mp4"`,
    },
  });
}
