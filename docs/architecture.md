# Architecture

```
src/
  app/
    page.tsx, layout.tsx, globals.css   page shell, fonts, the arcade look
    api/config/route.ts                 GET  does the server have its own key? (never returns it)
    api/image/route.ts                  POST face + scene + style -> Nano Banana photo
    api/video/route.ts                  POST start an Omni video job -> { id }
    api/video/status/route.ts           GET  job status (running / done / failed)
    api/video/file/route.ts             GET  stream the finished MP4 once
  components/
    PhotoBooth.tsx    the whole flow and the booth screen drawing
    Booth3D.tsx       three.js booth, 90x120 screen texture, drag to turn
    SettingsSheet.tsx paste or remove your Gemini key
    Webcam.tsx        getUserMedia selfie with upload fallback
  config/
    models.ts         model IDs, lengths, prices, limits   <- edit me
    prompts.ts        shared prompt text and styles         <- edit me
  lib/
    prompt.ts         buildPrompt(): one pure function, used by UI and server
    faceCrop.ts       square face crop (FaceDetector if available, else a guess), pixel face
    render25d.ts      free 2.5D preview: layers, parallax, follow camera
    pixel.ts, hero.ts pixel drawing helpers and the hero sprite
    client/api.ts     key storage, fetch wrappers, video polling with backoff
    client/exporter.ts PNG / WebM export, downloads
    server/gemini.ts  key resolution, error mapping, input checks
    server/videoJobs.ts in-memory video jobs
  scenes/
    types.ts          the SceneDef contract
    <id>.ts           one file per place
    index.ts          the registry
```

## Photo request

1. The browser crops a 768x768 head-and-shoulders JPEG from the selfie.
2. `POST /api/image` sends `{ face, sceneId, style, consent: true }`, plus the `x-gemini-key` header when the browser has a key.
3. The server rebuilds the prompt itself with `buildPrompt()`. It never trusts prompt text from the client.
4. The server calls `ai.models.generateContent` with `imageConfig: { aspectRatio: "3:4", imageSize: "1K" }`.
5. Possible outcomes:
   - An image comes back. It is returned as a data URL.
   - A `promptFeedback.blockReason` comes back, or there is no image part. The server returns `422 blocked` and the UI shows the free preview with a friendly note.

## Video request

Omni (`ai.interactions.create`) is a single synchronous call that can take minutes, and it has no documented background mode. So:

1. **Start.** `POST /api/video` checks the input, the consent flag and `costConfirmed`. It also checks that this browser (`x-booth-client` id) has no other job running. Then it starts the Omni call without awaiting it and returns `202 { id }`.
   - The API key is held only inside that running call. It is never stored on the job.
2. **Poll.** The browser polls `GET /api/video/status?id=` with exponential backoff (3 s, ×1.5, up to 15 s; give up after 8 min). While it waits, the booth screen shows a progress bar estimated from elapsed time.
3. **Download.** When the job is `done`, the browser fetches `GET /api/video/file?id=`. The server streams the MP4 and deletes it from memory.
4. **Fail.** On `failed`, the UI shows the friendly message and the free preview. It never retries automatically.

`localStorage["pbc.activeVideo"]` remembers the job, so a reload resumes the same job instead of paying for a second video.

Jobs live in server memory. A restart forgets them, which is fine for a local booth. To deploy this on serverless, move jobs to a queue or a KV store.

## Free 2.5D preview

`composeScene()` draws each layer crisp on its own 90x120 canvas, then places it on the target with:

- **A follow camera.** It is a moving average of `heroAt(t)` over the last 0.5 s. It depends only on `t`, so stills and recordings are repeatable.
- **An ease-in zoom.** It goes from 1.10 to 1.26 over 2 s.
- **Parallax.** Each layer's zoom and pan scale with its `depth`. Offsets are clamped so a full-width layer never shows its edge.

The same function draws the booth screen (90x120), the scene cards (180x240), the print (360x480), the PNG export (720x960) and the WebM/MP4 recording (540x720).
