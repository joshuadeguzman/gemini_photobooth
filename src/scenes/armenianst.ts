import { R, bands, rect, type G } from "@/lib/pixel";
import { hero } from "@/lib/hero";
import type { SceneDef } from "./types";

const W = 90, H = 120;
const rideX = (t: number) => ((t * 18) % 130) - 25;

/** A two-storey heritage shophouse: tiled roof, shuttered windows, an arched five-foot way. */
function shophouse(g: G, x: number, w: number, wall: string, top: number, base: number): void {
  rect(g, x, top, w, base - top, wall);
  rect(g, x - 1, top - 3, w + 2, 3, "#b5523b");
  rect(g, x - 1, top - 1, w + 2, 1, "#8a3a2a");
  const win = Math.max(2, Math.floor(w / 7));
  for (let i = 0; i < win; i++) {
    const wx = x + 2 + i * Math.floor((w - 4) / win);
    rect(g, wx, top + 4, 4, 7, "#2f5d50");
    rect(g, wx + 1, top + 5, 2, 5, "#4f8a74");
  }
  rect(g, x, top + 14, w, 1, "#ffffff");
  for (let i = 0; i < win; i++) {
    const ax = x + 2 + i * Math.floor((w - 4) / win);
    rect(g, ax, top + 18, 5, base - top - 18, "#5b4636");
    rect(g, ax + 1, top + 17, 3, 1, "#5b4636");
  }
}

/** A bicycle with its rider's wheels turning. */
function bicycle(g: G, x: number, y: number, t: number): void {
  x = Math.round(x);
  const spin = Math.floor(t * 10) % 2;
  for (const wx of [x - 3, x + 11]) {
    rect(g, wx, y, 7, 1, "#23212b"); rect(g, wx, y + 6, 7, 1, "#23212b");
    rect(g, wx - 1, y + 1, 1, 5, "#23212b"); rect(g, wx + 7, y + 1, 1, 5, "#23212b");
    rect(g, wx + 3, y + 1 + spin * 2, 1, 3, "#9a9a9a");
  }
  rect(g, x + 1, y + 2, 12, 1, "#e63946");
  rect(g, x + 6, y - 2, 1, 5, "#e63946");
  rect(g, x + 13, y - 4, 1, 6, "#e63946");
  rect(g, x + 12, y - 5, 4, 1, "#23212b");
  rect(g, x + 4, y - 3, 5, 1, "#23212b");
}

export const armenianst: SceneDef = {
  id: "armenianst",
  event: "georgetown",
  name: "Armenian Street",
  move: "Cycle past the street murals",
  shirt: "#ffd166",
  still: 1.4,
  preview: {
    floorRow: 92,
    heroDepth: 0.85,
    layers: [
      {
        name: "sky",
        depth: 0,
        draw(g) {
          bands(g, ["#8fd3ff", "#a9ddff", "#c4e8ff", "#ddf2ff"], 0, H);
          const r = R(4);
          for (let i = 0; i < 3; i++) {
            const cx = r() * W, cy = 6 + r() * 20;
            rect(g, cx, cy, 14, 3, "#ffffff"); rect(g, cx + 4, cy - 2, 6, 2, "#ffffff");
          }
        },
      },
      {
        name: "far",
        depth: 0.3,
        draw(g) {
          // the far end of the street: more shophouses in pastel colours
          const walls = ["#f4d58d", "#a8dadc", "#f6bd9b", "#cdb4db", "#b7e4c7"];
          for (let i = 0; i < 6; i++) shophouse(g, i * 16 - 4, 15, walls[i % walls.length]!, 48, 92);
        },
      },
      {
        name: "mid",
        depth: 0.6,
        draw(g, t) {
          // the mural wall: two painted kids and a big painted bird
          rect(g, 4, 40, 54, 52, "#e9dcc4");
          rect(g, 4, 38, 54, 2, "#b5523b");
          const r = R(8);
          for (let i = 0; i < 30; i++) rect(g, 4 + r() * 54, 40 + r() * 52, 2, 1, "#d8c8ac");
          rect(g, 12, 60, 6, 12, "#3a86ff"); rect(g, 13, 54, 5, 6, "#c08a5c"); rect(g, 13, 53, 5, 2, "#23212b");
          rect(g, 22, 62, 6, 10, "#ef476f"); rect(g, 23, 56, 5, 6, "#c08a5c"); rect(g, 23, 55, 5, 2, "#23212b");
          rect(g, 11, 72, 18, 1, "#555555"); rect(g, 10, 74, 5, 5, "#555555"); rect(g, 26, 74, 5, 5, "#555555");
          const flap = Math.floor(t * 4) % 2;
          rect(g, 38, 50, 12, 5, "#06d6a0"); rect(g, 49, 49, 4, 3, "#ffd166");
          rect(g, 40, 46 + flap * 4, 6, 4, "#118ab2");
          // a lantern string across the street
          for (let k = 0; k < W; k += 9) {
            const ly = 32 + Math.round(Math.sin((k / W) * Math.PI) * 4);
            rect(g, k, ly, 1, 1, "#23212b");
            rect(g, k - 1, ly + 1, 3, 4, "#e63946"); rect(g, k, ly + 5, 1, 1, "#ffd166");
          }
        },
      },
      {
        name: "ground",
        depth: 1,
        draw(g) {
          // the narrow street, its drain and the kerb
          bands(g, ["#8d8d8d", "#7e7e7e", "#707070"], 92, H);
          rect(g, 0, 92, W, 2, "#c9c2b5");
          for (let x = 0; x < W; x += 10) rect(g, x, 105, 5, 1, "#e8e8e8");
          const r = R(21);
          for (let i = 0; i < 24; i++) rect(g, r() * W, 95 + r() * 24, 1, 1, "#5f5f5f");
        },
      },
    ],
    heroAt: (t) => ({ x: rideX(t), y: 62 }),
    drawHero(g, t, face, shirt) {
      const x = rideX(t);
      bicycle(g, x, 92, t);
      hero(g, x + 1, 62, "jump", t, shirt, face);
    },
  },
  photoPrompt:
    "Low wide-angle shot from street level on Armenian Street in George Town, Penang. They ride an old bicycle past colourful hand-painted street art murals on weathered shophouse walls, arms out wide, red lanterns strung overhead.",
  videoPrompt:
    "A tracking shot rolls alongside them as they cycle down Armenian Street in George Town, Penang, past pastel shophouses and colourful street art murals. They ring the bell, lift both hands off the handlebars and grin at the camera as red lanterns sway overhead. Bicycle bell, chain clicking and a busy street.",
};
