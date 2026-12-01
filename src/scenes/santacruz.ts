import { R, bands, rect } from "@/lib/pixel";
import { hero } from "@/lib/hero";
import type { SceneDef } from "./types";

const W = 90, H = 120;
const STRIPES = ["#ef476f", "#ffd166", "#06d6a0", "#118ab2", "#f78c6b", "#9b5de5"];
const runX = (t: number) => ((t * 20) % 120) - 20;

export const santacruz: SceneDef = {
  id: "santacruz",
  event: "zamboanga",
  name: "Great Santa Cruz Island",
  move: "Race across the pink sand",
  shirt: "#3a86ff",
  still: 2.6,
  preview: {
    floorRow: 94,
    heroDepth: 0.85,
    layers: [
      {
        name: "sky",
        depth: 0,
        draw(g) {
          bands(g, ["#4fc3f7", "#6fd0fa", "#93ddfc", "#b8eafd"], 0, 66);
          rect(g, 0, 66, W, H - 66, "#2fc6c0");
          for (let y = -6; y <= 6; y++) {
            const w = Math.round(Math.sqrt(36 - y * y));
            rect(g, 72 - w, 14 + y, w * 2, 1, "#fff6c0");
          }
        },
      },
      {
        name: "far",
        depth: 0.3,
        draw(g, t) {
          // the coast of Zamboanga City far across the turquoise water
          for (let x = 0; x < W; x += 2) rect(g, x, 60 + Math.round(Math.sin(x / 13) * 2), 2, 6, "#5f8f78");
          bands(g, ["#2fc6c0", "#3fd3c8", "#55dccf", "#74e4d6"], 66, 90);
          for (let i = 0; i < 8; i++) {
            const dx = (((i * 13 + t * 4) % 100) + 100) % 100 - 5;
            rect(g, dx, 72 + (i % 4) * 4, 5, 1, "#c9fff6");
          }
        },
      },
      {
        name: "mid",
        depth: 0.6,
        draw(g) {
          // mangroves at the far end of the beach
          const r = R(6);
          for (let i = 0; i < 6; i++) {
            const mx = 62 + i * 5, top = 66 + Math.floor(r() * 6);
            rect(g, mx - 3, top, 9, 8, i % 2 ? "#2f7a3a" : "#3c8f45");
            rect(g, mx - 1, top - 3, 6, 3, "#4fa553");
            for (let k = 0; k < 3; k++) rect(g, mx - 2 + k * 3, top + 8, 1, 14 - k * 2, "#6b4a2a");
          }
          // a vinta pulled up on the sand
          rect(g, 12, 70, 1, 17, "#5b4636");
          for (let i = 0; i < 10; i++) rect(g, 13 + i, 71 + Math.floor(i / 4), 1, 13 - Math.floor(i / 4), STRIPES[i % STRIPES.length]!);
          rect(g, 4, 86, 30, 3, "#7a4b2a"); rect(g, 5, 85, 28, 1, "#ffd166");
          rect(g, 0, 89, 40, 1, "#c8a46a");
        },
      },
      {
        name: "ground",
        depth: 1,
        draw(g, t) {
          // pink sand from crushed red organ-pipe coral
          bands(g, ["#f7c6c0", "#f4b6b0", "#efa7a2"], 90, H);
          for (let x = 0; x < W; x += 2) rect(g, x, 89 + (Math.floor(x / 6 + t * 2) % 2), 2, 1, "#ffffff");
          const r = R(17);
          for (let i = 0; i < 60; i++) rect(g, r() * W, 92 + r() * 28, 1, 1, r() > 0.5 ? "#d9707a" : "#fff0ec");
        },
      },
    ],
    heroAt: (t) => ({ x: runX(t), y: 78 }),
    drawHero(g, t, face, shirt) {
      hero(g, runX(t), 78, "run", t, shirt, face);
    },
  },
  photoPrompt:
    "Low wide-angle shot from sand level on the pink beach of Great Santa Cruz Island, off Zamboanga City. They sprint across the soft pink sand, mid-stride and laughing, turquoise water behind them, a vinta with striped sails pulled up on the shore and mangroves at the far end.",
  videoPrompt:
    "A tracking shot runs alongside them at sand level as they race barefoot across the pink sand of Great Santa Cruz Island, off Zamboanga City. Pink sand kicks up behind each step, gentle turquoise waves roll in, and they pass a vinta resting on the shore before turning to grin at the lens. Waves, wind and footsteps in the sand.",
};
