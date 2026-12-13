import { R, bands, rect, type G } from "@/lib/pixel";
import { hero } from "@/lib/hero";
import type { SceneDef } from "./types";

const W = 90, H = 120;
const swimX = (t: number) => 20 + Math.sin(t * 0.8) * 14;
const swimY = (t: number) => 86 + Math.round(Math.sin(t * 3) * 2);

/** A round bamboo basket boat, the kind fishermen leave on the sand. */
function basketBoat(g: G, x: number, y: number): void {
  rect(g, x, y, 12, 3, "#3d5a80");
  rect(g, x + 1, y + 3, 10, 2, "#2b3f5c");
  rect(g, x - 1, y - 1, 14, 1, "#98c1d9");
}

export const mykhe: SceneDef = {
  id: "mykhe",
  event: "danang",
  name: "My Khe Beach",
  move: "Swim the waves at sunrise",
  shirt: "#ff006e",
  still: 1.2,
  preview: {
    floorRow: 100,
    heroDepth: 0.9,
    layers: [
      {
        name: "sky",
        depth: 0,
        draw(g) {
          bands(g, ["#ffb4a2", "#ffcdb2", "#ffd9a0", "#ffe8a3"], 0, 52);
          for (let y = -6; y <= 0; y++) {
            const w = Math.round(Math.sqrt(36 - y * y));
            rect(g, 46 - w, 52 + y, w * 2, 1, "#fff3b0");
          }
          bands(g, ["#58a4b0", "#3f8fa0", "#2e7a90", "#22677e"], 52, H);
        },
      },
      {
        name: "far",
        depth: 0.3,
        draw(g, t) {
          // the sun's path on the sea and the Son Tra headland on the left
          for (let x = 0; x < 30; x += 2) rect(g, x, 40 + Math.round(Math.abs(x - 10) * 0.6), 2, 12, "#4b6b5a");
          for (let i = 0; i < 8; i++) rect(g, 42 + ((i * 3 + Math.floor(t * 3)) % 7), 56 + i * 3, 8 - (i % 3) * 2, 1, "#ffe8a3");
        },
      },
      {
        name: "mid",
        depth: 0.6,
        draw(g, t) {
          // rolling waves
          for (let row = 0; row < 4; row++) {
            const y = 70 + row * 7;
            const shift = Math.floor(t * 6 + row * 5) % 12;
            for (let x = -12; x < W; x += 12) rect(g, x + shift, y, 7, 1, "#e9fbff");
          }
        },
      },
      {
        name: "ground",
        depth: 1,
        draw(g) {
          // wet sand and basket boats at the water's edge
          bands(g, ["#e9d2a6", "#e2c894", "#d9bd84"], 102, H);
          rect(g, 0, 100, W, 2, "#f4fbff");
          basketBoat(g, 60, 106);
          basketBoat(g, 74, 110);
          const r = R(9);
          for (let i = 0; i < 8; i++) rect(g, r() * W, 106 + r() * 12, 1, 1, "#c4a46d");
        },
      },
    ],
    heroAt: (t) => ({ x: swimX(t), y: swimY(t) }),
    drawHero(g, t, face, shirt) {
      hero(g, swimX(t), swimY(t), "swim", t, shirt, face);
    },
  },
  photoPrompt:
    "Shot from right at the water's surface at My Khe Beach, Da Nang, Vietnam, at sunrise. They swim through a breaking wave toward the lens, laughing, the golden sun low over the sea and round bamboo basket boats on the sand behind them.",
  videoPrompt:
    "They swim through the waves at My Khe Beach, Da Nang, Vietnam, at sunrise, ducking under one wave and popping up laughing. A handheld camera at the water's surface bobs alongside them, the sun rising over the sea and round bamboo basket boats on the sand behind, then they wave at the camera. Crashing waves, seagulls and a calm morning breeze.",
};
