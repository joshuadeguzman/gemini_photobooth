import { IMAGE_MODEL, LIMITS } from "@/config/models";
import { STYLES, type StyleId } from "@/config/prompts";
import { buildPrompt } from "@/lib/prompt";
import { classifyError, client, errorResponse, logGeminiError, parseImageDataUrl, resolveKey } from "@/lib/server/gemini";
import { sceneById } from "@/scenes";
import { isOpenEvent } from "@/config/events";
import { allow } from "@/lib/server/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/image
 * body: { face: "data:image/jpeg;base64,...", sceneId, style, consent: true }
 * 200:  { image: "data:image/png;base64,...", prompt }
 * 4xx/5xx: { error: ErrorKind, message }
 */
export async function POST(req: Request): Promise<Response> {
  const key = resolveKey(req);
  if (!key) return errorResponse("nokey");
  if (!allow(req, "image", 10, 10 * 60 * 1000)) return errorResponse("quota");

  let body: { face?: unknown; sceneId?: unknown; style?: unknown; consent?: unknown };
  try {
    body = await req.json();
  } catch {
    return errorResponse("bad_request");
  }
  const scene = typeof body.sceneId === "string" ? sceneById(body.sceneId) : undefined;
  const style = typeof body.style === "string" && body.style in STYLES ? (body.style as StyleId) : null;
  const face = parseImageDataUrl(body.face, LIMITS.maxUploadBytes);
  if (!scene || !isOpenEvent(scene.event) || !style || !face || body.consent !== true) return errorResponse("bad_request");

  const prompt = buildPrompt({ scene, style, out: "photo" }).text;

  try {
    const res = await client(key).models.generateContent({
      model: IMAGE_MODEL.id,
      contents: [{ role: "user", parts: [{ text: prompt }, { inlineData: { mimeType: face.mimeType, data: face.data } }] }],
      config: {
        responseModalities: ["TEXT", "IMAGE"],
        imageConfig: { aspectRatio: IMAGE_MODEL.aspectRatio, imageSize: IMAGE_MODEL.imageSize },
      },
    });

    if (res.promptFeedback?.blockReason) {
      console.warn(`[gemini] image blocked: ${res.promptFeedback.blockReason}`);
      return errorResponse("blocked");
    }
    const cand = res.candidates?.[0];
    const part = cand?.content?.parts?.find((p) => p.inlineData?.data);
    if (!part?.inlineData?.data) {
      // No image: a safety stop, or the model answered in text only. Either way, a refusal.
      console.warn(`[gemini] image: no image returned (finishReason ${cand?.finishReason ?? "none"})`);
      return errorResponse("blocked");
    }
    const mime = part.inlineData.mimeType ?? "image/png";
    return Response.json(
      { image: `data:${mime};base64,${part.inlineData.data}`, prompt },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (e) {
    const kind = classifyError(e);
    logGeminiError("image", e, key, kind);
    return errorResponse(kind);
  }
}
