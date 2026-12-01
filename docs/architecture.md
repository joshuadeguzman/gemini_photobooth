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
    api/gallery/route.ts                GET  list films / POST add a film (opt-in)
    api/gallery/[name]/route.ts         GET  stream a film, with Range support for seeking
    gallery/page.tsx                    the films gallery (reads the gallery folder per visit)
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
    render3d.ts       free 3D preview: layer cards in a three.js diorama, tilted floor, orbit camera
    render25d.ts      composeScene() entry point, plus the flat 2D fallback without WebGL
    pixel.ts, hero.ts pixel drawing helpers and the hero sprite
    client/api.ts     key storage, fetch wrappers, video polling with backoff
    client/exporter.ts PNG / WebM export, downloads
    server/gemini.ts  key resolution, error mapping, input checks
    server/videoJobs.ts video jobs: start, status, result (waitUntil keeps the Omni call alive)
    server/storage.ts  job + gallery storage: memory/disk locally, Vercel Blob when a store is connected
                       (private by default: films served through our routes in 4 MB Range pieces)
    server/gallery.ts  gallery folder: list, file-name rules, new names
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

`localStorage["gpb.activeVideo"]` remembers the job, with the place, style and length it was asked for. After a reload, pressing Roll it again resumes that job, with its own labels, instead of paying for a second video. The browser forgets it only when the job has really ended: network blips while polling are retried with backoff.

Jobs are stored by `src/lib/server/storage.ts`:

- **Locally** they live in memory, which is fine for one booth laptop.
- **On Vercel** (a connected Blob store: `BLOB_STORE_ID` with keyless OIDC, or `BLOB_READ_WRITE_TOKEN`), they live in Vercel Blob:
  - Job status is `jobs/<uuid>.json` and the video is `jobs/<uuid>-<random>.mp4`. Both expire after a day.
  - The per-browser lock is `clients/<id>.json`.
  - Any instance can answer a status check.
  - **Private store (default):** `/api/video/file` and `/api/gallery/<file>` serve films in Range pieces of at most 4 MB (`CHUNK`), under Vercel's 4.5 MB response limit. Video players ask for ranges on their own, and the booth's downloader (`fetchInPieces`) joins the pieces.
  - **Public store:** the file route redirects to the Blob CDN.
- **The Omni call** survives the start response through `waitUntil`, up to `maxDuration = 300` s. Omni gets 220 s of that; compression and the BlurHash preview are skipped when less than a minute is left, so the job always finishes inside the limit.

## Free 3D preview

`composeScene()` calls `renderDiorama()` in `render3d.ts`, which builds the scene in three.js:

- **Layer cards.** Each layer is drawn crisp on its own 90x120 canvas and becomes a textured card at its own distance. At the resting camera, every card lines up with the flat picture.
- **Floor.** The ground layer below `floorRow` tilts back like a real floor, so it recedes in perspective.
- **Wide backdrops.** Sky, far and ground cards repeat sideways (mirrored), so the orbit never shows an edge.
- **Hero.** The hero is a 4x-resolution billboard that always faces the camera and draws over the floor.
- **Camera.** It follows the hero, pushes in over 2 seconds and orbits about ±15 degrees. That gives real parallax.
- **Resolution.** One shared WebGL renderer draws every target at full resolution.

If WebGL is missing, it falls back to the flat version. That version places each layer on the target with:

- **A follow camera.** It is a moving average of `heroAt(t)` over the last 0.5 s. It depends only on `t`, so stills and recordings are repeatable.
- **An ease-in zoom.** It goes from 1.10 to 1.26 over 2 s.
- **Parallax.** Each layer's zoom and pan scale with its `depth`. Offsets are clamped so a full-width layer never shows its edge.

In both versions, the same function draws the booth screen (90x120), the scene cards (180x240), the print (360x480), the PNG export (720x960) and the WebM/MP4 recording (540x720).

## The booth show

The stage has three layouts, set by `data-layout` on `.stage`:

| Layout | When | What you see |
|---|---|---|
| `start` | Start screen | The booth is centred. |
| `side` | Face, place, style, result | The booth slides to the left (40%) and the step panel glides in on the right. On phones they stack. |
| `show` | After "Snap it!" until the print is out | The booth grows to 80% of the screen height in the middle. |

The show plays in this order:

1. **Countdown.** The screen shows 3, 2, 1 and the marquee bulbs race.
2. **Flash.**
3. **Developing or filming.**
   - Point lights inside the booth flicker, and the curtain and body glow (emissive).
   - The screen shows a progress bar, with status lines under the booth.
   - In free mode this lasts about 2.6 s. In Gemini mode it lasts as long as the real call.
4. **Printing.** A 3D strip with the result slides out of the slot. It is clipped so the part still inside the booth stays hidden.
5. **Result.** The booth slides back to the left and the print card lands beside it.

The parent drives the booth through a mutable `BoothShow` ref (`fast`, `glow`, `zoom`, `print`, `paper`), so the render loop never re-subscribes. Timings are in `SHOW` in `PhotoBooth.tsx`. The place cards show a plain silhouette hero. Your face appears only in the result.
