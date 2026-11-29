import { createReadStream, promises as fs } from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { GALLERY_DIR, isSafeName } from "@/lib/server/gallery";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/gallery/<file>.mp4 streams a gallery film. Supports Range requests,
 * which browsers need to seek and to start playing quickly.
 */
export async function GET(req: Request, { params }: { params: Promise<{ name: string }> }): Promise<Response> {
  const { name } = await params;
  if (!isSafeName(name)) return new Response("Not found", { status: 404 });
  const file = path.join(GALLERY_DIR, name);
  const st = await fs.stat(file).catch(() => null);
  if (!st?.isFile()) return new Response("Not found", { status: 404 });

  const size = st.size;
  const base = { "content-type": "video/mp4", "accept-ranges": "bytes", "cache-control": "public, max-age=300" };
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
  if (m) {
    let start = m[1] ? Number(m[1]) : size - Number(m[2] || 0);
    let end = m[1] && m[2] ? Number(m[2]) : size - 1;
    start = Math.max(0, start);
    end = Math.min(size - 1, end);
    if (start > end) return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } });
    const body = Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream;
    return new Response(body, {
      status: 206,
      headers: { ...base, "content-length": String(end - start + 1), "content-range": `bytes ${start}-${end}/${size}` },
    });
  }
  const body = Readable.toWeb(createReadStream(file)) as ReadableStream;
  return new Response(body, { headers: { ...base, "content-length": String(size) } });
}
