import { R, bands, rect } from "@/lib/pixel";
import { hero } from "@/lib/hero";
import type { SceneDef } from "./types";

const W = 90, H = 120;
const runX = (t: number) => W - 6 - ((t * 15) % 80);

export const sontra: SceneDef = {
  id: "sontra",
  event: "danang",
  name: "Son Tra Peninsula",
  move: "Run the coast road above the sea",
  shirt: "#fb5607",
  still: 2.4,
  preview: {
    floorRow: 98,
    heroDepth: 0.88,
    layers: [
      {
        name: "sky",
        depth: 0,
        draw(g) {
          bands(g, ["#4aa8e8", "#66b8ee", "#86c8f2", "#a8d8f6"], 0, 56);
          for (let y = -4; y <= 4; y++) {
            const w = Math.round(Math.sqrt(16 - y * y));
            rect(g, 74 - w, 14 + y, w * 2, 1, "#fff8d0");
          }
          bands(g, ["#1f8fb8", "#1a7fa8", "#156f98", "#105f88"], 56, H);
        },
      },
      {
        name: "far",
        depth: 0.3,
        draw(g, t) {
          // the bay with the city far off, and the tall white Lady Buddha on the hill
          for (let x = 40; x < W; x += 3) rect(g, x, 52 + ((x * 7) % 5), 2, 4, "#c7d6e2");
          for (let x = 0; x < 34; x += 2) rect(g, x, 36 + Math.round(Math.abs(x - 14) * 0.7), 2, 22, "#3f7a4a");
          rect(g, 12, 20, 4, 16, "#f4f4f0"); rect(g, 11, 30, 6, 6, "#f4f4f0"); rect(g, 12, 17, 4, 3, "#e8e8e2");
          const s = Math.floor(t * 4) % W;
          rect(g, (60 + s) % W, 70, 6, 1, "#e9fbff");
        },
      },
      {
        name: "mid",
        depth: 0.6,
        draw(g) {
          // jungle slope below the road
          const r = R(17);
          for (let i = 0; i < 22; i++) rect(g, r() * W, 78 + r() * 18, 9, 6, i % 2 ? "#2f7a3f" : "#3f8f4f");
          for (let x = 0; x < W; x += 2) rect(g, x, 92 + Math.round(Math.sin(x / 6) * 1), 2, 6, "#2a6a38");
        },
      },
      {
        name: "ground",
        depth: 1,
        draw(g) {
          bands(g, ["#6a6a6e", "#5c5c60", "#505054"], 98, H);
          rect(g, 0, 98, W, 1, "#d8d8d8");
          for (let x = 0; x < W; x += 12) rect(g, x, 109, 6, 1, "#f2f2f2");
          for (let x = 0; x < W; x += 9) { rect(g, x, 92, 2, 6, "#f2f2f2"); rect(g, x, 92, 2, 1, "#e63946"); }
        },
      },
    ],
    heroAt: (t) => ({ x: runX(t), y: 62 }),
    drawHero(g, t, face, shirt) {
      hero(g, runX(t), 62, "run", t, shirt, face);
    },
  },
  photoPrompt:
    "Wide shot from the roadside on the Son Tra Peninsula, Da Nang, Vietnam. They run along the winding coast road high above the turquoise sea, green jungle below them and the tall white Lady Buddha statue on the hill behind.",
  videoPrompt:
    "They run along the winding coast road on the Son Tra Peninsula, Da Nang, Vietnam, high above the turquoise sea. A tracking shot runs alongside them past green jungle, the tall white Lady Buddha statue and the city across the bay coming into view, then they stop at the edge, catch their breath and grin at the camera. Wind, cicadas in the trees and waves far below.",
};
