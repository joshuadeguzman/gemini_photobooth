import { R, bands, rect } from "@/lib/pixel";
import { head, hero } from "@/lib/hero";
import type { SceneDef } from "./types";

const W = 90, H = 120;
const PERIOD = 2.4;

/** Arc off the raft, then a splash, then they pop up. */
function at(t: number): { x: number; y: number } {
  const p = (t % PERIOD) / PERIOD;
  if (p < 0.7) {
    const q = p / 0.7;
    return { x: 66 - 30 * q, y: 62 - 22 * Math.sin(Math.PI * q) + 30 * q };
  }
  return { x: 36, y: 90 };
}

export const kawasan: SceneDef = {
  id: "kawasan",
  event: "cebu",
  name: "Kawasan Falls",
  move: "Cannonball into the pool",
  shirt: "#ef476f",
  still: 0.75,
  preview: {
    floorRow: 74,
    heroDepth: 0.85,
    layers: [
      {
        name: "sky",
        depth: 0,
        draw(g) {
          bands(g, ["#d6f2d8", "#bfe9c8", "#9edbb0", "#7cc896"], 0, 56);
          rect(g, 0, 56, W, 64, "#7cc896");
        },
      },
      {
        name: "far",
        depth: 0.3,
        draw(g) {
          // cliffs and jungle
          rect(g, 0, 10, 30, 64, "#7d8c7a"); rect(g, 60, 10, 30, 64, "#7d8c7a");
          rect(g, 0, 10, 30, 3, "#94a390"); rect(g, 60, 10, 30, 3, "#94a390");
          const r = R(6);
          for (let i = 0; i < 40; i++) {
            const x = r() < 0.5 ? r() * 30 : 60 + r() * 30;
            rect(g, x, 8 + r() * 40, 4 + r() * 5, 3, r() > 0.5 ? "#2f6b3f" : "#3f8f4f");
          }
        },
      },
      {
        name: "mid",
        depth: 0.55,
        draw(g, t) {
          // the falls and their mist
          rect(g, 30, 8, 30, 66, "#e4f8ff");
          for (let k = 0; k < 60; k++) {
            const x = 30 + ((k * 7) % 30), y = ((k * 11 + t * 46) % 66) + 8;
            rect(g, x, y, 1, 4, "#a9def5");
          }
          g.fillStyle = "rgba(255,255,255,.55)";
          for (let k = 0; k < 6; k++) g.fillRect(28 + k * 6 + Math.round(Math.sin(t * 3 + k) * 2), 70, 6, 4);
        },
      },
      {
        name: "ground",
        depth: 1,
        draw(g, t) {
          // turquoise pool and the bamboo raft
          bands(g, ["#5fe0d8", "#3fd0c9", "#2fb8b5", "#249f9f"], 74, H);
          for (let k = 0; k < 6; k++) {
            const y = 80 + k * 7, x = ((k * 23 + t * 12) % 110) - 20;
            rect(g, x, y, 14, 1, "#a8f0ea");
          }
          rect(g, 60, 98, 24, 4, "#c9a066");
          for (let k = 0; k < 6; k++) rect(g, 61 + k * 4, 98, 1, 4, "#9c7748");
        },
      },
    ],
    heroAt: at,
    drawHero(g, t, face, shirt) {
      const p = (t % PERIOD) / PERIOD;
      if (p < 0.7) {
        const { x, y } = at(t);
        for (let k = 0; k < 3; k++) rect(g, x + 16 + k * 2, y + 6 + k * 7, 4, 1, "#ffffff");
        hero(g, x, y, "jump", t, shirt, face);
      } else {
        const q = (p - 0.7) / 0.3, r = Math.round(4 + q * 10);
        rect(g, 43 - r, 96 - Math.round(6 * (1 - q)), r * 2, 2, "#ffffff");
        rect(g, 40 - Math.round(r / 2), 90 - Math.round(10 * (1 - q)), 3, 8, "#e9fbff");
        rect(g, 44 + Math.round(r / 2), 90 - Math.round(10 * (1 - q)), 3, 8, "#e9fbff");
        if (q > 0.5) head(g, 36, 90, face);
      }
    },
  },
  photoPrompt:
    "Shot from right at the water's surface of the turquoise pool at Kawasan Falls in Badian, Cebu, the lens half above the water. They are mid-air in a cannonball off a bamboo raft, the waterfall roaring behind them, a huge splash about to happen.",
  videoPrompt:
    "The camera sits on the bamboo raft behind them at Kawasan Falls in Badian, Cebu. It follows their cannonball jump into the turquoise pool, dips underwater with the splash in a burst of bubbles, then surfaces as they pop up grinning at the lens with the waterfall behind them. Roaring water and a big splash.",
};
