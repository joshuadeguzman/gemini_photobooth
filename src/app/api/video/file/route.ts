import { takeMemoryVideo } from "@/lib/server/storage";
import { getJob } from "@/lib/server/videoJobs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/video/file?id=<job id>
 * Blob mode: redirects to the video on the Blob CDN (no size limit, no function bandwidth).
 * Memory mode: streams the MP4 once, then the server forgets it.
 */
export async function GET(req: Request): Promise<Response> {
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!/^[0-9a-f-]{36}$/.test(id)) return Response.json({ status: "missing" }, { status: 404 });
  const job = await getJob(id);
  if (!job || job.status !== "done") return Response.json({ status: "missing" }, { status: 404 });
  if (job.videoUrl) return Response.redirect(job.videoUrl, 302);

  const video = takeMemoryVideo(id);
  if (!video) return Response.json({ status: "missing" }, { status: 404 });
  const bytes = new Uint8Array(video);
  return new Response(bytes, {
    headers: {
      "content-type": job.mimeType ?? "video/mp4",
      "content-length": String(bytes.length),
      "cache-control": "no-store",
      "content-disposition": `inline; filename="pixel-booth-${id.slice(0, 8)}.mp4"`,
    },
  });
}
