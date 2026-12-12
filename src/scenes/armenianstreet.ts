import { bands, rect } from "@/lib/pixel";
import { hero } from "@/lib/hero";
import type { SceneDef } from "./types";

const W = 90, H = 120;

export const armenianstreet: SceneDef = {
  id: "armenianstreet",
  event: "georgetown",
  name: "Armenian Street",
  move: "Ride a bicycle past the murals",
  shirt: "#3a86ff",
  still: 0.5,
  preview: {
    floorRow: 96,
    heroDepth: 0.85,
    layers: [
      {
        name: "sky",
        depth: 0,
        draw(g) {
          bands(g, ["#6ec1e4", "#bde0fe", "#e0f2fe"], 0, 50);
        },
      },
      {
        name: "far",
        depth: 0.3,
        draw(g) {
          // Heritage shophouse facades and tiled rooflines
          rect(g, 0, 36, W, 20, "#e9d5a1");
          rect(g, 0, 32, W, 4, "#b05d43");
          for (let x = 4; x < W; x += 14) {
            rect(g, x, 40, 6, 10, "#4a5568");
            rect(g, x + 1, 41, 4, 8, "#78909c");
          }
        },
      },
      {
        name: "mid",
        depth: 0.6,
        draw(g) {
          // Mural wall with antique shutters and street mural outline
          rect(g, 0, 54, W, 42, "#f4ebd0");
          // Weathered plaster accents
          rect(g, 10, 60, 20, 18, "#ded3b8");
          rect(g, 55, 66, 26, 16, "#d8ccaf");
          // Bicycle mural on wall
          rect(g, 16, 74, 8, 8, "#374151");
          rect(g, 18, 70, 4, 4, "#374151");
          // Timber shutters
          rect(g, 70, 58, 6, 12, "#3b6045");
          rect(g, 78, 58, 6, 12, "#3b6045");
        },
      },
      {
        name: "ground",
        depth: 1,
        draw(g) {
          // Cobbled asphalt street and heritage curb
          rect(g, 0, 96, W, 24, "#8d877f");
          rect(g, 0, 96, W, 2, "#b8b0a5");
          for (let x = 6; x < W; x += 12) {
            rect(g, x, 97, 6, 1, "#69635b");
          }
        },
      },
    ],
    heroAt: (t) => ({ x: 35 + Math.sin(t) * 12, y: 72 }),
    drawHero(g, t, face, shirt) {
      const x = 35 + Math.sin(t) * 12;
      hero(g, x, 72, "stand", t, shirt, face);
    },
  },
  photoPrompt:
    "Medium eye-level shot on Armenian Street in George Town, Penang. They ride a vintage bicycle past the famous street art murals on weathered heritage shophouse walls under warm tropical daylight.",
  videoPrompt:
    "Lateral tracking shot following them riding a vintage bicycle along Armenian Street in George Town, Penang. They cruise past iconic wall murals and pastel shuttered shophouses, turning to smile at the camera. Gentle bicycle bell rings and ambient street chatter.",
};
