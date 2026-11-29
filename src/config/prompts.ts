/**
 * Shared prompt pieces. Scene-specific text lives in each scene file (src/scenes/*.ts).
 * The final prompt is put together by buildPrompt() in src/lib/prompt.ts:
 *
 *   PHOTO: photoOpening + scene.photoPrompt + photoRules + style line
 *   VIDEO: videoOpening(seconds) + scene.videoPrompt + videoRules + style line
 *
 * Edit the strings below to change every prompt at once.
 */

export type StyleId = "pixel" | "real" | "comic";

export const STYLES: Record<StyleId, { name: string; line: string }> = {
  pixel: {
    name: "Pixel",
    line: "Style: detailed 16-bit pixel art with a bright, limited palette and crisp pixels.",
  },
  real: {
    name: "Real",
    line: "Style: a real photo with natural light, realistic skin and textures.",
  },
  comic: {
    name: "Comic",
    line: "Style: a bold comic panel with clean ink lines and flat colors.",
  },
};

export const STYLE_IDS = Object.keys(STYLES) as StyleId[];

export const PROMPT_PARTS = {
  photoOpening:
    "Start from the face of the person in the attached photo and make them the main character of this picture.",
  photoRules:
    "Keep their face clearly recognizable and the same as in the photo. One main character. No added text, captions, logos or watermarks. Portrait 3:4.",
  videoOpening: (seconds: number) =>
    `A ${seconds}-second vertical 9:16 video. Start from the face of the person in the attached photo and make them the main character.`,
  videoRules:
    "Keep their face recognizable and the same in every frame. One main character. Smooth natural motion. No added text, captions or logos on screen.",
} as const;
