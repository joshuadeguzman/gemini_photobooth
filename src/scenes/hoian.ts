import { R, bands, rect, type G } from "@/lib/pixel";
import { hero } from "@/lib/hero";
import type { SceneDef } from "./types";

const W = 90, H = 120;
const LANTERNS = ["#e63946", "#ffb703", "#fb8500", "#8338ec", "#06d6a0", "#ff006e"];

/** A round silk lantern on a string, swinging a little. */
function lantern(g: G, x: number, y: number, c: string, t: number): void {
  const s = Math.round(Math.sin(t * 2 + x) * 0.8);
  rect(g, x + s, y - 4, 1, 4, "#3a2a2a");
  rect(g, x - 2 + s, y, 5, 6, c);
  rect(g, x - 1 + s, y - 1, 3, 1, c);
  rect(g, x - 1 + s, y + 6, 3, 1, c);
  rect(g, x + s, y + 1, 1, 4, "#fff3c4");
}

export const hoian: SceneDef = {
  id: "hoian",
  event: "danang",
  name: "Hoi An Lanterns",
  move: "Dance under the lanterns",
  shirt: "#2a9d8f",
  still: 1.4,
  preview: {
    floorRow: 98,
    heroDepth: 0.85,
    layers: [
      {
        name: "sky",
        depth: 0,
        draw(g) {
          bands(g, ["#14112b", "#1d1838", "#2a2045", "#382852"], 0, 60);
          bands(g, ["#2a2045", "#21193a", "#18122d"], 60, H);
        },
      },
      {
        name: "far",
        depth: 0.3,
        draw(g, t) {
          // yellow old-town shophouses and the Thu Bon River with floating candles
          for (let x = 0; x < W; x += 15) {
            rect(g, x, 40, 14, 22, "#e9b949");
            rect(g, x - 1, 36, 16, 4, "#7a3b2e");
            rect(g, x + 3, 46, 3, 6, "#ffe9a8"); rect(g, x + 9, 46, 3, 6, "#ffe9a8");
          }
          for (let i = 0; i < 9; i++) {
            const on = (Math.floor(t * 3) + i) % 3 !== 0;
            rect(g, (i * 11 + Math.floor(t * 2)) % W, 66 + (i % 3) * 4, 2, 1, on ? "#ffd27a" : "#e07a3a");
          }
        },
      },
      {
        name: "mid",
        depth: 0.6,
        draw(g, t) {
          // strings of colourful lanterns across the street
          for (let row = 0; row < 3; row++) {
            const y = 10 + row * 16;
            rect(g, 0, y - 4, W, 1, "#3a2a2a");
            for (let i = 0; i < 7; i++) lantern(g, 4 + i * 13 + row * 4, y, LANTERNS[(i + row) % LANTERNS.length]!, t);
          }
        },
      },
      {
        name: "ground",
        depth: 1,
        draw(g) {
          bands(g, ["#7a5a3a", "#6d5034", "#5f452c"], 98, H);
          const r = R(4);
          for (let i = 0; i < 14; i++) rect(g, r() * W, 100 + r() * 18, 4, 1, "#8c6a46");
          g.fillStyle = "rgba(255,160,70,.16)";
          g.fillRect(0, 98, W, 22);
        },
      },
    ],
    heroAt: (t) => ({ x: 38 + Math.sin(t * 1.2) * 8, y: 64 }),
    drawHero(g, t, face, shirt) {
      hero(g, 38 + Math.sin(t * 1.2) * 8, 64, "dance", t, shirt, face);
    },
  },
  photoPrompt:
    "Low-angle shot from the street in the Hoi An Ancient Town, near Da Nang, Vietnam, at night. They dance under strings of glowing silk lanterns in red, yellow and purple, the old yellow shophouses and the Thu Bon River with floating candles behind them.",
  videoPrompt:
    "They dance down a street in the Hoi An Ancient Town, near Da Nang, Vietnam, at night, under strings of glowing silk lanterns. A slow orbit shot circles them as the lanterns sway, the old yellow shophouses and floating candles on the Thu Bon River glowing behind, then they spin and smile at the camera. Soft street music, chatter and lapping water.",
};
