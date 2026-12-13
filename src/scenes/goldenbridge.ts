import { R, bands, rect } from "@/lib/pixel";
import { hero } from "@/lib/hero";
import type { SceneDef } from "./types";

const W = 90, H = 120;
const runX = (t: number) => 8 + ((t * 16) % 70);

export const goldenbridge: SceneDef = {
  id: "goldenbridge",
  event: "danang",
  name: "Golden Bridge",
  move: "Run across the giant stone hands",
  shirt: "#e63946",
  still: 1.8,
  preview: {
    floorRow: 96,
    heroDepth: 0.85,
    layers: [
      {
        name: "sky",
        depth: 0,
        draw(g) {
          bands(g, ["#8fc3e8", "#a6d0ee", "#bedcf2", "#d6e8f4", "#e6eff4"], 0, H);
        },
      },
      {
        name: "far",
        depth: 0.3,
        draw(g, t) {
          // misty green peaks of Ba Na Hills, clouds drifting through
          for (let x = 0; x < W; x += 2) {
            rect(g, x, 40 + Math.round(Math.sin(x / 11) * 8 + Math.sin(x / 5) * 2), 2, 80, "#6f9a7a");
            rect(g, x, 58 + Math.round(Math.sin(x / 7 + 1) * 5), 2, 62, "#4f7d5d");
          }
          const off = Math.floor(t * 3) % W;
          for (const [cx, cy] of [[10, 48], [50, 54], [78, 46]] as const) {
            const x = (cx + off) % (W + 20) - 10;
            rect(g, x, cy, 18, 4, "#f4f7f8"); rect(g, x + 4, cy - 2, 10, 2, "#f4f7f8");
          }
        },
      },
      {
        name: "mid",
        depth: 0.6,
        draw(g) {
          // two huge mossy stone hands rising from the forest to hold the bridge
          for (const hx of [8, 62]) {
            rect(g, hx, 84, 20, 36, "#7c7a70");
            rect(g, hx + 2, 84, 16, 3, "#9a978a");
            for (let k = 0; k < 4; k++) rect(g, hx + 1 + k * 5, 76, 4, 10, "#868377");
            const r = R(hx);
            for (let i = 0; i < 10; i++) rect(g, hx + r() * 18, 88 + r() * 30, 3, 2, "#5f7a4f");
          }
          const r = R(3);
          for (let i = 0; i < 14; i++) rect(g, r() * W, 100 + r() * 20, 8, 6, i % 2 ? "#3f6e48" : "#2f5a3a");
        },
      },
      {
        name: "ground",
        depth: 1,
        draw(g) {
          // the golden walkway and its railings
          rect(g, 0, 92, W, 4, "#e6b422");
          rect(g, 0, 96, W, 6, "#c99a17");
          rect(g, 0, 102, W, 2, "#8c6b10");
          rect(g, 0, 84, W, 1, "#f2c94c");
          for (let x = 0; x < W; x += 5) rect(g, x, 84, 1, 8, "#d4a51c");
          for (let x = 2; x < W; x += 15) rect(g, x, 79, 3, 5, "#b06ab3");
        },
      },
    ],
    heroAt: (t) => ({ x: runX(t), y: 60 }),
    drawHero(g, t, face, shirt) {
      hero(g, runX(t), 60, "run", t, shirt, face);
    },
  },
  photoPrompt:
    "Wide shot from the end of the Golden Bridge at Ba Na Hills, Da Nang, Vietnam. They run toward the lens along the golden walkway, the two giant moss-covered stone hands holding the bridge up beside them and misty green mountains behind.",
  videoPrompt:
    "They run along the golden walkway of the Golden Bridge at Ba Na Hills, Da Nang, Vietnam, past the giant moss-covered stone hands that hold it up. A tracking shot runs alongside them as clouds drift through the green mountains, then they stop at the railing, spread their arms and laugh at the camera. Wind, footsteps on the bridge and distant birds.",
};
