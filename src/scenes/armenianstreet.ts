import { rect, type G } from "@/lib/pixel";
import { hero } from "@/lib/hero";
import type { SceneDef } from "./types";

const W = 90, H = 120;

function bicycle(g: G, x: number, y: number): void {
  // Wheels
  for (let dy = -4; dy <= 4; dy++) {
    for (let dx = -4; dx <= 4; dx++) {
      const d2 = dx * dx + dy * dy;
      if (d2 >= 9 && d2 <= 16) {
        rect(g, x - 7 + dx, y + 16 + dy, 1, 1, "#222222");
        rect(g, x + 7 + dx, y + 16 + dy, 1, 1, "#222222");
      }
    }
  }
  // Bicycle frame and handlebars
  rect(g, x - 7, y + 16, 14, 1, "#c0392b");
  rect(g, x - 2, y + 11, 2, 6, "#c0392b");
  rect(g, x + 4, y + 10, 1, 7, "#c0392b");
  rect(g, x + 3, y + 9, 4, 1, "#333333");
}

export const armenianstreet: SceneDef = {
  id: "armenianst",
  event: "georgetown",
  name: "Armenian Street",
  move: "Ride a bicycle past the murals",
  shirt: "#ffb703",
  still: 0.5,
  preview: {
    floorRow: 98,
    heroDepth: 0.85,
    layers: [
      {
        name: "sky",
        depth: 0,
        draw(g) {
          rect(g, 0, 0, W, 50, "#87ceeb");
          rect(g, 0, 50, W, 70, "#dfd2bf");
        },
      },
      {
        name: "far",
        depth: 0.25,
        draw(g) {
          // Heritage shophouse roofs and facades
          rect(g, 0, 32, W, 8, "#b2533e");
          rect(g, 4, 40, 22, 28, "#e8d8b8");
          rect(g, 32, 40, 26, 28, "#d1c2a5");
          rect(g, 64, 40, 24, 28, "#ded3bd");
          // Windows with green timber shutters
          rect(g, 8, 46, 6, 8, "#2d6a4f");
          rect(g, 16, 46, 6, 8, "#2d6a4f");
          rect(g, 38, 46, 6, 8, "#40916c");
          rect(g, 48, 46, 6, 8, "#40916c");
          rect(g, 72, 46, 6, 8, "#2d6a4f");
        },
      },
      {
        name: "mid",
        depth: 0.6,
        draw(g) {
          // Heritage wall with iconic street mural
          rect(g, 12, 66, 24, 24, "#c7b299");
          rect(g, 14, 68, 6, 7, "#3a2d28"); // mural figure 1
          rect(g, 22, 70, 5, 6, "#3a2d28"); // mural figure 2
          rect(g, 14, 76, 14, 2, "#4a3c31"); // painted bicycle frame
          // Hanging red paper lanterns under five-foot way
          rect(g, 6, 66, 4, 5, "#d90429");
          rect(g, 54, 66, 4, 5, "#d90429");
          rect(g, 80, 66, 4, 5, "#d90429");
        },
      },
      {
        name: "ground",
        depth: 1,
        draw(g) {
          // Paved heritage street and five-foot way curb
          rect(g, 0, 96, W, 3, "#b0a390");
          rect(g, 0, 99, W, 21, "#6c757d");
          for (let x = 0; x < W; x += 12) {
            rect(g, x, 105, 6, 1, "#5a6268");
            rect(g, x + 6, 112, 6, 1, "#5a6268");
          }
        },
      },
    ],
    heroAt: (t) => {
      const bx = ((t * 22) % (W + 28)) - 14;
      return { x: bx, y: 72 };
    },
    drawHero(g, t, face, shirt) {
      const bx = ((t * 22) % (W + 28)) - 14;
      hero(g, bx, 72, "dance", t * 1.5, shirt, face);
      bicycle(g, bx + 6, 78);
    },
  },
  photoPrompt:
    "Medium eye-level shot on Armenian Street in George Town, Penang. They ride a classic vintage bicycle past colorful heritage shophouses and iconic street art murals along the sunlit pedestrian lane.",
  videoPrompt:
    "A tracking side-pan camera moves alongside them as they ride a bicycle down Armenian Street in George Town, Penang, passing famous street murals on textured heritage shophouse walls under warm golden sunlight. Gentle bicycle bell chime, street murmurs, and tropical breeze.",
};
