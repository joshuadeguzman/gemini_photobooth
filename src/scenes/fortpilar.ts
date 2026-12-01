import { R, bands, rect } from "@/lib/pixel";
import { hero } from "@/lib/hero";
import type { SceneDef } from "./types";

const W = 90, H = 120;

export const fortpilar: SceneDef = {
  id: "fortpilar",
  event: "zamboanga",
  name: "Fort Pilar",
  move: "Snap the shrine at dusk",
  shirt: "#ffd166",
  still: 1.62,
  preview: {
    floorRow: 98,
    heroDepth: 0.85,
    layers: [
      {
        name: "sky",
        depth: 0,
        draw(g) {
          bands(g, ["#2d2457", "#46306e", "#6c3f82", "#a0528a", "#d9718a", "#f59c7a"], 0, 48);
          rect(g, 0, 48, W, H - 48, "#f59c7a");
          const r = R(21);
          for (let i = 0; i < 10; i++) rect(g, r() * W, r() * 18, 1, 1, "#fff3d6");
        },
      },
      {
        name: "far",
        depth: 0.3,
        draw(g) {
          // the 17th-century coral stone fort wall
          rect(g, 0, 30, W, 68, "#a8906c");
          for (let x = 0; x < W; x += 6) rect(g, x, 26, 4, 4, "#a8906c");
          const r = R(4);
          for (let y = 32; y < 98; y += 4)
            for (let x = (y / 4) % 2 ? 0 : 4; x < W; x += 8) rect(g, x, y, 7, 1, r() > 0.5 ? "#977f5c" : "#b59d78");
          for (let i = 0; i < 30; i++) rect(g, r() * W, 32 + r() * 64, 2, 2, "#8c7552");
        },
      },
      {
        name: "mid",
        depth: 0.55,
        draw(g, t) {
          // the open-air shrine of Our Lady of the Pillar, set into the wall
          rect(g, 32, 34, 26, 48, "#e8dcc4");
          rect(g, 35, 40, 20, 40, "#3a2f4a");
          for (let k = 0; k < 6; k++) rect(g, 45 - (10 - k * 2) / 2 - 0, 34 + k, 10 - k * 2 + 10, 1, "#e8dcc4");
          rect(g, 33, 33, 24, 2, "#d4c3a2");
          const glow = 0.18 + Math.sin(t * 5) * 0.04;
          g.fillStyle = `rgba(255,214,140,${glow})`;
          g.fillRect(35, 40, 20, 40);
          // a small, simple figure in white and blue, with a gold halo
          rect(g, 42, 46, 6, 1, "#ffd56b"); rect(g, 41, 47, 1, 4, "#ffd56b"); rect(g, 48, 47, 1, 4, "#ffd56b");
          rect(g, 43, 48, 4, 4, "#f3e2c8");
          rect(g, 42, 52, 6, 16, "#ffffff"); rect(g, 41, 54, 1, 14, "#3a86ff"); rect(g, 48, 54, 1, 14, "#3a86ff");
          rect(g, 41, 68, 8, 3, "#d4c3a2");
          // flowers at the foot of the shrine
          const fl = ["#ef476f", "#ffd166", "#ffffff", "#f78c6b"];
          for (let i = 0; i < 12; i++) rect(g, 34 + i * 2, 78 + (i % 2), 2, 2, fl[i % 4]!);
          for (let i = 0; i < 12; i++) rect(g, 34 + i * 2, 80, 1, 2, "#3f8f4a");
        },
      },
      {
        name: "ground",
        depth: 1,
        draw(g, t) {
          rect(g, 0, 98, W, 22, "#6f6152");
          for (let x = 0; x < W; x += 8) rect(g, x, 98, 7, 1, "#82735f");
          // rows of candles, each flickering on its own beat
          for (let row = 0; row < 3; row++) {
            for (let i = 0; i < 9; i++) {
              const cx = 30 + i * 4 + (row % 2) * 2, cy = 88 + row * 4;
              rect(g, cx, cy, 2, 4, row === 1 ? "#ef476f" : "#fff3d6");
              const on = (Math.floor(t * 9) + i * 3 + row * 5) % 4;
              rect(g, cx, cy - 2 - (on ? 0 : 1), 2, 2 + (on ? 0 : 1), on === 1 ? "#ffd56b" : "#ff9e3d");
              if (on === 2) rect(g, cx, cy - 4, 1, 1, "#fff6c0");
            }
          }
          g.fillStyle = "rgba(255,180,90,.22)";
          g.fillRect(26, 80, 44, 24);
        },
      },
    ],
    heroAt: () => ({ x: 8, y: 66 }),
    drawHero(g, t, face, shirt) {
      hero(g, 8, 66, "camera", t, shirt, face);
    },
  },
  photoPrompt:
    "Medium shot at dusk beside the open-air shrine of Our Lady of the Pillar on the outer wall of Fort Pilar in Zamboanga City, the 17th-century coral stone wall glowing warm. They stand respectfully to one side, raising a camera to photograph the shrine, rows of lit candles and fresh flowers in front of it, purple and orange sky above.",
  videoPrompt:
    "A slow dolly shot glides along the old stone wall of Fort Pilar in Zamboanga City at dusk toward the candle-lit shrine of Our Lady of the Pillar. They stand quietly to one side, raise a camera and take a photo of the shrine, then lower it and smile softly at the lens as the candles flicker. Soft evening breeze, distant church bells and the shutter click.",
};
