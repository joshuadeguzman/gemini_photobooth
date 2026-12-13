<div align="center">

# Gemini Omni Photobooth

**Step into a pixel-art photo booth, pick a place, and Gemini Omni makes you the star of a short film there.**

Built with Next.js, three.js and the Gemini API. Bring your own Gemini API key.

<img src="docs/screenshots/booth-show.gif" alt="The booth grows to the middle of the screen, counts down 3-2-1, flashes, develops with flickering lights, and prints a film card that reads Made with Gemini Omni." width="720">

</div>

## What it does

1. **Your face.** Upload a selfie or take one with the webcam. It is cropped to your face and shown on the booth's screen.
2. **Pick an event, then a place.** It comes with two events, each with six animated places themed on its festivities:
   - **DevFest Zamboanga:** Regatta de Zamboanga, Hermosa Festival, Fort Pilar, Great Santa Cruz Island, Paseo del Mar and Pasonanca Park.
   - **DevFest Cebu:** IT Park, Moalboal, Lapu-Lapu Shrine, Sinulog, Temple of Leah and Kawasan Falls.

   Each place has its own move, and you can add your own events and places (see [Add a scene](#add-a-scene)).
3. **Your film.** Pick a length (4, 6 or 8 s) and a style (Pixel, Real or Comic).
4. **The show.** The booth steps forward, counts down, flashes and develops with flickering lights and chiptune sounds. Then it prints your film on a card that reads **"Made with Gemini Omni."**, or your event's own line (see [Make it yours](#make-it-yours)).

On a big screen, the start screen shows a **"SCAN ME!" pixel QR code**, so people in line can open the booth on their own phones. It points to the site's own address. Set `NEXT_PUBLIC_SHARE_URL` to point it somewhere else, for example your deployment while the booth runs on a laptop.

With your own Gemini key, **Gemini Omni** (`gemini-omni-1.2-flash`) makes a real 9:16 video with sound from your face and a hand-written prompt for each place. Without a key, you still get a free **3D pixel preview**: the place as a small three.js diorama, with a floor that recedes into the distance and a camera that follows you, pushes in and orbits.

| Pick your face | Pick a place |
|---|---|
| <img src="docs/screenshots/2-face.png" alt="The booth slides left and the upload panel glides in, with a pixel face on the booth screen." width="420"> | <img src="docs/screenshots/3-places.png" alt="An event toggle, DevFest Zamboanga or DevFest Cebu, over six animated place cards next to the booth." width="420"> |
| **Developing** | **Printing** |
| <img src="docs/screenshots/6-developing.png" alt="The booth fills the screen, lights flicker inside and the curtain glows while it develops." width="420"> | <img src="docs/screenshots/7-printing.png" alt="A photo strip slides out of the booth's slot." width="420"> |

<p align="center"><img src="docs/screenshots/8-result.png" alt="The result: a tilted film card headed Made with Gemini Omni, with Save, Try another place and New face." width="720"></p>

### The film gallery

Every film can go up on **`/gallery`**: a wall of film cards that play silently while they're on screen. Tap a film to open it with sound, with a **↓ Download** button to save the MP4.

<p align="center"><img src="docs/screenshots/9-gallery.jpg" alt="The films gallery: a big serif headline over a grid of vertical film cards." width="720"></p>

| Watch with sound | On your phone |
|---|---|
| <img src="docs/screenshots/10-lightbox.jpg" alt="A film playing in a lightbox with its place and style." width="460"> | <img src="docs/screenshots/phone-gallery.jpg" alt="The gallery on a phone, two films per row." width="200"> <img src="docs/screenshots/phone-places.png" alt="The place picker on a phone." width="200"> |

### The look we ask Gemini for

The Pixel style is modelled on "Made in ..." national-day films. Those show detailed HD pixel art with soft dithered skies and warm light, and the person is turned into a pixel character who keeps their face, hair, glasses and outfit. The camera moves through real 3D space, orbiting and pushing in, instead of side-scrolling. The free preview only hints at this. Gemini Omni is what makes it.

Photos from Nano Banana (`gemini-nano-banana-2.1`) are built too, but switched off for now. See `OUTPUTS` in `src/config/models.ts`.

## Make it yours

The name, logo and film-card wording live in [`src/config/brand.ts`](src/config/brand.ts). For an event, put your own line on every film card without touching code:

```bash
NEXT_PUBLIC_FILM_HEADLINE="Made in DevFest Cebu."
```

Events live in [`src/config/events.ts`](src/config/events.ts). Guests pick one on the place step, and each place belongs to one event, so every film lands in its event's tab on `/gallery` (links like `/gallery?tag=cebu` open one tab). Films from before events existed show under DevFest Cebu. Choose the event the booth opens on:

```bash
NEXT_PUBLIC_EVENT=danang
```

Once an event is over, close it so guests can only make films at the current one. Closed events keep their gallery tab:

```bash
NEXT_PUBLIC_OPEN_EVENTS=danang
```

To add places from your own city, see [Add a scene](#add-a-scene).

## Sound

The booth makes chiptune sounds, synthesized live with Web Audio in `src/lib/client/sfx.ts`. There are no audio files. The sounds are:

- button blips, a two-note chirp when you pick a place, and a ding when your face is added
- a whoosh when the booth slides
- countdown beeps, a shutter and a flash pop
- a humming motor with bleeps while it develops
- printer chatter while the strip comes out
- a fanfare on the result

The sounds start after the first click, because browsers block audio until then.

## The gallery

Open **`/gallery`** to see every film in a gallery grid. Films play silently while they are on screen. Tap one to watch it with sound, and use the arrow keys to step through.

To add films:

- **From the booth.** After a Gemini video, tap **Add to gallery**. You will be asked to confirm, because the film plays for everyone at the event.
- **By hand.** Drop MP4s in `gallery/`, named `gemini-photobooth-<place>-<style>-<tag>-<YYYYMMDD-HHMMSS>.mp4`, where the tag is the event id (for example `zamboanga`). Without a tag, a film goes to its place's event. Then run `npm run gallery:blurhash` to give them a loading preview, and commit.

While a film loads, its card shows a soft **BlurHash** preview of the film's first frame, then the film fades in over it. The 28-character hash is made from one frame when the video is finished and is stored inside the file name, base64url-encoded (see `src/lib/filmName.ts`). So the gallery gets every preview from the file listing, with no extra storage reads.

The page reads the folder on every visit, so new films show up right away.

Films in `gallery/` are committed and bundled with the deployment. They show real people, so only commit films whose people agreed. "Add to gallery" saves to the `gallery/` folder on a local booth, and to Vercel Blob on a deployment (the file system there is read-only). Only the browser that made a film can add it. Set `GALLERY_DIR` in `.env.local` to keep local films somewhere else.

## Deploy to Vercel

1. Import the repo in Vercel. Only `main` deploys, to production, so a merge is a deploy. Other branches and pull requests don't create preview deployments (`vercel.json`), which keeps busy agent branches from using up the Hobby plan's 100 deployments a day.
2. **Add a Blob store.** In the project, open Storage, then create a Blob store. It is connected to the project for you.
   - Vercel connects it keyless (OIDC) and sets `BLOB_STORE_ID`. An older `BLOB_READ_WRITE_TOKEN` works too.
   - On serverless, each request can land on a different instance, and the file system is read-only. So video jobs and "Add to gallery" films live in Blob there.
   - Without a store, the free preview works, but Gemini videos and gallery uploads do not.
   - **Private stores, the default, are recommended.** Films of real people are then only served through the app, behind the passcode, in pieces of up to 4 MB, under Vercel's 4.5 MB response limit.
   - With a public store, set `BLOB_ACCESS=public` and the browser loads films straight from the Blob CDN, at unguessable URLs.
3. **Optional: set `BOOTH_PASSCODE`** (see below) to keep strangers out. Without it, the booth is open to anyone with the link, which is fine when visitors bring their own Gemini keys: the free preview costs nothing and their videos are billed to them.
4. **Optional: give away free films** by setting `GEMINI_API_KEY`, `FREE_FILMS=on` and `FREE_VIDEO_LIMIT` (see below). By default the booth is **bring your own key**: every Gemini video uses the guest's own key.

How video works on Vercel:
- The Omni call keeps running after the start request answers, kept alive with `waitUntil` for up to 300 s (`maxDuration` on `/api/video`).
- The browser polls the job status, which is stored in Blob.
- When the job is done, the browser downloads the MP4 in pieces.
- Job files expire after a day.

## Free films on the booth's key

**Off by default: the public booth is bring your own key.** For an event, set `GEMINI_API_KEY`, `FREE_FILMS=on` and `FREE_VIDEO_LIMIT` (for example `30`) on the server, and the booth pays for that many films, first come first served, always 4 seconds. `FREE_ROUND` names the round (default `zamboanga`); a new name starts a fresh count for the next event. `FREE_VIDEO_LIMIT_<ROUND>` (for example `FREE_VIDEO_LIMIT_ZAMBOANGA=30`) sets one round's limit and wins over `FREE_VIDEO_LIMIT`.

- **Spend is capped** at `FREE_VIDEO_LIMIT` × about $0.28, so 30 films cost roughly **$8.40**. Unset or `0` means no free films. `FREE_FILMS` is the master switch: remove it (or set `off`) to go back to bring your own key without touching the limits.
- **The count is exact.** Each free film claims a numbered slot in Blob storage, and Blob refuses to overwrite an existing slot. So the cap holds even when many guests press Roll it at the same moment, and a test checks this with 40 guests pressing at once.
- **Failures give their slot back.** If Gemini refuses or fails, the slot is released.
- **Guests' own keys always come first.** A guest who pastes a key uses theirs and never touches the free films.
- **When the free films run out,** the booth says so and offers the free pixel preview, or a guest's own key.
- **The booth key is never used for anything else.** Photos and longer videos always need the guest's own key.

## Smaller films, same look

Omni sends about 5 to 6 Mbps H.264, much more than a phone screen needs. Before a finished video is stored, the server re-encodes it at CRF 23 (`src/lib/server/compress.ts`):

| | Before | After | Quality (SSIM vs original) |
|---|---|---|---|
| 4 s clip | ~4 MB | ~1.6 MB | 0.986 (looks the same) |

Smaller films load faster on event Wi-Fi, and the free 1 GB of Blob storage holds about 2.5x more. If anything goes wrong, the original is kept, so compression never loses a film.

The encoder is the `ffmpeg` binary from [`ffmpeg-static`](https://www.npmjs.com/package/ffmpeg-static), which is GPL-3.0. The app runs it as a separate program and does not link it, so this repo stays MIT.

## Passcode gate (for deployments)

Set **`BOOTH_PASSCODE`** in your deployment's environment variables, for example in Vercel's Project Settings under Environment Variables. Every page and API route then sits behind a passcode screen.

- **Who it protects you from.** It stops strangers from using the booth, and from spending a server `GEMINI_API_KEY` if you set one.
- **Asked once per device.** The browser remembers the passcode for a year in an HttpOnly cookie. Changing the passcode signs everyone out.
- **Off when unset.** Leave it unset locally and nothing is gated.
- **What the cookie holds.** Only a SHA-256 hash of the passcode, never the passcode itself. Wrong tries wait a second, to slow down guessing.

This is a light gate for an event, not real auth. Use a long passcode on a public URL.

## Run it

You need Node 20 or newer.

```bash
npm install
npm run dev
# open http://localhost:3000
```

There is no database and no account system. Everything runs locally.

## Add your Gemini key

**Image and video generation need a Gemini API key on a Google Cloud project with billing turned on.** There is no free tier for image or video output.

There are two ways to add a key:

1. **In the browser.** This is the default. Click **Key** in the top right and paste a key from [Google AI Studio](https://aistudio.google.com/apikey).
   - The key is saved only in that browser (`localStorage`).
   - It is sent only to this app's own `/api` routes, in the `x-gemini-key` header.
   - The server uses it for that one call and never logs it, stores it or sends it back.
2. **On the server.** Use this for a stage demo or a shared booth. Copy `.env.example` to `.env.local` and set `GEMINI_API_KEY`. When it is set, the server always uses it and ignores browser keys.

`.env*` files are git-ignored. Only `.env.example` is committed.

## What it costs

The booth uses **just-enough quality**: 1K photos and 720p video. A booth result is watched on a phone or a small print, so higher settings cost more without looking better there.

These prices were checked on 2026-11-29 against the [Gemini API pricing page](https://aistudio.google.com/docs/pricing). Sources and notes are in [docs/models.md](docs/models.md).

**What the booth uses:**

| | Model | Setting | Price |
|---|---|---|---|
| Photo | `gemini-nano-banana-2.1` | 3:4, **1K** | about **$0.034** per image |
| Video | `gemini-omni-1.2-flash` | 9:16, **720p**, with audio | about **$0.07 per second**. That is **$0.28** for 4 s, $0.42 for 6 s and $0.56 for 8 s |

**Video price by resolution.** Omni bills video as output tokens at $12 per 1M tokens:

| Resolution | Tokens per second | Per second | 4 s clip | 8 s clip |
|---|---|---|---|---|
| 360p | 1,931 | $0.023 | $0.09 | $0.19 |
| **720p (used)** | 5,792 | **$0.070** | **$0.28** | **$0.56** |
| 1080p (upscaled) | 8,688 | $0.104 | $0.42 | $0.83 |
| 4k (upscaled) | not checked | more | more | more |

- 1080p and 4k are upscaled from the same generation. They cost more but add no real detail on a phone screen.
- 360p saves money but looks soft on a modern phone.

**Photo price by size** (`gemini-nano-banana-2.1`):

| Size | Price |
|---|---|
| **1K (used)** | **$0.034** |
| 2K | $0.050 |
| 4K | $0.113 |

**Example budget for an event.** 100 guests who each make one photo and one 4 s video cost about 100 × ($0.034 + $0.28), or roughly **$31**.

To change quality, edit `IMAGE_MODEL.imageSize` or `VIDEO_MODEL.resolution` in [`src/config/models.ts`](src/config/models.ts). The cost estimates in the app update automatically, and a unit test checks the current settings.

- The app shows the estimated cost before every video and asks you to confirm.
- Each browser can make only one video at a time.
- A refusal or error is never retried automatically. You get the free preview instead.

> **Why not Veo?** The Veo 3.1 preview models were shut down on the Gemini API on Oct 22, 2026. Gemini Omni Flash replaces them. See [docs/models.md](docs/models.md).

## Change limits, models and prompts

| What | Where |
|---|---|
| Model IDs, video lengths (default 4 s), resolution, prices, upload size, polling backoff | [`src/config/models.ts`](src/config/models.ts) |
| Which outputs the booth offers. **Video only for now.** Set `OUTPUTS = ["video", "photo"]` to bring photos back | `OUTPUTS` in [`src/config/models.ts`](src/config/models.ts) |
| Shared prompt text (opening, face rules, style lines) | [`src/config/prompts.ts`](src/config/prompts.ts) |
| Per-place prompt and camera move | `src/scenes/<id>.ts` (`photoPrompt`, `videoPrompt`) |
| How the pieces are joined | [`src/lib/prompt.ts`](src/lib/prompt.ts) (`buildPrompt`) |
| Free-preview 3D camera (orbit, push-in, floor tilt, field of view) | `ORBIT` in [`src/lib/render3d.ts`](src/lib/render3d.ts) |
| Flat fallback when WebGL is missing | `CAMERA` in [`src/lib/render25d.ts`](src/lib/render25d.ts) |

Every prompt is built the same way:

1. It starts from the person's face.
2. It adds the scene text: the place, the action, the camera position and the move.
3. It adds the shared rules:
   - keep the face recognizable and the same in every frame
   - one main character
   - one continuous shot through real 3D space with perspective and parallax, never a flat side-scroll
   - no added text
   - 3:4 for photos or 9:16 for videos
4. It ends with the style line.

The result screen shows the exact prompt.

## Add a scene

Adding a scene means adding one file and registering it.

1. Copy `src/scenes/_template.ts` to `src/scenes/<id>.ts`.
2. Fill in the name, the move, 3 or 4 preview layers, the hero action, `photoPrompt` and `videoPrompt`.
3. Import it in `src/scenes/index.ts` and add it to `SCENES`.
4. Run `npm test`. `tests/unit/scenes.test.ts` checks every registered scene.

The full guide, written for both people and AI agents, is in [docs/adding-a-scene.md](docs/adding-a-scene.md).

## Tests

```bash
npm test            # Vitest: prompt builder, face crop, scene registry, key handling
npm run test:e2e    # Playwright: the full free-mode flow, and the Gemini flow with mocked routes
npm run lint        # TypeScript strict check
```

The e2e tests use your installed Chrome (`channel: "chrome"`) and mock every `/api` Gemini route, so they never spend money.

## How it works

See [docs/architecture.md](docs/architecture.md). In short:

- `src/components/PhotoBooth.tsx` runs the whole flow.
- `Booth3D.tsx` is the three.js booth. Its screen is a 90x120 canvas texture.
- `src/lib/render3d.ts` draws the free 3D diorama preview. `render25d.ts` is the flat fallback for browsers without WebGL.
- `/api/image` calls Nano Banana with `generateContent`.
- `/api/video` starts an Omni job in server memory. The browser polls `/api/video/status` with backoff, then downloads `/api/video/file`.

## Privacy and safety

- In free mode, your photo never leaves the browser.
- In Gemini mode, the cropped head-and-shoulders photo goes to our server and on to Google for that one request. Before you generate, you must tick "This is my photo, or I have permission to use it."
- Gemini may refuse some photos, for example of well-known people or of children in some regions. The app then shows a friendly message and the free preview.
- Every generated image and video carries Google's invisible SynthID watermark.

## License

MIT. See [LICENSE](LICENSE). Place names are used only to describe real locations. No brand logos are included.
