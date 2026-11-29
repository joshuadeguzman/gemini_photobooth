/* The pixel hero: your 14x14 face on a small pixel body, with a few poses. */
import { rect, type G } from "./pixel";

export const SKIN = "#e0a878";
export type Pose = "run" | "swim" | "dance" | "jump" | "camera";

/** Round pixel head with an outline. Draws the face image if there is one. */
export function head(g: G, x: number, y: number, face: CanvasImageSource | null): void {
  rect(g, x - 1, y + 2, 16, 10, "#23212b");
  rect(g, x + 2, y - 1, 10, 16, "#23212b");
  rect(g, x, y, 14, 14, "#23212b");
  if (face) {
    // Smooth on purpose: the face image has more pixels than the 14x14 head,
    // and the hero layer is drawn at 4x, so the extra detail shows.
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = "high";
    g.drawImage(face, Math.round(x), Math.round(y), 14, 14);
    g.imageSmoothingEnabled = false;
  }
}

export function hero(
  g: G,
  x: number,
  y: number,
  pose: Pose,
  t: number,
  shirt: string,
  face: CanvasImageSource | null,
): void {
  x = Math.round(x);
  y = Math.round(y);
  const f = Math.floor(t * 8) % 2;

  if (pose === "swim") {
    const k = Math.floor(t * 6) % 2;
    rect(g, x - 13, y + 3, 13, 8, shirt);
    rect(g, x - 21, y + 4, 8, 3, SKIN);
    rect(g, x - 21, y + 8, 8, 3, SKIN);
    rect(g, x - 25, y + 2 + k * 2, 4, 4, "#ffd166");
    rect(g, x - 25, y + 8 - k * 2, 4, 4, "#ffd166");
    rect(g, x - 6, y + 11 + k, 2, 4, SKIN);
    rect(g, x - 11, y + 11 - k, 2, 4, SKIN);
    head(g, x, y, face);
    rect(g, x + 12, y - 6, 2, 8, "#ffd166");
    rect(g, x + 11, y - 6, 3, 2, "#ef476f");
    if (Math.floor(t * 3) % 2) rect(g, x + 13, y - 10, 1, 1, "#e9fbff");
    return;
  }

  head(g, x, y, face);
  rect(g, x + 5, y + 14, 4, 1, SKIN);
  rect(g, x + 2, y + 15, 10, 9, shirt);
  rect(g, x + 3, y + 24, 8, 3, "#1d3557");

  if (pose === "run") {
    if (f) {
      rect(g, x + 3, y + 27, 2, 5, SKIN); rect(g, x + 9, y + 27, 2, 3, SKIN); rect(g, x + 10, y + 29, 3, 2, SKIN);
      rect(g, x + 2, y + 31, 4, 2, "#ef476f"); rect(g, x + 12, y + 29, 2, 2, "#ef476f");
      rect(g, x, y + 16, 2, 5, SKIN); rect(g, x + 12, y + 14, 2, 4, SKIN);
    } else {
      rect(g, x + 9, y + 27, 2, 5, SKIN); rect(g, x + 3, y + 27, 2, 3, SKIN); rect(g, x + 1, y + 29, 3, 2, SKIN);
      rect(g, x + 8, y + 31, 4, 2, "#ef476f"); rect(g, x, y + 29, 2, 2, "#ef476f");
      rect(g, x + 12, y + 16, 2, 5, SKIN); rect(g, x, y + 14, 2, 4, SKIN);
    }
  } else if (pose === "dance") {
    rect(g, x + 3, y + 27, 2, 5, SKIN); rect(g, x + 9, y + 27, 2, 5, SKIN);
    rect(g, x + 2, y + 31, 4, 2, "#ffd166"); rect(g, x + 8, y + 31, 4, 2, "#ffd166");
    if (f) { rect(g, x - 1, y + 8, 2, 8, SKIN); rect(g, x + 12, y + 16, 2, 6, SKIN); }
    else { rect(g, x + 13, y + 8, 2, 8, SKIN); rect(g, x, y + 16, 2, 6, SKIN); }
    rect(g, x + 3, y - 4, 1, 4, "#ef476f"); rect(g, x + 6, y - 6, 2, 6, "#ffd166"); rect(g, x + 10, y - 4, 1, 4, "#06d6a0");
  } else if (pose === "jump") {
    rect(g, x + 2, y + 27, 3, 3, SKIN); rect(g, x + 9, y + 27, 3, 3, SKIN);
    rect(g, x + 1, y + 29, 4, 2, "#ef476f"); rect(g, x + 9, y + 29, 4, 2, "#ef476f");
    rect(g, x - 2, y + 7, 2, 9, SKIN); rect(g, x + 14, y + 7, 2, 9, SKIN);
  } else if (pose === "camera") {
    rect(g, x + 3, y + 27, 2, 5, SKIN); rect(g, x + 9, y + 27, 2, 5, SKIN);
    rect(g, x + 2, y + 31, 4, 2, "#23212b"); rect(g, x + 8, y + 31, 4, 2, "#23212b");
    rect(g, x + 13, y + 4, 2, 12, SKIN); rect(g, x + 12, y + 1, 3, 4, SKIN); rect(g, x, y + 17, 2, 4, SKIN);
    rect(g, x + 1, y + 17, 9, 6, "#2b2b2b"); rect(g, x + 2, y + 16, 3, 1, "#2b2b2b");
    rect(g, x + 4, y + 18, 3, 3, "#9ad1ff"); rect(g, x + 8, y + 18, 1, 1, "#ff8a1f");
    if (t % 1.6 < 0.12) { rect(g, x + 1, y + 12, 4, 4, "#ffffff"); rect(g, x - 1, y + 14, 8, 1, "#fff6c0"); }
  }
}
