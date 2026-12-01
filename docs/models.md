# Gemini models used by Gemini Omni Photobooth

Checked on **2026-11-29** against the official docs. Model names change often, so check these pages again before you rely on them.
The values the app actually uses live in one file: [`src/config/models.ts`](../src/config/models.ts).

> The old `ai.google.dev/gemini-api/docs/*` links now redirect to `aistudio.google.com/docs/*`.

## Photo: Nano Banana

Sources: [image generation](https://aistudio.google.com/docs/image-generation), [pricing](https://aistudio.google.com/docs/pricing), [changelog](https://aistudio.google.com/docs/changelog)

| Model ID | Name | Status | Price per 1K image |
|---|---|---|---|
| **`gemini-nano-banana-2.1`** (we use this) | Nano Banana 2.1 | GA since Oct 6, 2026. The docs call it the "primary workhorse" | $0.0336 |
| `gemini-3.1-flash-lite-image` | Nano Banana 2 Lite | GA. Fastest. Weaker with reference images | $0.0336 |
| `gemini-3-pro-image` | Nano Banana Pro | GA | $0.134 |
| `gemini-2.5-flash-image` | Nano Banana (legacy) | Shuts down Mar 15, 2027 | $0.039 |

- **Why 2.1:** it costs the same as Lite and handles a reference photo of a person better.
- **Input:** up to 14 reference images. We send one, the cropped selfie.
- **Aspect ratio:** 3:4 is supported. We set it with `config.imageConfig.aspectRatio = "3:4"`.
- **Size:** `imageConfig.imageSize = "1K"`. The value needs an uppercase K.
- **Free tier:** none for image output. You need a key on a project with billing enabled.
- **Thinking:** Gemini 3 image models always think, and thinking tokens are billed.
- **API:** we use `ai.models.generateContent`. The new docs label it "legacy", but it is still documented and supported. The newer Interactions API also works for images.

## Video: Gemini Omni Flash (Veo 3.1 is shut down)

Sources: [Omni](https://aistudio.google.com/docs/omni.md), [Omni Flash model page](https://aistudio.google.com/docs/models/gemini-omni-flash.md), [Veo](https://aistudio.google.com/docs/veo.md), [pricing](https://aistudio.google.com/docs/pricing)

**Veo 3.1 is gone from the Gemini API.** `veo-3.1-generate-preview`, `veo-3.1-fast-generate-preview` and `veo-3.1-lite-generate-preview` were shut down on **October 22, 2026** (see veo.md). The Veo 3.0 and 2.0 models shut down on June 30, 2026. GA Veo models are now available only on Google's enterprise platform. So the app uses Omni.

| | `gemini-omni-1.2-flash` (we use this) |
|---|---|
| Status | Stable. `gemini-omni-1.1-flash` is routed to 1.2 from Dec 3, 2026 |
| Call | `ai.interactions.create(...)`. It is synchronous and returns the video inline as base64 |
| Duration | 3 to 15 s, whole seconds (`"4s"`). Default is 10 s. **We allow 4 to 8 s and default to 4 s** |
| Aspect ratio | 16:9 (the default) or **9:16**. We use 9:16 |
| Resolution | 360p, 720p (the default), 1080p (upscaled), 4k (upscaled). We use 720p |
| Audio | Native audio is always included |
| Reference images | Up to 6, at most 3 per character and 2 characters. Pass them as `{type:"image"}` items in `input` |
| Price | $12 per 1M output video tokens. 360p: 1,931 tokens/s ($0.023/s). **720p: 5,792 tokens/s ($0.070/s), which we use.** 1080p (upscaled): 8,688 tokens/s ($0.104/s). No free tier |
| Example | A 4 s clip at 720p costs about $0.28. An 8 s clip costs about $0.56 |

**API version matters.** Omni is served only on `v1beta`. Through the SDK's default version it answers `404 Model 'gemini-omni-1.2-flash' not found`. We verified this on 2026-11-29 by listing models with a real key. `API_VERSION` in `src/config/models.ts` sets it for every call.

How we call it (from omni.md):

```ts
const interaction = await ai.interactions.create({
  model: "gemini-omni-1.2-flash",
  input: [
    { type: "image", data: base64Jpeg, mime_type: "image/jpeg" },
    { type: "text", text: prompt },
  ],
  response_format: { type: "video", aspect_ratio: "9:16", resolution: "720p", duration: "4s" },
});
const mp4 = Buffer.from(interaction.output_video.data, "base64");
```

The docs do not list a background or long-running mode for Omni. The [background execution page](https://aistudio.google.com/docs/background-execution.md) lists other models. So our server runs each video as an in-memory job (`src/lib/videoJobs.ts`). The browser starts the job, polls its status with backoff, and then downloads the file from our server.

## People and safety

- Omni does not support images of certain recognizable people, such as public figures. Images that contain minors are not supported in the EEA, Switzerland or the UK.
- Omni has no `personGeneration` parameter. That parameter belonged to Veo, where image-to-video required `allow_adult`.
- With `generateContent`, a blocked prompt comes back as `promptFeedback.blockReason`. A blocked output comes back as `candidate.finishReason = "SAFETY"`, or as a response with no image part.
- The Omni docs only say "Prompts that violate usage policies are blocked". They do not document the response fields. We treat a missing `output_video`, a `failed` status or an API error as a block, and we show the free preview instead.
- Every generated image and video carries a **SynthID** watermark.

## Not verified

- The full lists of `finishReason` and `blockReason` values.
- Omni latency, how long Google keeps outputs, and Omni's rules in the Middle East and North Africa.
- Whether `delivery: "uri"` (for outputs over 4 MB) works the way the summary pages describe.
- The prices. The pricing page contained hidden text aimed at AI tools, which we ignored. Check the numbers on the page yourself before you budget a large event.
