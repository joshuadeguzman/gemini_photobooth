/**
 * Every model ID, limit and price the app uses lives here.
 * Sources and the date they were checked: docs/models.md.
 *
 * Change a model:   edit `id`.
 * Change limits:    edit `durations` / `defaultSeconds` (video) or `maxUploadBytes`.
 * Change prices:    edit `usdPerImage` / `usdPerSecond`. They only drive the cost estimate shown to users.
 */

export const IMAGE_MODEL = {
  /** Nano Banana 2.1. Edits from a reference photo. */
  id: "gemini-nano-banana-2.1",
  label: "Nano Banana 2.1",
  aspectRatio: "3:4",
  /** Uppercase K is required by the API. */
  imageSize: "1K",
  /** Standard tier price per 1K output image (thinking tokens are extra and small). */
  usdPerImage: 0.0336,
  docs: "https://aistudio.google.com/docs/image-generation",
} as const;

export const VIDEO_MODEL = {
  /** Gemini Omni Flash. Veo 3.1 was shut down on the Gemini API on 2026-10-22. */
  id: "gemini-omni-1.2-flash",
  label: "Gemini Omni Flash",
  aspectRatio: "9:16",
  resolution: "720p",
  /** Lengths offered in the UI. The model accepts 3 to 15 s; we keep clips short and cheap. */
  durations: [4, 6, 8] as const,
  defaultSeconds: 4,
  /** About $0.07 per second at 720p (5,792 tokens/s at $12 per 1M video output tokens). */
  usdPerSecond: 0.07,
  /** Native audio is always on for Omni. */
  audio: true,
  docs: "https://aistudio.google.com/docs/omni.md",
} as const;

export type VideoSeconds = (typeof VIDEO_MODEL.durations)[number];

export const LIMITS = {
  /** Largest face image the API routes accept (base64 decoded). */
  maxUploadBytes: 4 * 1024 * 1024,
  /** Side of the square face crop sent to Gemini, in pixels. */
  geminiFacePx: 768,
  /** Client polling for video jobs: first wait, growth factor, longest wait, give up after. */
  poll: { firstMs: 3000, factor: 1.5, maxMs: 15000, timeoutMs: 8 * 60 * 1000 },
  /** Server keeps a finished video in memory this long, waiting for the browser to fetch it. */
  videoJobTtlMs: 15 * 60 * 1000,
  /** Server-side safety cap on one Omni call. */
  videoCallTimeoutMs: 7 * 60 * 1000,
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
