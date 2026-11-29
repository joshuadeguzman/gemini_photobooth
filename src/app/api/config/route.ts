import { IMAGE_MODEL, VIDEO_MODEL } from "@/config/models";
import { serverKeyConfigured } from "@/lib/server/gemini";

export const dynamic = "force-dynamic";

/** GET /api/config -> whether the server has its own key, plus the public model info. Never returns a key. */
export async function GET(): Promise<Response> {
  return Response.json(
    {
      serverKey: serverKeyConfigured(),
      image: { id: IMAGE_MODEL.id, label: IMAGE_MODEL.label, usdPerImage: IMAGE_MODEL.usdPerImage },
      video: { id: VIDEO_MODEL.id, label: VIDEO_MODEL.label, usdPerSecond: VIDEO_MODEL.usdPerSecond, durations: VIDEO_MODEL.durations },
    },
    { headers: { "cache-control": "no-store" } },
  );
}
