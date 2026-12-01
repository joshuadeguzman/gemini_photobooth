import { createReadStream, promises as fs } from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { GALLERY_DIR, isSafeName } from "@/lib/server/gallery";
import { CHUNK, blobAccess, clampRange, serveBlob, usingBlob } from "@/lib/server/storage";
import { allow } from "@/lib/server/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/gallery/<file>.mp4 streams a gallery film. Supports Range requests,
 * which browsers need to seek and to start playing quickly.
 */
export async function GET(req: Request, { params }: { params: Promise<{ name: string }> }): Promise<Response> {
  if (!allow(req, "film", 240, 60_000)) return new Response("Too many requests", { status: 429 });
  const { name } = await params;
  if (!isSafeName(name)) return new Response("Not found", { status: 404 });
  const file = path.join(GALLERY_DIR, name);
  const st = await fs.stat(file).catch(() => null);
  if (!st?.isFile()) {
    // Not committed: a film added on the deployment, in Blob storage.
    if (usingBlob()) {
      const res = await serveBlob(`gallery/${name}`, req.headers.get("range"));
      if (blobAccess() === "public") res.headers.set("cache-control", "public, max-age=300");
      return res;
    }
    return new Response("Not found", { status: 404 });
  }

  const size = st.size;
  const base = { "content-type": "video/mp4", "accept-ranges": "bytes", "cache-control": "public, max-age=300" };
  const range = req.headers.get("range");
  if (!range && size <= CHUNK) {
    const body = Readable.toWeb(createReadStream(file)) as ReadableStream;
    return new Response(body, { headers: { ...base, "content-length": String(size) } });
  }
  // Pieces of at most CHUNK bytes keep every response under Vercel's 4.5 MB limit.
  const { start, end } = clampRange(range, size);
  if (start >= size || start > end) return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } });
  const body = Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream;
  return new Response(body, {
    status: 206,
    headers: { ...base, "content-length": String(end - start + 1), "content-range": `bytes ${start}-${end}/${size}` },
  });
}
