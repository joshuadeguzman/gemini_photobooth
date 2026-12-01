import type { G } from "@/lib/pixel";
import type { EventId } from "@/config/events";

/**
 * One depth layer of the free pixel preview. Layers are drawn back to front on a
 * 90x120 grid in world coordinates. The 2.5D renderer then scales and shifts each
 * layer by its `depth`, so near layers move more than far ones (parallax).
 *
 * depth: 0 = far sky (barely moves), 1 = the ground right under the hero.
 * A layer that is the full backdrop should fill all 90x120 pixels so no edge shows
 * when the camera pans.
 */
export interface PreviewLayer {
  name: "sky" | "far" | "mid" | "ground" | "front";
  depth: number;
  draw(g: G, t: number): void;
}

export interface HeroPos {
  x: number;
  y: number;
}

export interface ScenePreview {
  /** 3 or 4 layers (plus an optional "front" layer drawn over the hero). */
  layers: PreviewLayer[];
  /**
   * Row (0..120) where the ground meets the horizon. In the 3D preview the ground
   * layer below this row tilts back like a floor. Default 96.
   */
  floorRow?: number;
  /** Depth of the hero's plane, usually between mid and ground. */
  heroDepth: number;
  /** Where the hero's head is at time t, in world pixels. The follow camera tracks this. */
  heroAt(t: number): HeroPos;
  /** Draw the hero action (pose, props, splashes) at time t. `face` is the 14x14 pixel face. */
  drawHero(g: G, t: number, face: CanvasImageSource | null, shirt: string): void;
  /** Optional screen-space effect drawn last, unaffected by the camera (film grain, date stamp). */
  overlay?(g: G, t: number): void;
}

export interface SceneDef {
  /** URL-safe, unique. Used in file names and API requests. */
  id: string;
  /** The event this place belongs to. Its films go to that event's gallery tab. */
  event: EventId;
  /** Place name shown on the card. */
  name: string;
  /** The hero's move, shown under the name. */
  move: string;
  /** Hero shirt colour for the pixel preview. */
  shirt: string;
  /** Time (s) of the frame used for the still photo in free mode. */
  still: number;
  preview: ScenePreview;
  /**
   * Scene part of the photo prompt for Nano Banana. Describe the place, the action,
   * the camera position and the lens. The face and style rules are added for you.
   */
  photoPrompt: string;
  /**
   * Scene part of the video prompt for Omni. Describe the action beat by beat and
   * the camera move. The face, length and style rules are added for you.
   */
  videoPrompt: string;
}
