import { R, bands, rect, text } from "@/lib/pixel";
import { hero } from "@/lib/hero";
import type { SceneDef } from "./types";

const W = 90;
const runX = (t: number) => ((t * 20) % 120) - 20;

export const itpark: SceneDef = {
  id: "itpark",
  event: "cebu",
  name: "Cebu IT Park",
  move: "Night run past the food stalls",
  shirt: "#ff7b54",
  still: 2.9,
  preview: {
    floorRow: 96,
    heroDepth: 0.85,
    layers: [
      {
        name: "sky",
        depth: 0,
        draw(g, t) {
          bands(g, ["#1d1b4b", "#25235c", "#2f2c6e", "#3b3680", "#4a4190"], 0, 72);
          rect(g, 0, 72, W, 48, "#4a4190");
          const r = R(7);
          for (let i = 0; i < 20; i++) {
            const x = r() * W, y = r() * 36;
            rect(g, x, y, 1, 1, (Math.floor(t * 3) + i) % 6 ? "#fff8d0" : "#6b6bb0");
          }
        },
      },
      {
        name: "far",
        depth: 0.35,
        draw(g, t) {
          const r = R(11);
          let x = -2;
          while (x < W) {
            const w = 8 + Math.floor(r() * 10), h = 34 + Math.floor(r() * 44), top = 96 - h;
            rect(g, x, top, w, h, r() > 0.5 ? "#2b3263" : "#343c75");
            for (let wy = top + 3; wy < 94; wy += 4)
              for (let wx = x + 2; wx < x + w - 2; wx += 3)
                if (r() > 0.45) rect(g, wx, wy, 1, 2, (wx * 7 + wy * 3 + Math.floor(t * 2)) % 23 === 0 ? "#ffffff" : "#ffd56b");
            x += w + 1;
          }
          text(g, "IT PARK", 31, 22, 1, "#7ef0e0");
        },
      },
      {
        name: "mid",
        depth: 0.65,
        draw(g) {
          for (const lx of [10, 50, 82]) {
            g.fillStyle = "rgba(255,243,176,.16)";
            g.fillRect(lx - 4, 74, 9, 22);
            rect(g, lx, 74, 1, 22, "#8a89a3");
            rect(g, lx - 1, 73, 3, 1, "#fff3b0");
          }
          // barbecue stall with a vendor and string lights
          rect(g, 58, 80, 22, 3, "#ef476f"); rect(g, 58, 83, 22, 2, "#fffdf8");
          for (let i = 0; i < 6; i++) rect(g, 59 + i * 4, 79, 1, 1, i % 2 ? "#ffd56b" : "#7ef0e0");
          rect(g, 59, 85, 1, 11, "#5b4636"); rect(g, 78, 85, 1, 11, "#5b4636");
          rect(g, 68, 86, 4, 4, "#b5835a"); rect(g, 67, 90, 6, 5, "#fffdf8");
          rect(g, 60, 92, 18, 4, "#7a5a3a");
          for (let i = 0; i < 4; i++) rect(g, 62 + i * 4, 91, 3, 1, "#c0392b");
          g.fillStyle = "rgba(255,180,90,.25)";
          g.fillRect(60, 88, 18, 4);
        },
      },
      {
        name: "ground",
        depth: 1,
        draw(g, t) {
          rect(g, 0, 96, W, 24, "#3b3a4a");
          rect(g, 0, 96, W, 2, "#55546a");
          for (let i = 0; i < 8; i++) {
            const dx = (((i * 16 - t * 30) % 128) + 128) % 128 - 16;
            rect(g, dx, 108, 8, 1, "#ffd56b");
          }
        },
      },
    ],
    heroAt: (t) => ({ x: runX(t), y: 78 }),
    drawHero(g, t, face, shirt) {
      hero(g, runX(t), 78, "run", t, shirt, face);
    },
  },
  photoPrompt:
    "Low wide-angle shot from street level in Cebu IT Park at night, glowing office towers converging overhead and string lights above. They are racing past in running gear, mid-stride, high-fiving a barbecue vendor at a street food stall, smoke and warm grill light on their face.",
  videoPrompt:
    "Tracking shot running alongside them as they sprint down a lit street in Cebu IT Park at night, office towers glowing above. The camera makes a quick pan to a barbecue stall as they grab a barbecue stick without slowing down, then they turn and grin at the lens. City sounds, sizzling grill and footsteps.",
};
