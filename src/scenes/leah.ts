import { R, bands, rect } from "@/lib/pixel";
import { hero } from "@/lib/hero";
import type { SceneDef } from "./types";

const W = 90;
const jumpY = (t: number) => 70 - Math.abs(Math.sin(t * 3)) * 12;

export const leah: SceneDef = {
  id: "leah",
  event: "cebu",
  name: "Temple of Leah",
  move: "Jump shot at golden hour",
  shirt: "#06d6a0",
  still: 0.52,
  preview: {
    floorRow: 104,
    heroDepth: 0.9,
    layers: [
      {
        name: "sky",
        depth: 0,
        draw(g) {
          bands(g, ["#3d2c6b", "#5b3a8c", "#8a4a9e", "#c85a8e", "#f07a6a", "#ff9e5e", "#ffc46b"], 0, 80);
          for (let y = -8; y <= 0; y++) {
            const w = Math.round(Math.sqrt(64 - y * y));
            rect(g, 45 - w, 78 + y, w * 2, 1, "#ffe7a3");
          }
          rect(g, 0, 80, W, 40, "#2b2340");
        },
      },
      {
        name: "far",
        depth: 0.25,
        draw(g, t) {
          // the city far below, lights coming on
          for (let k = 0; k < W; k += 2) rect(g, k, 78 + Math.round(Math.sin(k / 9) * 2), 2, 4, "#2b2340");
          const r = R(9);
          for (let i = 0; i < 70; i++) {
            const x = r() * W, y = 92 + r() * 26;
            rect(g, x, y, 1, 1, (i + Math.floor(t * 3)) % 7 ? "#ffd56b" : "#ff9e5e");
          }
        },
      },
      {
        name: "mid",
        depth: 0.55,
        draw(g) {
          // the temple: roof, columns and steps
          rect(g, 18, 66, 54, 4, "#efe6da"); rect(g, 22, 70, 46, 2, "#ddd2c2"); rect(g, 26, 72, 38, 2, "#cfc2ae");
          for (let i = 0; i < 7; i++) rect(g, 21 + i * 8, 48, 3, 18, "#fff7ea");
          rect(g, 18, 44, 54, 4, "#efe6da");
          for (let k = 0; k < 7; k++) rect(g, 45 - k * 4, 37 + k, k * 8, 1, "#efe6da");
          g.fillStyle = "rgba(255,200,120,.12)";
          g.fillRect(18, 37, 54, 35);
        },
      },
      {
        name: "ground",
        depth: 1,
        draw(g) {
          // the grand steps right under the hero
          const steps = ["#e6dccd", "#d9cdbb", "#cdbfaa", "#c0b199"];
          steps.forEach((c, i) => {
            rect(g, 0, 104 + i * 4, W, 4, c);
            rect(g, 0, 104 + i * 4, W, 1, "#f4ede2");
          });
          g.fillStyle = "rgba(255,190,110,.18)";
          g.fillRect(0, 104, W, 16);
        },
      },
    ],
    heroAt: (t) => ({ x: 38, y: jumpY(t) }),
    drawHero(g, t, face, shirt) {
      hero(g, 38, jumpY(t), "jump", t, shirt, face);
    },
  },
  photoPrompt:
    "Low-angle shot at golden hour on the grand steps of the Temple of Leah in Cebu. They are frozen mid-air in a big jump shot, white columns and statues behind them, and the city spread out far below.",
  videoPrompt:
    "They run up the grand steps of the Temple of Leah in Cebu at golden hour and leap into a big jump. A crane shot rises with them as they jump, revealing the city far below with its lights coming on, then they land and laugh. Wind and distant city sounds.",
};
