import { R, bands, rect } from "@/lib/pixel";
import { hero } from "@/lib/hero";
import type { SceneDef } from "./types";

const W = 90, H = 120;
const at = (t: number) => ({ x: 30 + Math.sin(t * 0.8) * 18, y: 50 + Math.sin(t * 1.6) * 4 });

export const moalboal: SceneDef = {
  id: "moalboal",
  event: "cebu",
  name: "Moalboal",
  move: "Swim with the sardine run",
  shirt: "#ef476f",
  still: 2,
  preview: {
    floorRow: 106,
    heroDepth: 0.7,
    layers: [
      {
        name: "sky",
        depth: 0,
        draw(g) {
          bands(g, ["#a9e8ff", "#86d8f5", "#62c4ea", "#43a9db", "#2f8cc8", "#2273b3", "#1b5e9b", "#174f86"], 0, H);
        },
      },
      {
        name: "far",
        depth: 0.2,
        draw(g, t) {
          // sun rays from the surface
          for (let i = 0; i < 5; i++) {
            const x0 = 6 + i * 20 + Math.sin(t + i) * 3;
            for (let y = 0; y < 80; y++) {
              g.fillStyle = "rgba(255,255,255,.10)";
              g.fillRect(Math.round(x0 + y * 0.3), y, 3, 1);
            }
          }
        },
      },
      {
        name: "mid",
        depth: 0.6,
        draw(g, t) {
          // the sardine ring
          const r = R(5);
          for (let i = 0; i < 170; i++) {
            const a = r() * 6.283 + t * 0.9, rad = 12 + r() * 18;
            const cx = 48 + Math.cos(a) * rad * 1.15, cy = 60 + Math.sin(a) * rad * 0.7 + Math.sin(t * 2 + i);
            rect(g, cx, cy, 2, 1, "#1f3f61");
            if (i % 3 === 0) rect(g, cx, cy, 1, 1, "#d6ecff");
          }
        },
      },
      {
        name: "ground",
        depth: 1,
        draw(g, t) {
          rect(g, 0, 108, W, 12, "#e9d8a6");
          const r = R(9);
          for (let i = 0; i < 14; i++) {
            const x = r() * W, h = 3 + r() * 8;
            rect(g, x, 108 - h, 2 + r() * 3, h, ["#ff6f91", "#ffc75f", "#845ec2", "#ff9671"][i % 4]!);
          }
          for (let i = 0; i < 8; i++) {
            const y = H - ((i * 17 + t * 14) % H);
            rect(g, 10 + i * 11 + Math.sin(t * 3 + i) * 2, y, 1, 1, "#e9fbff");
          }
        },
      },
    ],
    heroAt: at,
    drawHero(g, t, face, shirt) {
      const p = at(t);
      hero(g, p.x, p.y, "swim", t, shirt, face);
    },
  },
  photoPrompt:
    "Underwater wide-angle shot from slightly below them in clear blue water at Moalboal, Cebu, sun rays streaming down from the surface behind them. They are snorkeling and flashing a peace sign while a giant school of sardines forms a swirling ring around them.",
  videoPrompt:
    "The camera follows from behind and above as they swim into a huge school of sardines at Moalboal, Cebu. The fish part around them and swirl into a ring while the camera slowly orbits them, and they give a thumbs up to the lens. Flickering sun rays, underwater sound and bubbles.",
};
