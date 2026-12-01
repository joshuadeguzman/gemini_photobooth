import { R, bands, rect } from "@/lib/pixel";
import { hero } from "@/lib/hero";
import type { SceneDef } from "./types";

const W = 90, H = 120;
const at = (t: number) => ({ x: 44 + Math.sin(t * 0.9) * 16, y: 86 + Math.sin(t * 1.8) * 2 });

export const pasonanca: SceneDef = {
  id: "pasonanca",
  event: "zamboanga",
  name: "Pasonanca Park",
  move: "Splash in the park pools",
  shirt: "#ef476f",
  still: 1.7,
  preview: {
    floorRow: 80,
    heroDepth: 0.85,
    layers: [
      {
        name: "sky",
        depth: 0,
        draw(g) {
          bands(g, ["#8fd3ff", "#a9ddff", "#c4e8ff", "#dff2ff"], 0, 50);
          rect(g, 0, 50, W, H - 50, "#4f8f5a");
        },
      },
      {
        name: "far",
        depth: 0.3,
        draw(g) {
          // green hills and the big tree with the famous tree house
          for (let x = 0; x < W; x += 2) rect(g, x, 46 + Math.round(Math.sin(x / 10) * 3), 2, 30, "#4f8f5a");
          rect(g, 52, 30, 4, 40, "#6b4a2a");
          rect(g, 38, 14, 32, 18, "#2f7a3a"); rect(g, 42, 10, 24, 6, "#3c8f45"); rect(g, 34, 22, 40, 8, "#3c8f45");
          rect(g, 46, 32, 16, 2, "#7a5a3a");
          rect(g, 48, 25, 12, 7, "#c89a6a"); rect(g, 47, 23, 14, 2, "#8a3b2a"); rect(g, 52, 27, 3, 3, "#3a2a2a");
          rect(g, 58, 34, 1, 12, "#7a5a3a"); for (let y = 35; y < 46; y += 3) rect(g, 57, y, 3, 1, "#7a5a3a");
        },
      },
      {
        name: "mid",
        depth: 0.6,
        draw(g, t) {
          // big shady trees framing the pool
          const r = R(10);
          for (const tx of [0, 76]) {
            rect(g, tx + 6, 40, 5, 34, "#5b4030");
            for (let i = 0; i < 14; i++) rect(g, tx + r() * 16 - 2, 18 + r() * 26, 8, 6, i % 2 ? "#2a6b33" : "#357f3e");
          }
          // pool edge tiles
          rect(g, 0, 74, W, 6, "#e8e4da");
          for (let x = 0; x < W; x += 4) rect(g, x, 74, 1, 6, "#cfcabd");
          // sunlight through the leaves
          for (let i = 0; i < 6; i++) if ((Math.floor(t * 2) + i) % 3) rect(g, 10 + i * 13, 60 + (i % 2) * 6, 2, 2, "#fff6c0");
        },
      },
      {
        name: "ground",
        depth: 1,
        draw(g, t) {
          // the clear blue pool
          bands(g, ["#5fd0f5", "#4cc3ee", "#3ab5e6", "#2ba6dc", "#2297d0"], 80, H);
          for (let i = 0; i < 16; i++) {
            const y = 84 + (i % 8) * 4, dx = (((i * 19 + t * (i % 2 ? 6 : -6)) % 110) + 110) % 110 - 10;
            rect(g, dx, y, 7, 1, "#bff0ff");
          }
          for (let x = 4; x < W; x += 10) rect(g, x, 112, 6, 1, "#1f86bb");
        },
      },
      {
        name: "front",
        depth: 1.15,
        draw(g, t) {
          // splash drops near the swimmer's path
          const r = R(31);
          for (let i = 0; i < 10; i++) {
            const x = 10 + r() * 70, y = 84 + ((r() * 30 + t * 14) % 24);
            if ((i + Math.floor(t * 6)) % 3) rect(g, x, y, 1, 1, "#e9fbff");
          }
        },
      },
    ],
    heroAt: at,
    drawHero(g, t, face, shirt) {
      const p = at(t);
      hero(g, p.x, p.y, "swim", t, shirt, face);
      rect(g, Math.round(p.x) - 26, Math.round(p.y) + 14, 42, 1, "#e9fbff");
    },
  },
  photoPrompt:
    "Wide shot from the edge of a public swimming pool in Pasonanca Park, in the green hills of Zamboanga City. They are splashing and laughing in the clear blue water, big shady trees around the pool and the park's famous tree house up in the branches behind them, dappled sunlight on the water.",
  videoPrompt:
    "The camera skims low over the clear blue pool in Pasonanca Park, Zamboanga City, pushing in as they swim toward the lens. They surface with a big splash, shake the water off and wave, big shady trees and the famous tree house in the branches behind them. Splashing water, birdsong and leaves in the breeze.",
};
