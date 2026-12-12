import { R, bands, rect, type G } from "@/lib/pixel";
import { hero } from "@/lib/hero";
import type { SceneDef } from "./types";

const W = 90, H = 120;
const rideX = (t: number) => W + 10 - ((t * 14) % 140);

/** The trishaw: a passenger seat in front, its canopy, and the rider's wheel behind. */
function trishawFront(g: G, x: number, t: number): void {
  x = Math.round(x);
  const spin = Math.floor(t * 8) % 2;
  rect(g, x - 2, 88, 22, 6, "#d62828");
  rect(g, x - 2, 88, 22, 1, "#ffd166");
  rect(g, x - 3, 70, 2, 18, "#3a2a2a");
  rect(g, x - 3, 68, 24, 3, "#2a9d8f");
  for (const wx of [x - 2, x + 14]) {
    rect(g, wx, 94, 7, 1, "#23212b"); rect(g, wx, 101, 7, 1, "#23212b");
    rect(g, wx - 1, 95, 1, 6, "#23212b"); rect(g, wx + 7, 95, 1, 6, "#23212b");
    rect(g, wx + 3, 95 + spin * 2, 1, 3, "#9a9a9a");
  }
  rect(g, x + 22, 90, 10, 1, "#3a2a2a");
  rect(g, x + 30, 80, 1, 12, "#3a2a2a");
  rect(g, x + 27, 94, 7, 1, "#23212b"); rect(g, x + 27, 101, 7, 1, "#23212b");
  rect(g, x + 26, 95, 1, 6, "#23212b"); rect(g, x + 34, 95, 1, 6, "#23212b");
  // flowers tied to the canopy
  for (let k = 0; k < 4; k++) rect(g, x + k * 5, 66, 2, 2, ["#ef476f", "#ffd166", "#ffffff", "#9b5de5"][k]!);
}

export const trishaw: SceneDef = {
  id: "trishaw",
  event: "georgetown",
  name: "Heritage Trishaw",
  move: "Ride a trishaw through old town",
  shirt: "#9b5de5",
  still: 2.2,
  preview: {
    floorRow: 98,
    heroDepth: 0.88,
    layers: [
      {
        name: "sky",
        depth: 0,
        draw(g) {
          bands(g, ["#7cc8ff", "#98d4ff", "#b5e0ff", "#d2ecff"], 0, H);
          for (let y = -5; y <= 5; y++) {
            const w = Math.round(Math.sqrt(25 - y * y));
            rect(g, 16 - w, 14 + y, w * 2, 1, "#fff6c0");
          }
        },
      },
      {
        name: "far",
        depth: 0.3,
        draw(g) {
          // the white clock tower and colonial buildings by the fort
          rect(g, 0, 50, W, 48, "#f1ece0");
          for (let x = 2; x < W; x += 7) rect(g, x, 56, 3, 10, "#b9b19e");
          for (let x = 2; x < W; x += 7) rect(g, x, 72, 3, 10, "#b9b19e");
          rect(g, 0, 48, W, 2, "#d4c9b0");
          rect(g, 58, 18, 12, 32, "#fbf7ec");
          rect(g, 60, 26, 8, 8, "#ffffff"); rect(g, 63, 27, 2, 4, "#23212b"); rect(g, 63, 30, 4, 1, "#23212b");
          rect(g, 59, 12, 10, 6, "#f4e3c1"); rect(g, 62, 6, 4, 6, "#e6c84f");
          rect(g, 56, 40, 16, 2, "#d4c9b0");
        },
      },
      {
        name: "mid",
        depth: 0.6,
        draw(g, t) {
          // rain trees along the road, their leaves shimmering
          const r = R(31);
          for (let i = 0; i < 3; i++) {
            const tx = 6 + i * 34;
            rect(g, tx + 6, 64, 3, 32, "#6b4a2a");
            for (let k = 0; k < 14; k++) {
              const lx = tx + r() * 18 - 2, ly = 48 + r() * 18;
              rect(g, lx, ly + Math.round(Math.sin(t * 2 + k) * 0.6), 6, 4, k % 2 ? "#3f8f4f" : "#2f6b3f");
            }
          }
        },
      },
      {
        name: "ground",
        depth: 1,
        draw(g) {
          bands(g, ["#8d8d8d", "#7e7e7e", "#707070"], 98, H);
          rect(g, 0, 98, W, 2, "#c9c2b5");
          for (let x = 0; x < W; x += 12) rect(g, x, 110, 6, 1, "#f2f2f2");
        },
      },
    ],
    heroAt: (t) => ({ x: rideX(t) + 2, y: 60 }),
    drawHero(g, t, face, shirt) {
      const x = rideX(t);
      hero(g, x + 2, 60, "dance", t, shirt, face);
      trishawFront(g, x, t);
    },
  },
  photoPrompt:
    "Wide shot from the kerb in George Town, Penang. They ride in the front seat of a flower-decked trishaw, waving at the lens, the white clock tower and old colonial buildings near Fort Cornwallis behind them, rain trees shading the road.",
  videoPrompt:
    "A tracking shot keeps pace beside their trishaw as it rolls through the old town of George Town, Penang. They wave from the flower-decked seat, past the white clock tower and colonial buildings near Fort Cornwallis, then lean out and wave at the camera. Pedals creaking, a bicycle bell and city traffic.",
};
