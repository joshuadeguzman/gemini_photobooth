#!/usr/bin/env node
/**
 * Add a BlurHash preview to every film in gallery/ that doesn't have one yet,
 * by renaming it to ...-bh<hash>.mp4 (see src/lib/filmName.ts).
 *
 *   npm run gallery:blurhash
 *
 * Run it after dropping new films in gallery/, then commit the renamed files.
 */
import { spawnSync } from "node:child_process";
import { readdirSync, renameSync } from "node:fs";
import path from "node:path";
import ffmpeg from "ffmpeg-static";
import { encode } from "blurhash";

const DIR = path.resolve(process.env.GALLERY_DIR || "gallery");
const W = 27, H = 48, CX = 3, CY = 4;
const b64url = (s) => Buffer.from(s, "latin1").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

let done = 0;
for (const f of readdirSync(DIR)) {
  if (!f.endsWith(".mp4") || /-bh[A-Za-z0-9_-]{38}\.mp4$/.test(f)) continue;
  const r = spawnSync(ffmpeg, ["-v", "error", "-ss", "0.6", "-i", path.join(DIR, f), "-frames:v", "1",
    "-vf", `scale=${W}:${H}`, "-f", "rawvideo", "-pix_fmt", "rgba", "-"], { maxBuffer: 1 << 20 });
  if (r.status !== 0 || r.stdout.length !== W * H * 4) { console.warn(`skip ${f}: could not read a frame`); continue; }
  const enc = b64url(encode(new Uint8ClampedArray(r.stdout), W, H, CX, CY));
  if (enc.length !== 38) { console.warn(`skip ${f}: unexpected hash size`); continue; }
  const to = f.replace(/\.mp4$/, `-bh${enc}.mp4`);
  renameSync(path.join(DIR, f), path.join(DIR, to));
  console.log(`${f} -> ${to}`);
  done++;
}
console.log(done ? `Added previews to ${done} film(s). Commit the renamed files.` : "Every film already has a preview.");
