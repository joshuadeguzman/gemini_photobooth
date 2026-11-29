import { takeVideo } from "@/lib/server/videoJobs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/video/file?id=<job id> streams the finished MP4 once, then the server forgets it. */
export async function GET(req: Request): Promise<Response> {
  const id = new URL(req.url).searchParams.get("id") ?? "";
  const out = /^[0-9a-f-]{36}$/.test(id) ? takeVideo(id) : null;
  if (!out) return Response.json({ status: "missing" }, { status: 404 });
  const bytes = new Uint8Array(out.video);
  const stream = new ReadableStream<Uint8Array>({
    start(c) {
      const step = 256 * 1024;
      for (let i = 0; i < bytes.length; i += step) c.enqueue(bytes.subarray(i, i + step));
      c.close();
    },
  });
  return new Response(stream, {
    headers: {
      "content-type": out.mimeType,
      "content-length": String(bytes.length),
      "cache-control": "no-store",
      "content-disposition": `inline; filename="pixel-booth-${id.slice(0, 8)}.mp4"`,
    },
  });
}
