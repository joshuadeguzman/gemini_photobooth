import { IMAGE_MODEL, VIDEO_MODEL } from "@/config/models";
import { CLIENT_HEADER } from "@/lib/server/gemini";
import { freeStatus } from "@/lib/server/freeFilms";
import { usingBlob } from "@/lib/server/storage";

export const dynamic = "force-dynamic";

/** GET /api/config -> free-film status for this device, storage mode, public model info. Never returns a key. */
export async function GET(req: Request): Promise<Response> {
  const clientId = req.headers.get(CLIENT_HEADER);
  const free = await freeStatus(clientId && /^[a-zA-Z0-9-]{8,64}$/.test(clientId) ? clientId : null);
  return Response.json(
    {
      /** True while this device can still get a free film on the booth's key. */
      serverKey: free.on && free.left > 0 && !free.usedHere,
      free,
      /** "blob" on deployments with a Blob store, "local" otherwise. */
      storage: usingBlob() ? "blob" : "local",
      image: { id: IMAGE_MODEL.id, label: IMAGE_MODEL.label, usdPerImage: IMAGE_MODEL.usdPerImage },
      video: { id: VIDEO_MODEL.id, label: VIDEO_MODEL.label, usdPerSecond: VIDEO_MODEL.usdPerSecond, durations: VIDEO_MODEL.durations },
    },
    { headers: { "cache-control": "no-store" } },
  );
}
