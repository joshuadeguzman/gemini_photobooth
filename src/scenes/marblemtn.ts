import { R, bands, rect } from "@/lib/pixel";
import { hero } from "@/lib/hero";
import type { SceneDef } from "./types";

const W = 90, H = 120;

export const marblemtn: SceneDef = {
  id: "marblemtn",
  event: "danang",
  name: "Marble Mountains",
  move: "Snap the light in Huyen Khong Cave",
  shirt: "#ffbe0b",
  still: 1.5,
  preview: {
    floorRow: 98,
    heroDepth: 0.85,
    layers: [
      {
        name: "sky",
        depth: 0,
        draw(g) {
          // the dark cave, a hole in the roof letting the sun in
          bands(g, ["#1c1a1f", "#25222a", "#2e2a33", "#38333c", "#423c45"], 0, H);
          rect(g, 52, 0, 18, 6, "#cfe8ff");
          rect(g, 55, 6, 12, 3, "#9fd0ff");
        },
      },
      {
        name: "far",
        depth: 0.3,
        draw(g, t) {
          // the beam of sunlight, dust drifting through it
          for (let y = 9; y < 98; y++) {
            const w = 10 + Math.floor(y / 6);
            const x = 56 - Math.floor(y / 5);
            g.fillStyle = "rgba(255,240,190,.10)";
            g.fillRect(x, y, w, 1);
          }
          const r = R(5);
          for (let i = 0; i < 12; i++) {
            const y = (r() * 90 + t * 4) % 90 + 8;
            rect(g, 46 + r() * 18 - y / 6, y, 1, 1, "#fff6d0");
          }
        },
      },
      {
        name: "mid",
        depth: 0.6,
        draw(g) {
          // rough marble walls and a small shrine glowing on a ledge
          for (let y = 0; y < H; y += 4) {
            rect(g, 0, y, 10 + Math.round(Math.sin(y / 9) * 4), 4, "#5a5260");
            rect(g, W - 12 - Math.round(Math.sin(y / 7) * 4), y, 16, 4, "#5a5260");
          }
          rect(g, 72, 72, 12, 2, "#6e6574");
          rect(g, 76, 64, 4, 8, "#c9a227");
          rect(g, 75, 62, 6, 2, "#e8c547");
          rect(g, 73, 70, 2, 2, "#ff7b00"); rect(g, 81, 70, 2, 2, "#ff7b00");
        },
      },
      {
        name: "ground",
        depth: 1,
        draw(g) {
          bands(g, ["#6b6370", "#5e5763", "#524b57"], 98, H);
          rect(g, 0, 98, W, 1, "#8a8290");
          g.fillStyle = "rgba(255,235,170,.18)";
          g.fillRect(30, 98, 30, 22);
        },
      },
    ],
    heroAt: (t) => ({ x: 34 + Math.sin(t * 0.7) * 4, y: 64 }),
    drawHero(g, t, face, shirt) {
      hero(g, 34 + Math.sin(t * 0.7) * 4, 64, "camera", t, shirt, face);
    },
  },
  photoPrompt:
    "Wide-angle shot from the cave floor inside Huyen Khong Cave at the Marble Mountains, Da Nang, Vietnam. They stand in a beam of sunlight falling from a hole in the cave roof, raising a camera to snap the light, the marble walls glowing around them.",
  videoPrompt:
    "They walk into Huyen Khong Cave at the Marble Mountains, Da Nang, Vietnam, step into a beam of sunlight from a hole in the cave roof and raise a camera to snap it. A slow dolly-in pushes toward them through the dust floating in the beam, then they lower the camera and smile at the lens. Echoing footsteps, dripping water and a soft hush.",
};
