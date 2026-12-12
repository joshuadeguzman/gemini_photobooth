import { R, bands, rect, type G } from "@/lib/pixel";
import { hero } from "@/lib/hero";
import type { SceneDef } from "./types";

const W = 90, H = 120;
const jumpY = (t: number) => 64 - Math.abs(Math.sin(t * 2.8)) * 14;

/** A wooden stilt house on the clan jetty, with a zinc roof. */
function stiltHouse(g: G, x: number, w: number, floor: number, wall: string): void {
  rect(g, x, floor - 12, w, 12, wall);
  rect(g, x - 1, floor - 15, w + 2, 3, "#8c8c94");
  rect(g, x + 2, floor - 9, 3, 4, "#ffd27a");
  rect(g, x + w - 5, floor - 9, 3, 4, "#ffd27a");
  for (let k = 1; k < w; k += 4) rect(g, x + k, floor, 1, 7, "#4a3426");
}

export const chewjetty: SceneDef = {
  id: "chewjetty",
  event: "georgetown",
  name: "Chew Jetty",
  move: "Walk the wooden jetty at sunset",
  shirt: "#06d6a0",
  still: 0.56,
  preview: {
    floorRow: 98,
    heroDepth: 0.9,
    layers: [
      {
        name: "sky",
        depth: 0,
        draw(g) {
          bands(g, ["#3c2a5e", "#6b3a78", "#a6487a", "#dc6277", "#f58b6a", "#ffb86b"], 0, 62);
          for (let y = -7; y <= 0; y++) {
            const w = Math.round(Math.sqrt(49 - y * y));
            rect(g, 60 - w, 62 + y, w * 2, 1, "#fff0b0");
          }
          bands(g, ["#c9607a", "#9c4f74", "#6e3f6c", "#45305e"], 62, H);
        },
      },
      {
        name: "far",
        depth: 0.3,
        draw(g) {
          // the mainland hills and the long bridge across the strait
          for (let x = 0; x < W; x += 2) rect(g, x, 56 + Math.round(Math.sin(x / 9) * 2), 2, 6, "#5a3d63");
          rect(g, 0, 60, W, 1, "#2e2140");
          for (let x = 4; x < W; x += 12) rect(g, x, 60, 1, 3, "#2e2140");
          for (let i = 0; i < 7; i++) rect(g, 56 + ((i * 5) % 9), 64 + i * 3, 8 - (i % 3) * 2, 1, "#ffd27a");
        },
      },
      {
        name: "mid",
        depth: 0.6,
        draw(g, t) {
          // stilt houses along the jetty, their lights coming on
          stiltHouse(g, 2, 16, 80, "#b07c55");
          stiltHouse(g, 22, 14, 82, "#9a6a47");
          stiltHouse(g, 66, 18, 80, "#a8744f");
          const on = Math.floor(t * 2) % 2;
          if (on) rect(g, 27, 75, 3, 3, "#fff6c0");
          const r = R(12);
          for (let i = 0; i < 6; i++) rect(g, r() * W, 90 + r() * 6, 5, 1, "#ffcf8a");
        },
      },
      {
        name: "ground",
        depth: 1,
        draw(g) {
          // the jetty's planks, running toward the camera
          const planks = ["#8a5a3a", "#7a4e33", "#94643f", "#6f472e"];
          for (let i = 0; i < 6; i++) {
            rect(g, 0, 98 + i * 4, W, 4, planks[i % 4]!);
            rect(g, 0, 98 + i * 4, W, 1, "#b07c55");
          }
          for (let x = 4; x < W; x += 22) rect(g, x, 92, 2, 8, "#4a3426");
          rect(g, 0, 93, W, 1, "#4a3426");
          g.fillStyle = "rgba(255,150,110,.18)";
          g.fillRect(0, 98, W, 22);
        },
      },
    ],
    heroAt: (t) => ({ x: 38, y: jumpY(t) }),
    drawHero(g, t, face, shirt) {
      hero(g, 38, jumpY(t), "jump", t, shirt, face);
    },
  },
  photoPrompt:
    "Low-angle shot from the wooden planks of Chew Jetty in George Town, Penang, at sunset. They are frozen mid-air in a big jump, arms wide, the old stilt houses of the clan jetty on both sides and the sea glowing orange behind them.",
  videoPrompt:
    "They run down the wooden planks of Chew Jetty in George Town, Penang, at sunset and leap into a big jump. A crane shot rises with them, revealing the stilt houses of the clan jetty and the sea glowing orange, then they land and laugh at the camera as house lights flicker on. Creaking planks, lapping water and distant boats.",
};
