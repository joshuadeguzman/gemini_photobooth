import { R, bands, rect, type G } from "@/lib/pixel";
import { hero } from "@/lib/hero";
import type { SceneDef } from "./types";

const W = 90, H = 120;
const STRIPES = ["#ef476f", "#ffd166", "#06d6a0", "#118ab2", "#f78c6b", "#9b5de5"];
const bob = (t: number) => 64 + Math.round(Math.sin(t * 2.4) * 1.5);

/** A vinta: outrigger boat with a tall sail of bright vertical stripes. */
function vintaBoat(g: G, x: number, waterY: number, sail: number, seed: number): void {
  x = Math.round(x);
  const sw = Math.max(4, Math.round(sail * 0.6));
  rect(g, x + 1, waterY - sail - 3, 1, sail + 3, "#5b4636");
  for (let i = 0; i < sw; i++) rect(g, x + 2 + i, waterY - sail - 1 + Math.floor(i / 3), 1, sail - Math.floor(i / 3), STRIPES[(i + seed) % STRIPES.length]!);
  rect(g, x - 3, waterY - 1, sw + 8, 2, "#7a4b2a");
  rect(g, x - 2, waterY + 1, sw + 6, 1, "#ffd166");
  rect(g, x - 6, waterY, sw + 14, 1, "#c8a46a");
}

export const vinta: SceneDef = {
  id: "vinta",
  event: "zamboanga",
  name: "Regatta de Zamboanga",
  move: "Sail a vinta in the regatta",
  shirt: "#ffffff",
  still: 0.9,
  preview: {
    floorRow: 98,
    heroDepth: 0.85,
    layers: [
      {
        name: "sky",
        depth: 0,
        draw(g) {
          bands(g, ["#5ec8ff", "#7fd4ff", "#a3e2ff", "#c6efff"], 0, 60);
          rect(g, 0, 60, W, H - 60, "#1f8fc7");
          const r = R(2);
          for (let i = 0; i < 4; i++) {
            const cx = r() * W, cy = 8 + r() * 30;
            rect(g, cx, cy, 12, 3, "#ffffff"); rect(g, cx + 3, cy - 2, 6, 2, "#ffffff");
          }
        },
      },
      {
        name: "far",
        depth: 0.3,
        draw(g, t) {
          // the coast of Zamboanga City and far sails racing
          for (let x = 0; x < W; x += 2) rect(g, x, 54 + Math.round(Math.sin(x / 11) * 2), 2, 7, "#2f6b5a");
          rect(g, 0, 60, W, 2, "#3f8f7a");
          for (let k = 0; k < 3; k++) vintaBoat(g, ((k * 40 + t * 6) % 130) - 20, 66, 8, k);
        },
      },
      {
        name: "mid",
        depth: 0.6,
        draw(g, t) {
          const r = R(5);
          for (let i = 0; i < 40; i++) rect(g, r() * W, 70 + r() * 30, 3, 1, "#58b8e8");
          for (let k = 0; k < 2; k++) vintaBoat(g, W + 10 - ((k * 60 + t * 14) % 140), 86 + Math.round(Math.sin(t * 2 + k) * 1), 18, k + 2);
        },
      },
      {
        name: "ground",
        depth: 1,
        draw(g, t) {
          // our own vinta, right under the hero
          rect(g, 0, 98, W, 22, "#1677ad");
          const w = Math.round(Math.sin(t * 2.4) * 1.5);
          rect(g, 58, 40 + w, 1, 58, "#5b4636");
          for (let i = 0; i < 20; i++) rect(g, 59 + i, 42 + w + Math.floor(i / 4), 1, 54 - Math.floor(i / 4), STRIPES[i % STRIPES.length]!);
          rect(g, 22, 97 + w, 56, 4, "#7a4b2a");
          rect(g, 24, 101 + w, 52, 2, "#5b3a22");
          rect(g, 22, 96 + w, 56, 1, "#ffd166");
          for (let i = 0; i < 9; i++) rect(g, 24 + i * 6, 98 + w, 3, 2, STRIPES[i % STRIPES.length]!);
          rect(g, 6, 105 + w, 78, 1, "#c8a46a"); rect(g, 30, 101 + w, 1, 4, "#c8a46a"); rect(g, 66, 101 + w, 1, 4, "#c8a46a");
          for (let i = 0; i < 10; i++) {
            const dx = (((i * 11 - t * 18) % 110) + 110) % 110 - 10;
            rect(g, dx, 110 + (i % 3) * 3, 6, 1, "#9fdcff");
          }
        },
      },
      {
        name: "front",
        depth: 1.15,
        draw(g, t) {
          for (let i = 0; i < 7; i++) {
            const dx = (((i * 17 - t * 30) % 120) + 120) % 120 - 15;
            const y = 112 + Math.round(Math.sin(t * 3 + i) * 2);
            rect(g, dx, y, 8, 2, "#ffffff"); rect(g, dx + 2, y - 1, 4, 1, "#e9fbff");
          }
        },
      },
    ],
    heroAt: (t) => ({ x: 36, y: bob(t) }),
    drawHero(g, t, face, shirt) {
      hero(g, 36, bob(t), "dance", t, shirt, face);
    },
  },
  photoPrompt:
    "Low-angle shot from the water at the Regatta de Zamboanga in Zamboanga City, during the Hermosa Festival. They stand on the deck of a racing vinta outrigger boat, waving, its tall sail of bright vertical rainbow stripes filling with wind, more vintas racing behind them on a sparkling blue sea.",
  videoPrompt:
    "A tracking shot from a chase boat follows their vinta racing across the bay of Zamboanga City in the Hermosa Festival regatta. They stand on the deck waving at the camera, the striped rainbow sail snapping in the wind, spray flying off the outriggers as other vintas race alongside. Wind, splashing water and cheering from the shore.",
};
