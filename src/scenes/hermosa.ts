import { R, bands, rect } from "@/lib/pixel";
import { hero } from "@/lib/hero";
import type { SceneDef } from "./types";

const W = 90, H = 120;
const STRIPES = ["#ef476f", "#ffd166", "#06d6a0", "#118ab2", "#f78c6b", "#9b5de5"];
const bob = (t: number) => 74 + Math.round(Math.sin(t * 6) * 2);

export const hermosa: SceneDef = {
  id: "hermosa",
  event: "zamboanga",
  name: "Hermosa Festival",
  move: "Lead the festival parade",
  shirt: "#118ab2",
  still: 0.35,
  preview: {
    floorRow: 96,
    heroDepth: 0.85,
    layers: [
      {
        name: "sky",
        depth: 0,
        draw(g) {
          bands(g, ["#ffb38a", "#ffc79a", "#ffd9ad", "#ffe9c4"], 0, 70);
          rect(g, 0, 70, W, H - 70, "#ffe9c4");
        },
      },
      {
        name: "far",
        depth: 0.3,
        draw(g) {
          // the stone walls and bastion of Fort Pilar far behind
          rect(g, 0, 62, W, 30, "#b9a27e");
          rect(g, 56, 50, 30, 12, "#c7b08b");
          for (let x = 56; x < 86; x += 4) rect(g, x, 47, 2, 3, "#c7b08b");
          for (let x = 0; x < W; x += 5) rect(g, x, 59, 3, 3, "#b9a27e");
          const r = R(8);
          for (let i = 0; i < 40; i++) rect(g, r() * W, 63 + r() * 27, 3, 1, "#a68f6b");
          // Spanish-era white arches in front of the wall
          for (let i = 0; i < 5; i++) {
            const ax = 2 + i * 12;
            rect(g, ax, 70, 10, 22, "#fbf3e4");
            rect(g, ax + 2, 75, 6, 17, "#8a6f4e");
            rect(g, ax + 3, 73, 4, 2, "#8a6f4e");
          }
        },
      },
      {
        name: "mid",
        depth: 0.6,
        draw(g, t) {
          // banderitas strung across the street
          for (const [y0, s] of [[18, 0], [32, 3]] as const) {
            for (let k = 0; k < W; k += 5) {
              const y = y0 + Math.round(Math.sin(k / 15) * 3);
              rect(g, k, y, 5, 1, "#6b6676");
              const c = STRIPES[(k / 5 + s + Math.floor(t * 3)) % STRIPES.length]!;
              rect(g, k + 1, y + 1, 3, 2, c); rect(g, k + 2, y + 3, 1, 1, c);
            }
          }
          // dancers carrying small vinta sails, and a drummer
          for (let d = 0; d < 4; d++) {
            const dx = 4 + d * 22, dy = 72 + Math.round(Math.sin(t * 6 + d * 1.7) * 2);
            rect(g, dx + 9, dy - 14, 1, 16, "#5b4636");
            for (let i = 0; i < 6; i++) rect(g, dx + 10 + i, dy - 14, 1, 10, STRIPES[(i + d) % STRIPES.length]!);
            rect(g, dx + 2, dy - 2, 5, 5, "#b5835a");
            rect(g, dx + 1, dy + 3, 7, 9, STRIPES[(d + 2) % STRIPES.length]!);
            rect(g, dx + 1, dy + 8, 7, 2, "#ffd166");
            rect(g, dx + 2, dy + 12, 2, 6, "#b5835a"); rect(g, dx + 5, dy + 12, 2, 6, "#b5835a");
            rect(g, dx + 8, dy + 4, 2, 2, "#b5835a");
          }
          const hit = Math.floor(t * 4) % 2;
          rect(g, 70, 84, 8, 8, "#c0392b"); rect(g, 70, 84, 8, 1, "#fffdf8");
          rect(g, 72 + hit, 80 - hit, 1, 4, "#5b4636");
        },
      },
      {
        name: "ground",
        depth: 1,
        draw(g) {
          rect(g, 0, 96, W, 24, "#c98f6b");
          for (let y = 98; y < H; y += 4)
            for (let x = (y / 4) % 2 ? 0 : 3; x < W; x += 6) rect(g, x, y, 4, 2, "#b67c59");
        },
      },
      {
        name: "front",
        depth: 1.15,
        draw(g, t) {
          const r = R(13);
          for (let k = 0; k < 70; k++) {
            const cx = r() * W + Math.sin(t * 1.3 + k) * 3, cy = (r() * H + t * 22) % H;
            rect(g, cx, cy, 2, 1, STRIPES[k % STRIPES.length]!);
          }
        },
      },
    ],
    heroAt: (t) => ({ x: 38, y: bob(t) }),
    drawHero(g, t, face, shirt) {
      hero(g, 38, bob(t), "dance", t, shirt, face);
    },
  },
  photoPrompt:
    "Wide shot from street level inside the Hermosa Festival parade in Zamboanga City, the old stone walls of Fort Pilar behind. They lead the street dance in a costume striped in the bright colors of vinta sails, holding a small striped vinta sail prop high, drummers and dancers behind them under strings of colorful banderitas, confetti blurred close to the lens.",
  videoPrompt:
    "Handheld camera moving backward in front of them as they lead the Hermosa Festival street parade in Zamboanga City, waving a small vinta sail prop striped in rainbow colors. Dancers in matching striped costumes and drummers follow, banderitas flutter overhead and confetti drifts between them and the lens. Loud drums, brass band and cheering.",
};
