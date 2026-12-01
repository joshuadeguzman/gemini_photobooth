/**
 * TEMPLATE: copy this file to src/scenes/<id>.ts, rename the export, fill it in,
 * then register it in src/scenes/index.ts. This file itself is not registered.
 *
 * Checklist (tests/unit/scenes.test.ts enforces most of it):
 *   - id: unique, lowercase letters, digits and dashes.
 *   - 3 or 4 back layers, ordered from far (depth 0) to near (depth 1).
 *   - The "sky" layer fills the whole 90x120 grid.
 *   - photoPrompt names the place, the action, the camera position and the lens.
 *   - videoPrompt describes the action beat by beat plus one clear camera move.
 *   - Do not write the face or style rules. buildPrompt() adds them.
 *   - Do not draw brand logos.
 */
import { bands, rect } from "@/lib/pixel";
import { hero } from "@/lib/hero";
import type { SceneDef } from "./types";

const W = 90, H = 120;

export const templateScene: SceneDef = {
  id: "my-place",
  event: "zamboanga", // one of the ids in src/config/events.ts
  name: "My Place",
  move: "Wave at the camera",
  shirt: "#3a86ff",
  still: 1,
  preview: {
    floorRow: 96,
    heroDepth: 0.85,
    layers: [
      { name: "sky", depth: 0, draw: (g) => bands(g, ["#9ad9ff", "#d4f1ff"], 0, H) },
      { name: "far", depth: 0.3, draw: (g) => rect(g, 0, 70, W, 20, "#7d8c7a") },
      { name: "mid", depth: 0.6, draw: (g) => rect(g, 10, 60, 12, 30, "#5b4636") },
      { name: "ground", depth: 1, draw: (g) => rect(g, 0, 96, W, 24, "#d9cbb3") },
    ],
    heroAt: (t) => ({ x: 38 + Math.sin(t) * 10, y: 70 }),
    drawHero(g, t, face, shirt) {
      hero(g, 38 + Math.sin(t) * 10, 70, "dance", t, shirt, face);
    },
  },
  photoPrompt:
    "Wide shot from eye level at My Place. They wave at the lens, the landmark behind them.",
  videoPrompt:
    "Slow dolly-in toward them at My Place as they turn and wave at the lens. Ambient sound.",
};
