import { R, bands, rect, type G } from "@/lib/pixel";
import { hero } from "@/lib/hero";
import type { SceneDef } from "./types";

const W = 90, H = 120;
const jumpY = (t: number) => 64 - Math.abs(Math.sin(t * 2.6)) * 14;

/** One hump of the golden dragon's body, arching over the river. */
function hump(g: G, cx: number, top: number, half: number, c: string): void {
  for (let dx = -half; dx <= half; dx++) {
    const y = top + Math.round((dx * dx) / (half * 0.9));
    rect(g, cx + dx, y, 1, 3, c);
  }
}

export const dragonbridge: SceneDef = {
  id: "dragonbridge",
  event: "danang",
  name: "Dragon Bridge",
  move: "Jump as the dragon breathes fire",
  shirt: "#3a86ff",
  still: 0.6,
  preview: {
    floorRow: 98,
    heroDepth: 0.88,
    layers: [
      {
        name: "sky",
        depth: 0,
        draw(g) {
          bands(g, ["#0b1030", "#141a44", "#1f2457", "#2c2c66", "#3d3570"], 0, 58);
          const r = R(7);
          for (let i = 0; i < 18; i++) rect(g, r() * W, r() * 40, 1, 1, "#dfe6ff");
          bands(g, ["#2a2a5c", "#22224d", "#1a1a40", "#131333"], 58, H);
        },
      },
      {
        name: "far",
        depth: 0.3,
        draw(g, t) {
          // the city skyline across the Han River, its lights shimmering in the water
          const r = R(21);
          for (let x = 0; x < W; x += 6) {
            const h = 8 + Math.floor(r() * 18);
            rect(g, x, 58 - h, 5, h, "#232650");
            for (let k = 0; k < h - 3; k += 4) if (r() > 0.4) rect(g, x + 1 + (k % 3), 58 - h + 2 + k, 1, 1, "#ffd27a");
          }
          for (let i = 0; i < 10; i++) rect(g, (i * 9 + Math.floor(t * 4)) % W, 62 + (i % 4) * 3, 4, 1, i % 2 ? "#ffd27a" : "#7fb8ff");
        },
      },
      {
        name: "mid",
        depth: 0.6,
        draw(g, t) {
          // the golden dragon arching across the river, fire from its head
          rect(g, 0, 78, W, 3, "#3a3f6e");
          for (let x = 2; x < W; x += 14) rect(g, x, 81, 3, 10, "#2c305a");
          hump(g, 18, 56, 12, "#f2b705");
          hump(g, 44, 52, 13, "#f2b705");
          hump(g, 70, 58, 11, "#f2b705");
          rect(g, 80, 56, 8, 5, "#f2b705"); rect(g, 86, 54, 3, 3, "#e63946");
          if (Math.floor(t * 1.2) % 2 === 0) {
            const f = Math.floor(t * 10) % 3;
            rect(g, 70, 50 - f, 12, 4, "#ff7b00");
            rect(g, 66, 47 - f, 8, 3, "#ffb703");
            rect(g, 63, 44 - f, 4, 2, "#ffe66d");
          }
        },
      },
      {
        name: "ground",
        depth: 1,
        draw(g) {
          // the riverside promenade
          bands(g, ["#5b5f86", "#4f5379", "#44476c"], 98, H);
          rect(g, 0, 98, W, 1, "#c9cbe8");
          for (let x = 0; x < W; x += 10) rect(g, x, 92, 1, 6, "#9da0c4");
          rect(g, 0, 92, W, 1, "#9da0c4");
          g.fillStyle = "rgba(255,170,60,.12)";
          g.fillRect(0, 98, W, 22);
        },
      },
    ],
    heroAt: (t) => ({ x: 36, y: jumpY(t) }),
    drawHero(g, t, face, shirt) {
      hero(g, 36, jumpY(t), "jump", t, shirt, face);
    },
  },
  photoPrompt:
    "Low-angle shot from the riverside promenade in Da Nang, Vietnam, at night. They are frozen mid-air in a big jump, arms wide, as the golden Dragon Bridge breathes a burst of fire over the Han River behind them and the city lights glow on the water.",
  videoPrompt:
    "They stand on the riverside promenade in Da Nang, Vietnam, at night, facing the golden Dragon Bridge. As the dragon's head breathes a huge burst of fire over the Han River, they leap into a big jump with arms wide. A crane shot rises with the jump to reveal the whole bridge and the city lights, then they land and cheer at the camera. The roar of the flames, a cheering crowd and river breeze.",
};
