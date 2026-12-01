import { R, bands, rect, type G } from "@/lib/pixel";
import { hero } from "@/lib/hero";
import type { SceneDef } from "./types";

const W = 90, H = 120;
const STRIPES = ["#ef476f", "#ffd166", "#06d6a0", "#118ab2", "#f78c6b", "#9b5de5"];
const jumpY = (t: number) => 66 - Math.abs(Math.sin(t * 3)) * 12;

function sailboat(g: G, x: number, y: number, h: number, seed: number): void {
  x = Math.round(x);
  const w = Math.round(h * 0.6);
  rect(g, x, y - h - 2, 1, h + 2, "#3a2a2a");
  for (let i = 0; i < w; i++) rect(g, x + 1 + i, y - h + Math.floor(i / 3), 1, h - Math.floor(i / 3), STRIPES[(i + seed) % STRIPES.length]!);
  rect(g, x - 3, y, w + 7, 2, "#3a2a2a");
}

export const paseo: SceneDef = {
  id: "paseo",
  event: "zamboanga",
  name: "Paseo del Mar",
  move: "Jump at the sunset boardwalk",
  shirt: "#06d6a0",
  still: 0.52,
  preview: {
    floorRow: 100,
    heroDepth: 0.9,
    layers: [
      {
        name: "sky",
        depth: 0,
        draw(g) {
          bands(g, ["#4b2c6b", "#7a3b7d", "#b24a7d", "#e2617a", "#f7896b", "#ffb36b", "#ffd27a"], 0, 64);
          for (let y = -9; y <= 0; y++) {
            const w = Math.round(Math.sqrt(81 - y * y));
            rect(g, 45 - w, 64 + y, w * 2, 1, "#fff0b0");
          }
          bands(g, ["#d96a6a", "#b85a72", "#8c4a72", "#5e3a68"], 64, H);
          rect(g, 0, 64, W, 1, "#ffd27a");
        },
      },
      {
        name: "far",
        depth: 0.3,
        draw(g, t) {
          // the sun's path on the water, and vintas sailing past
          for (let i = 0; i < 8; i++) rect(g, 40 + ((i * 7) % 11) - 2, 66 + i * 3, 8 - (i % 3) * 2, 1, "#ffd27a");
          for (let k = 0; k < 3; k++) sailboat(g, ((k * 37 + t * 5) % 125) - 15, 72 + k * 3, 9 + k * 2, k);
        },
      },
      {
        name: "mid",
        depth: 0.6,
        draw(g, t) {
          // railing posts with string lights between them
          for (let px = 2; px < W; px += 20) rect(g, px, 70, 2, 30, "#3a2a2a");
          for (let s = 0; s < 4; s++) {
            for (let k = 0; k < 20; k++) {
              const x = 2 + s * 20 + k, y = 72 + Math.round(Math.sin((k / 20) * Math.PI) * 5);
              rect(g, x, y, 1, 1, "#3a2a2a");
              if (k % 4 === 2) rect(g, x, y + 1, 1, 2, (Math.floor(t * 3) + k + s) % 3 ? "#ffe08a" : "#fff6c0");
            }
          }
          rect(g, 0, 90, W, 2, "#5b3a2a"); rect(g, 0, 95, W, 1, "#5b3a2a");
          for (let x = 0; x < W; x += 5) rect(g, x, 90, 1, 10, "#5b3a2a");
        },
      },
      {
        name: "ground",
        depth: 1,
        draw(g) {
          // the boardwalk planks
          const planks = ["#a8744f", "#9a6a47", "#b07c55", "#94643f"];
          for (let i = 0; i < 5; i++) {
            rect(g, 0, 100 + i * 4, W, 4, planks[i % 4]!);
            rect(g, 0, 100 + i * 4, W, 1, "#c8936a");
          }
          const r = R(3);
          for (let i = 0; i < 14; i++) rect(g, r() * W, 101 + r() * 18, 1, 1, "#6b4a2f");
          g.fillStyle = "rgba(255,170,110,.18)";
          g.fillRect(0, 100, W, 20);
        },
      },
    ],
    heroAt: (t) => ({ x: 38, y: jumpY(t) }),
    drawHero(g, t, face, shirt) {
      hero(g, 38, jumpY(t), "jump", t, shirt, face);
    },
  },
  photoPrompt:
    "Low-angle shot from the boardwalk at Paseo del Mar in Zamboanga City at sunset. They are frozen mid-air in a big jump, arms wide, an orange and pink sky behind them, vintas with striped sails on the water and string lights glowing along the railing.",
  videoPrompt:
    "They run along the seaside boardwalk of Paseo del Mar in Zamboanga City at sunset and leap into a big jump. A crane shot rises with them as they jump, revealing the sea with vintas sailing past and the sun touching the horizon, then they land and laugh as the string lights flicker on. Waves, gulls and a gentle sea breeze.",
};
