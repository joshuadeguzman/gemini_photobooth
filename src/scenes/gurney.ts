import { R, bands, rect, type G } from "@/lib/pixel";
import { hero } from "@/lib/hero";
import type { SceneDef } from "./types";

const W = 90, H = 120;

/** A hawker stall: a lit roof, a menu board with no words, and a pot of steam. */
function stall(g: G, x: number, roof: string, t: number, seed: number): void {
  rect(g, x, 56, 22, 3, roof);
  rect(g, x, 59, 22, 1, "#fff6c0");
  rect(g, x + 1, 60, 1, 28, "#3a2a2a"); rect(g, x + 20, 60, 1, 28, "#3a2a2a");
  rect(g, x + 3, 62, 16, 6, "#fffaf0");
  for (let k = 0; k < 3; k++) rect(g, x + 5 + k * 5, 64, 3, 2, ["#ef476f", "#ffd166", "#06d6a0"][(k + seed) % 3]!);
  rect(g, x, 78, 22, 10, "#c9c2b5");
  rect(g, x + 4, 74, 6, 4, "#5b5b5b");
  const s = Math.floor(t * 3 + seed) % 3;
  rect(g, x + 5 + s, 68 - s, 2, 3, "#eeeeee");
}

export const gurney: SceneDef = {
  id: "gurney",
  event: "georgetown",
  name: "Gurney Drive",
  move: "Flip noodles in a fiery wok",
  shirt: "#3a86ff",
  still: 1.1,
  preview: {
    floorRow: 96,
    heroDepth: 0.85,
    layers: [
      {
        name: "sky",
        depth: 0,
        draw(g) {
          bands(g, ["#141a3a", "#1f2550", "#2c3166", "#3f3f7a"], 0, H);
          const r = R(14);
          for (let i = 0; i < 18; i++) rect(g, r() * W, r() * 40, 1, 1, "#c9d4ff");
        },
      },
      {
        name: "far",
        depth: 0.3,
        draw(g) {
          // seafront towers with lit windows
          const r = R(5);
          for (let i = 0; i < 8; i++) {
            const bx = i * 12, bh = 30 + Math.floor(r() * 24);
            rect(g, bx, 60 - bh, 10, bh, "#2a2f4a");
            for (let y = 60 - bh + 3; y < 58; y += 4) for (let x = bx + 2; x < bx + 9; x += 3) if (r() > 0.4) rect(g, x, y, 1, 2, "#ffe08a");
          }
          rect(g, 0, 60, W, 60, "#2a2f4a");
        },
      },
      {
        name: "mid",
        depth: 0.6,
        draw(g, t) {
          // the hawker stalls and the string bulbs over them
          stall(g, -2, "#d62828", t, 0);
          stall(g, 34, "#f77f00", t, 1);
          stall(g, 70, "#2a9d8f", t, 2);
          for (let k = 0; k < W; k += 6) {
            const y = 50 + Math.round(Math.sin((k / W) * Math.PI) * 3);
            rect(g, k, y, 6, 1, "#3a2a2a");
            rect(g, k + 2, y + 1, 2, 2, (Math.floor(t * 3) + k) % 3 ? "#ffe08a" : "#fff6c0");
          }
        },
      },
      {
        name: "ground",
        depth: 1,
        draw(g) {
          bands(g, ["#4a4a55", "#40404a", "#36363f"], 96, H);
          const r = R(22);
          for (let i = 0; i < 20; i++) rect(g, r() * W, 98 + r() * 22, 1, 1, "#2b2b33");
          g.fillStyle = "rgba(255,170,80,.12)";
          g.fillRect(0, 96, W, 24);
        },
      },
      {
        name: "front",
        depth: 1.1,
        draw(g, t) {
          // the hero's wok, its flames and the noodles flying out
          rect(g, 26, 94, 38, 4, "#5b5b5b");
          rect(g, 30, 98, 30, 2, "#3a3a3a");
          const f = Math.floor(t * 10) % 3;
          for (let k = 0; k < 6; k++) rect(g, 32 + k * 5, 100 - f - (k % 2) * 2, 3, 3 + f, k % 2 ? "#ffb347" : "#ff6b35");
          const lift = Math.abs(Math.sin(t * 3)) * 12;
          for (let k = 0; k < 7; k++) rect(g, 34 + k * 3, 92 - Math.round(lift * (1 - Math.abs(k - 3) / 4)), 2, 1, k % 2 ? "#e9b44c" : "#c98b2b");
        },
      },
    ],
    heroAt: () => ({ x: 38, y: 60 }),
    drawHero(g, t, face, shirt) {
      hero(g, 38, 60, "dance", t, shirt, face);
    },
  },
  photoPrompt:
    "Eye-level shot across a hawker stall counter at Gurney Drive in George Town, Penang, at night. They toss char kway teow high out of a flaming wok, noodles flying, glowing stall lights and the seafront behind them.",
  videoPrompt:
    "A slow dolly-in toward them at a busy hawker stall on Gurney Drive in George Town, Penang, at night. They toss char kway teow out of a flaming wok, the fire flares up, and they catch the noodles back in the pan and grin at the camera. Sizzling wok, clanging spatula and a lively night market crowd.",
};
