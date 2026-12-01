import { R, bands, rect, text, textW } from "@/lib/pixel";
import { hero } from "@/lib/hero";
import type { SceneDef } from "./types";

const W = 90, H = 120;

function dateStamp(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `'${p(d.getFullYear() % 100)} ${p(d.getMonth() + 1)} ${p(d.getDate())}`;
}

export const shrine: SceneDef = {
  id: "shrine",
  event: "cebu",
  name: "Lapu-Lapu Shrine",
  move: "Hero pose with a film camera",
  shirt: "#3a86ff",
  still: 0.6,
  preview: {
    floorRow: 80,
    heroDepth: 0.85,
    layers: [
      {
        name: "sky",
        depth: 0,
        draw(g) {
          bands(g, ["#ffe3b3", "#ffd29a", "#ffc184", "#ffb070", "#ff9f62"], 0, 72);
          rect(g, 0, 72, W, 48, "#ff9f62");
          for (let y = -6; y <= 6; y++) {
            const w = Math.round(Math.sqrt(36 - y * y));
            rect(g, 68 - w, 20 + y, w * 2, 1, "#fff1c4");
          }
        },
      },
      {
        name: "far",
        depth: 0.3,
        draw(g) {
          rect(g, 0, 72, W, 8, "#7fb7c9");
          for (const px of [6, 80]) {
            rect(g, px, 48, 2, 32, "#7a5a3a");
            rect(g, px - 6, 46, 14, 3, "#3a7d44"); rect(g, px - 4, 43, 10, 3, "#55a630");
            rect(g, px - 7, 49, 5, 2, "#3a7d44"); rect(g, px + 3, 49, 6, 2, "#3a7d44");
          }
        },
      },
      {
        name: "mid",
        depth: 0.6,
        draw(g) {
          // the statue on its pedestal (a simple silhouette)
          rect(g, 37, 64, 16, 18, "#cfc2a8"); rect(g, 34, 82, 22, 4, "#bfae90");
          rect(g, 42, 42, 6, 22, "#5b4636"); rect(g, 43, 37, 4, 5, "#5b4636");
          rect(g, 48, 30, 2, 14, "#5b4636"); rect(g, 48, 26, 1, 5, "#8a7a66"); rect(g, 38, 47, 4, 9, "#4a382b");
        },
      },
      {
        name: "ground",
        depth: 1,
        draw(g) {
          rect(g, 0, 80, W, 40, "#e9d3ae");
          for (let y = 84; y < H; y += 6) rect(g, 0, y, W, 1, "#dcc298");
        },
      },
    ],
    heroAt: () => ({ x: 62, y: 70 }),
    drawHero(g, t, face, shirt) {
      hero(g, 62, 70, "camera", t, shirt, face);
    },
    overlay(g, t) {
      // 35mm look: light leak, grain and an orange date stamp
      g.fillStyle = "rgba(255,110,50,.16)"; g.fillRect(0, 0, 10, H);
      g.fillStyle = "rgba(255,150,80,.08)"; g.fillRect(10, 0, 8, H);
      const r = R(Math.floor(t * 12));
      for (let i = 0; i < 130; i++) rect(g, r() * W, r() * H, 1, 1, "rgba(60,40,20,.13)");
      const s = dateStamp();
      text(g, s, W - textW(s, 1) - 4, H - 9, 1, "#ff8a1f");
    },
  },
  photoPrompt:
    "Low-angle shot at the Lapu-Lapu Shrine in Mactan, Cebu, the bronze statue towering behind them against a warm sky. They copy the statue's heroic pose with one arm raised while holding a vintage film camera. Shot on 35mm film: warm colors, soft grain, a light leak on the left edge and an orange date stamp in the corner.",
  videoPrompt:
    "Slow push-in from a low angle at the Lapu-Lapu Shrine in Mactan, Cebu, the statue towering behind them. They copy the statue's heroic pose, then raise a vintage film camera to their eye, and the shot cuts to their viewfinder framing the statue as the shutter clicks. Warm 35mm film look, soft grain, shutter click sound.",
};
