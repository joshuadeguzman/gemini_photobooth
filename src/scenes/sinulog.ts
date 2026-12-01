import { R, bands, rect } from "@/lib/pixel";
import { hero } from "@/lib/hero";
import type { SceneDef } from "./types";

const W = 90, H = 120;
const DC = ["#ef476f", "#ffd166", "#06d6a0", "#118ab2", "#f78c6b"];
const bob = (t: number) => 78 + Math.round(Math.sin(t * 6) * 2);

export const sinulog: SceneDef = {
  id: "sinulog",
  event: "cebu",
  name: "Sinulog",
  move: "Lead the street dance",
  shirt: "#ffd166",
  still: 0.2,
  preview: {
    floorRow: 92,
    heroDepth: 0.85,
    layers: [
      {
        name: "sky",
        depth: 0,
        draw(g) {
          bands(g, ["#9ad9ff", "#b6e6ff", "#d4f1ff"], 0, 62);
          rect(g, 0, 62, W, 58, "#d4f1ff");
        },
      },
      {
        name: "far",
        depth: 0.3,
        draw(g) {
          const cs = ["#ffd6a5", "#caffbf", "#bdb2ff", "#ffc6ff", "#a0c4ff"];
          const r = R(4);
          let x = 0, i = 0;
          while (x < W) {
            const w = 12 + Math.floor(r() * 8), h = 26 + Math.floor(r() * 20);
            rect(g, x, 92 - h, w, h, cs[i++ % 5]!);
            for (let wy = 92 - h + 3; wy < 88; wy += 5)
              for (let wx = x + 2; wx < x + w - 2; wx += 4) rect(g, wx, wy, 2, 2, "#fffaf0");
            x += w;
          }
        },
      },
      {
        name: "mid",
        depth: 0.6,
        draw(g, t) {
          // bunting
          for (let k = 0; k < W; k += 6) {
            const y = 26 + Math.round(Math.sin(k / 14) * 3);
            rect(g, k, y, 6, 1, "#6b6676");
            rect(g, k + 1, y + 1, 3, 2 + ((k / 6 + Math.floor(t * 4)) % 2), ["#ef476f", "#ffd166", "#06d6a0", "#118ab2"][(k / 6) % 4]!);
          }
          // drummers and dancers behind the hero
          for (let d = 0; d < 5; d++) {
            const dx = 4 + d * 18, dy = 78 + Math.round(Math.sin(t * 6 + d) * 2), up = (Math.floor(t * 4) + d) % 2;
            rect(g, dx + 2, dy - 6, 1, 4, "#ff477e"); rect(g, dx + 4, dy - 7, 1, 5, "#ffd166"); rect(g, dx + 6, dy - 6, 1, 4, "#06d6a0");
            rect(g, dx + 2, dy - 2, 5, 4, "#b5835a"); rect(g, dx + 1, dy + 2, 7, 8, DC[d]!);
            rect(g, dx + 2, dy + 10, 2, 4, "#b5835a"); rect(g, dx + 5, dy + 10, 2, 4, "#b5835a");
            if (up) { rect(g, dx - 1, dy - 2, 2, 4, "#b5835a"); rect(g, dx + 8, dy - 2, 2, 4, "#b5835a"); }
            else { rect(g, dx - 1, dy + 3, 2, 4, "#b5835a"); rect(g, dx + 8, dy + 3, 2, 4, "#b5835a"); }
          }
        },
      },
      {
        name: "ground",
        depth: 1,
        draw(g) {
          rect(g, 0, 92, W, 28, "#d9cbb3");
          for (let x = 0; x < W; x += 10) rect(g, x, 104, 6, 1, "#c8b89c");
        },
      },
      {
        name: "front",
        depth: 1.15,
        draw(g, t) {
          // confetti falling in front of everything
          const r = R(3);
          for (let k = 0; k < 80; k++) {
            const cx = r() * W + Math.sin(t + k) * 3, cy = (r() * H + t * 24) % H;
            rect(g, cx, cy, 1, 1, DC[k % 5]!);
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
    "Wide shot from inside the Sinulog festival parade in Cebu City. They lead the street dance in a bright costume with a feathered headdress, arms up, drummers and a cheering crowd layered behind them, confetti blurred in the foreground close to the lens.",
  videoPrompt:
    "Handheld camera moving backward in front of them as they dance at the front of the Sinulog parade in Cebu City, arms up and feathers swaying. The crowd and drummers slide past behind them with strong parallax, and confetti falls between them and the lens. Loud drums and cheering.",
};
