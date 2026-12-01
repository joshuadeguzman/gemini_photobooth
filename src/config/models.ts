/**
 * Every model ID, limit and price the app uses lives here.
 * Sources and the date they were checked: docs/models.md.
 *
 * Change a model:   edit `id`.
 * Change limits:    edit `durations` / `defaultSeconds` (video) or `maxUploadBytes`.
 * Change quality:   edit `IMAGE_MODEL.imageSize` or `VIDEO_MODEL.resolution`. The price follows automatically.
 * Change prices:    edit `IMAGE_PRICES` / `VIDEO_TOKENS_PER_SECOND` / `VIDEO_USD_PER_M_TOKENS`.
 *                   They only drive the cost estimate shown to users.
 */

/** Nano Banana 2.1, Standard tier, USD per output image by size (checked 2026-11-29). */
export const IMAGE_PRICES = { "1K": 0.0336, "2K": 0.0504, "4K": 0.113 } as const;

/**
 * Omni Flash video is billed as output tokens. Tokens per second of video by
 * resolution, and USD per 1M output video tokens (checked 2026-11-29).
 * 1080p and 4k are upscaled from the same generation, so they cost more but add
 * no real detail for a phone-sized booth clip.
 */
export const VIDEO_TOKENS_PER_SECOND = { "360p": 1931, "720p": 5792, "1080p": 8688 } as const;
export const VIDEO_USD_PER_M_TOKENS = 12;
export type VideoResolution = keyof typeof VIDEO_TOKENS_PER_SECOND;

export function videoUsdPerSecond(res: VideoResolution): number {
  return (VIDEO_TOKENS_PER_SECOND[res] * VIDEO_USD_PER_M_TOKENS) / 1_000_000;
}

/**
 * Gemini API version for every call. Omni Flash is only served on v1beta
 * (on v1 it answers "model not found"), and v1alpha is deprecated.
 */
export const API_VERSION = "v1beta";

export const IMAGE_MODEL = {
  /** Nano Banana 2.1. Edits from a reference photo. */
  id: "gemini-nano-banana-2.1",
  label: "Nano Banana 2.1",
  aspectRatio: "3:4",
  /** "1K" is plenty for a phone screen and a print. Uppercase K is required by the API. */
  imageSize: "1K" as keyof typeof IMAGE_PRICES,
  /** Thinking tokens are billed on top and are small. */
  get usdPerImage(): number {
    return IMAGE_PRICES[this.imageSize];
  },
  docs: "https://aistudio.google.com/docs/image-generation",
} as const;

export const VIDEO_MODEL = {
  /** Gemini Omni Flash. Veo 3.1 was shut down on the Gemini API on 2026-10-22. */
  id: "gemini-omni-1.2-flash",
  label: "Gemini Omni Flash",
  aspectRatio: "9:16",
  /** "720p" is the sweet spot: sharp on a phone, 1/3 cheaper than upscaled 1080p. */
  resolution: "720p" as VideoResolution,
  /** Lengths offered in the UI. The model accepts 3 to 15 s; we keep clips short and cheap. */
  durations: [4, 6, 8] as const,
  defaultSeconds: 4,
  /** About $0.0695 per second at 720p (5,792 tokens/s at $12 per 1M video output tokens). */
  get usdPerSecond(): number {
    return videoUsdPerSecond(this.resolution);
  },
  /** Native audio is always on for Omni. */
  audio: true,
  docs: "https://aistudio.google.com/docs/omni.md",
} as const;

export type VideoSeconds = (typeof VIDEO_MODEL.durations)[number];

/**
 * Which outputs the booth offers, in order. The first one is the default.
 * Photos are switched off for now; add "photo" back to offer them again
 * (the /api/image route and all photo code are still in place).
 */
export const OUTPUTS: ReadonlyArray<"photo" | "video"> = ["video"];

/**
 * Free films on the booth's own key (GEMINI_API_KEY on the server). OFF by
 * default: the public booth is bring-your-own-key. To give some away at an event,
 * set FREE_FILMS=on and FREE_VIDEO_LIMIT (for example 30): the first that many films are free, with
 * no per-device limit, always `seconds` long, which caps the booth's spend at
 * videos x seconds x usdPerSecond. Guests who paste their own key never use these.
 */
/** FREE_ROUND, cleaned up ("Manila " becomes "manila"). Anything unusable falls back to "zamboanga", with a warning. */
function freeRound(v: string | undefined): string {
  const r = (v ?? "").trim().toLowerCase();
  if (!r) return "zamboanga";
  if (/^[a-z0-9-]{1,32}$/.test(r)) return r;
  console.warn(`[free films] FREE_ROUND "${v}" is not letters, digits and dashes; using "zamboanga".`);
  return "zamboanga";
}

const ROUND = freeRound(process.env.FREE_ROUND);

/**
 * How many free films this round gives. FREE_VIDEO_LIMIT_<ROUND> (for example
 * FREE_VIDEO_LIMIT_ZAMBOANGA=30) wins over FREE_VIDEO_LIMIT, so each event can
 * have its own allowance. Unset or 0 means no free films, and so does
 * FREE_FILMS being anything other than "on".
 */
function freeLimit(): number {
  // Master switch: free films run only while FREE_FILMS=on. Remove it (or set "off")
  // and the booth is bring-your-own-key again, whatever the limits say.
  if ((process.env.FREE_FILMS ?? "").trim().toLowerCase() !== "on") return 0;
  const own = process.env[`FREE_VIDEO_LIMIT_${ROUND.toUpperCase().replace(/-/g, "_")}`];
  const raw = own !== undefined && own !== "" ? own : process.env.FREE_VIDEO_LIMIT;
  return Math.max(0, Math.floor(Number(raw ?? 0)) || 0);
}

export const FREE_FILMS = {
  videos: freeLimit(),
  seconds: 4,
  /**
   * Name of this round of free films (FREE_ROUND, default "zamboanga"). Each round
   * counts from zero in its own storage folder, so a new event gets a fresh
   * allowance without deleting anything. Letters, digits and dashes.
   */
  round: ROUND,
} as const;

export const LIMITS = {
  /** Largest face image the API routes accept (base64 decoded). */
  maxUploadBytes: 4 * 1024 * 1024,
  /** Side of the square face crop sent to Gemini, in pixels. */
  geminiFacePx: 768,
  /** Client polling for video jobs: first wait, growth factor, longest wait, give up after. */
  poll: { firstMs: 3000, factor: 1.5, maxMs: 15000, timeoutMs: 8 * 60 * 1000 },
  /** Server keeps a finished video in memory this long, waiting for the browser to fetch it. */
  videoJobTtlMs: 15 * 60 * 1000,
  /**
   * Server-side safety cap on one Omni call. Keep it under the video route's
   * maxDuration (300 s, the Vercel Hobby ceiling) so a slow call fails cleanly.
   */
  videoCallTimeoutMs: 220 * 1000,
  /** Typical Omni wall time, used only to animate the progress bar. */
  videoTypicalMs: 90 * 1000,
} as const;

export function isVideoSeconds(n: unknown): n is VideoSeconds {
  return typeof n === "number" && (VIDEO_MODEL.durations as readonly number[]).includes(n);
}

export function estimateVideoUsd(seconds: number): number {
  return Math.round(seconds * VIDEO_MODEL.usdPerSecond * 100) / 100;
}

export function formatUsd(n: number): string {
  return `$${n < 0.1 ? n.toFixed(3) : n.toFixed(2)}`;
}
