import { R, bands, rect, type G } from "@/lib/pixel";
import { hero } from "@/lib/hero";
import type { SceneDef } from "./types";

const W = 90, H = 120;
const bounce = (t: number) => 62 + Math.round(Math.abs(Math.sin(t * 4)) * -2);

/** A row of red lanterns hanging from a sagging string, swaying with time. */
function lanternRow(g: G, y: number, gap: number, size: number, t: number, phase: number): void {
  for (let k = -gap; k < W + gap; k += gap) {
    const sway = Math.round(Math.sin(t * 2 + k / 10 + phase) * 1);
    const ly = y + Math.round(Math.sin(((k + gap) / (W + gap * 2)) * Math.PI) * 4);
    rect(g, k, ly, gap, 1, "#3a2a2a");
    rect(g, k + sway - Math.floor(size / 2), ly + 2, size, size + 1, "#e63946");
    rect(g, k + sway - Math.floor(size / 2), ly + 2, size, 1, "#ffd166");
    rect(g, k + sway - Math.floor(size / 2), ly + size + 2, size, 1, "#ffd166");
    rect(g, k + sway, ly + size + 3, 1, 2, "#ffd166");
  }
}

export const keklok: SceneDef = {
  id: "keklok",
  event: "georgetown",
  name: "Kek Lok Si Temple",
  move: "Dance under the lanterns",
  shirt: "#ffd166",
  still: 1.2,
  preview: {
    floorRow: 96,
    heroDepth: 0.85,
    layers: [
      {
        name: "sky",
        depth: 0,
        draw(g) {
          bands(g, ["#0f1640", "#1a2160", "#2a2d7a", "#3b3a8c"], 0, H);
          const r = R(11);
          for (let i = 0; i < 28; i++) rect(g, r() * W, r() * 50, 1, 1, r() > 0.7 ? "#fff6c0" : "#c9d4ff");
        },
      },
      {
        name: "far",
        depth: 0.3,
        draw(g, t) {
          // the seven-tier pagoda lit up on the hillside
          for (let x = 0; x < W; x += 2) rect(g, x, 76 + Math.round(Math.sin(x / 10) * 3), 2, 44, "#1f2a3a");
          const tw = Math.floor(t * 2) % 2;
          for (let i = 0; i < 7; i++) {
            const w = 22 - i * 2, y = 72 - i * 6;
            rect(g, 45 - Math.floor(w / 2), y, w, 5, i % 2 ? "#f4e3c1" : "#e9d2a6");
            rect(g, 45 - Math.floor(w / 2) - 2, y - 1, w + 4, 1, "#c0392b");
            for (let k = 0; k < w - 2; k += 3) rect(g, 46 - Math.floor(w / 2) + k, y + 2, 1, 2, (k + i + tw) % 2 ? "#ffd166" : "#ffb347");
          }
          rect(g, 44, 24, 2, 6, "#ffd166");
        },
      },
      {
        name: "mid",
        depth: 0.6,
        draw(g, t) {
          lanternRow(g, 22, 15, 4, t, 0);
          lanternRow(g, 40, 12, 3, t, 1.3);
        },
      },
      {
        name: "ground",
        depth: 1,
        draw(g) {
          // the temple courtyard tiles, warm with lantern light
          bands(g, ["#7a3b2a", "#6b3325", "#5c2c20"], 96, H);
          for (let x = 0; x < W; x += 10) rect(g, x, 96, 1, H - 96, "#4a2219");
          for (let y = 100; y < H; y += 6) rect(g, 0, y, W, 1, "#4a2219");
          g.fillStyle = "rgba(255,120,80,.15)";
          g.fillRect(0, 96, W, 24);
        },
      },
      {
        name: "front",
        depth: 1.15,
        draw(g, t) {
          lanternRow(g, -2, 22, 6, t, 2.1);
        },
      },
    ],
    heroAt: (t) => ({ x: 38, y: bounce(t) }),
    drawHero(g, t, face, shirt) {
      hero(g, 38, bounce(t), "dance", t, shirt, face);
    },
  },
  photoPrompt:
    "Low-angle shot from the courtyard of Kek Lok Si Temple in Air Itam, Penang, at night. They dance with arms raised under hundreds of glowing red lanterns, the tall lit-up pagoda rising on the hillside behind them.",
  videoPrompt:
    "A slow handheld camera moves backward in front of them as they dance through the lantern-lit courtyard of Kek Lok Si Temple in Air Itam, Penang, at night. Rows of red lanterns sway overhead and the tall glowing pagoda rises behind them as they spin and laugh at the lens. Wind chimes, soft drums and a festive crowd.",
};
