import { R, bands, rect } from "@/lib/pixel";
import { hero } from "@/lib/hero";
import type { SceneDef } from "./types";

const W = 90, H = 120;
const trainY = (t: number) => 40 + ((t * 6) % 50);

export const penanghill: SceneDef = {
  id: "penanghill",
  event: "georgetown",
  name: "Penang Hill",
  move: "Snap the city from the top",
  shirt: "#e63946",
  still: 1.5,
  preview: {
    floorRow: 96,
    heroDepth: 0.85,
    layers: [
      {
        name: "sky",
        depth: 0,
        draw(g) {
          bands(g, ["#6ec6ff", "#8ed3ff", "#ade0ff", "#cdebff", "#e6f5ff"], 0, H);
          const r = R(9);
          for (let i = 0; i < 4; i++) {
            const cx = r() * W, cy = 6 + r() * 24;
            rect(g, cx, cy, 13, 3, "#ffffff"); rect(g, cx + 3, cy - 2, 7, 2, "#ffffff");
          }
        },
      },
      {
        name: "far",
        depth: 0.3,
        draw(g) {
          // the strait, the long bridge, and the city's towers far below
          bands(g, ["#4aa3d8", "#3b92c6", "#2f80b2"], 58, 80);
          rect(g, 0, 64, W, 1, "#e8e8e8");
          for (let x = 2; x < W; x += 10) rect(g, x, 64, 1, 3, "#c8c8c8");
          rect(g, 44, 56, 1, 8, "#e8e8e8"); rect(g, 52, 56, 1, 8, "#e8e8e8");
          const r = R(3);
          for (let i = 0; i < 14; i++) {
            const bx = 2 + i * 6, bh = 6 + Math.floor(r() * 14);
            rect(g, bx, 80 - bh, 5, bh, i % 3 ? "#d6dde6" : "#b8c4d2");
            rect(g, bx + 1, 80 - bh + 2, 1, 1, "#ffffff");
          }
          rect(g, 0, 80, W, 4, "#6b9a6a");
        },
      },
      {
        name: "mid",
        depth: 0.6,
        draw(g, t) {
          // jungle slope and the red funicular train on its track
          for (let x = 0; x < W; x += 3) rect(g, x, 82 + Math.round(Math.sin(x / 7) * 2), 3, 20, x % 2 ? "#2f6b3f" : "#3f8f4f");
          for (let y = 30; y < 100; y += 2) rect(g, 10 + Math.round((y - 30) * 0.35), y, 2, 2, "#6b5a4a");
          const ty = trainY(t);
          const tx = 8 + Math.round((ty - 30) * 0.35);
          rect(g, tx - 2, ty, 9, 6, "#d62828"); rect(g, tx - 1, ty + 1, 7, 2, "#cdeeff");
          rect(g, tx - 2, ty + 6, 9, 1, "#23212b");
        },
      },
      {
        name: "ground",
        depth: 1,
        draw(g) {
          // the lookout deck and its railing
          bands(g, ["#b08960", "#a07a52", "#8f6c47"], 96, H);
          for (let x = 0; x < W; x += 8) rect(g, x, 96, 1, H - 96, "#7a5a3a");
          rect(g, 0, 86, W, 2, "#5b4636");
          for (let x = 2; x < W; x += 9) rect(g, x, 86, 2, 10, "#5b4636");
        },
      },
    ],
    heroAt: () => ({ x: 40, y: 64 }),
    drawHero(g, t, face, shirt) {
      hero(g, 40, 64, "camera", t, shirt, face);
    },
  },
  photoPrompt:
    "Wide shot from behind the railing at the top of Penang Hill, George Town, Penang. They hold up a camera to snap the view, the whole city, the long bridge and the blue strait spread out far below them, a red funicular train climbing the jungle slope beside them.",
  videoPrompt:
    "They step off the red funicular train at the top of Penang Hill, George Town, Penang, walk to the lookout railing and raise a camera to snap the city far below. The camera orbits around them to reveal the skyline, the long bridge and the strait, then they turn and take a photo straight into the lens. Wind, birdsong and a train bell.",
};
