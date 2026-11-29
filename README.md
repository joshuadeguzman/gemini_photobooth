# Pixel Booth Cebu

An open-source photo booth built with Next.js. Upload a selfie or take one with your webcam, pick a place in Cebu, and Gemini makes you the star of a short scene there:

- a **photo** from **Nano Banana** (`gemini-nano-banana-2.1`), or
- a **4 to 8 second vertical video with sound** from **Gemini Omni Flash** (`gemini-omni-1.2-flash`).

With no key, you still get a free **2.5D pixel preview**: the place split into depth layers with parallax and a follow camera that eases in on your pixel hero. You can save it as a PNG or a short WebM/MP4.

![flow](docs/flow.png)

**The flow, one screen at a time:** Start → Your face (upload or webcam, cropped to the face, shown on the booth screen) → Where in Cebu (6 animated cards) → Photo or video, length, style (Pixel, Real, Comic) → 3-2-1 countdown, flash, developing → the print slides out with Save, Try another place, New face, and the exact prompt that was sent.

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

These prices were checked on 2026-11-29 and come from [docs/models.md](docs/models.md). They are set in [`src/config/models.ts`](src/config/models.ts).

| | Model | Price |
|---|---|---|
| Photo (3:4, 1K) | `gemini-nano-banana-2.1` | about **$0.034** per image |
| Video (9:16, 720p, with audio) | `gemini-omni-1.2-flash` | about **$0.07 per second**. That is **$0.28** for 4 s and $0.56 for 8 s |

- The app shows the estimated cost before every video and asks you to confirm.
- Each browser can make only one video at a time.
- A refusal or error is never retried automatically. You get the free preview instead.

> **Why not Veo?** The Veo 3.1 preview models were shut down on the Gemini API on Oct 22, 2026. Gemini Omni Flash replaces them. See [docs/models.md](docs/models.md).

## Change limits, models and prompts

| What | Where |
|---|---|
| Model IDs, video lengths (default 4 s), resolution, prices, upload size, polling backoff | [`src/config/models.ts`](src/config/models.ts) |
| Shared prompt text (opening, face rules, style lines) | [`src/config/prompts.ts`](src/config/prompts.ts) |
| Per-place prompt and camera move | `src/scenes/<id>.ts` (`photoPrompt`, `videoPrompt`) |
| How the pieces are joined | [`src/lib/prompt.ts`](src/lib/prompt.ts) (`buildPrompt`) |
| Free-preview camera (zoom, lag, parallax strength) | `CAMERA` in [`src/lib/render25d.ts`](src/lib/render25d.ts) |

Every prompt is built the same way. It starts from the person's face, adds the scene text (place, action, camera position and move), then the shared rules: keep the face recognizable and the same in every frame, one main character, no added text, 3:4 or 9:16, and the style line. The result screen shows the exact prompt.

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
- `src/lib/render25d.ts` draws the free 2.5D preview.
- `/api/image` calls Nano Banana with `generateContent`.
- `/api/video` starts an Omni job in server memory. The browser polls `/api/video/status` with backoff, then downloads `/api/video/file`.

## Privacy and safety

- In free mode, your photo never leaves the browser.
- In Gemini mode, the cropped head-and-shoulders photo goes to our server and on to Google for that one request. Before you generate, you must tick "This is my photo, or I have permission to use it."
- Gemini may refuse some photos, for example of well-known people or of children in some regions. The app then shows a friendly message and the free preview.
- Every generated image and video carries Google's invisible SynthID watermark.

## License

MIT. See [LICENSE](LICENSE). Place names are used only to describe real locations. No brand logos are included.
