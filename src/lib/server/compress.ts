import "server-only";
import { spawn } from "node:child_process";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";

/**
 * Shrink a finished Omni video before storing it.
 *
 * Omni sends ~5-6 Mbps H.264, far more than a phone screen needs. Re-encoding at
 * CRF 23 keeps it visually the same (SSIM ~0.986 against the original on our
 * sample films) at ~40% of the size: a 4 s clip drops from ~4 MB to ~1.6 MB.
 * Smaller films load faster, fit in one download piece and stretch the free
 * Blob storage ~2.5x.
 *
 * Uses the ffmpeg binary from `ffmpeg-static` (GPL, run as a separate program).
 * If anything fails, or the result isn't smaller, the original is kept: a film
 * is never lost to compression.
 */
export const COMPRESS = {
  crf: 23,
  preset: "medium",
  audioKbps: 96,
  timeoutMs: 60_000,
} as const;

function ffmpegPath(): string | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const p = require("ffmpeg-static") as string | null;
    return p || null;
  } catch {
    return null;
  }
}

export async function compressVideo(input: Buffer): Promise<{ video: Buffer; compressed: boolean }> {
  const bin = ffmpegPath();
  if (!bin) return { video: input, compressed: false };
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "pbc-"));
  const src = path.join(dir, `${randomUUID()}-in.mp4`);
  const out = path.join(dir, `${randomUUID()}-out.mp4`);
  try {
    await fs.writeFile(src, input);
    await new Promise<void>((resolve, reject) => {
      const p = spawn(bin, [
        "-v", "error", "-y", "-i", src,
        "-c:v", "libx264", "-preset", COMPRESS.preset, "-crf", String(COMPRESS.crf), "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", `${COMPRESS.audioKbps}k`,
        "-movflags", "+faststart",
        out,
      ]);
      const t = setTimeout(() => { p.kill("SIGKILL"); reject(new Error("ffmpeg timeout")); }, COMPRESS.timeoutMs);
      p.on("error", (e) => { clearTimeout(t); reject(e); });
      p.on("close", (code) => { clearTimeout(t); code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}`)); });
    });
    const video = await fs.readFile(out);
    if (video.length === 0 || video.length >= input.length) return { video: input, compressed: false };
    return { video, compressed: true };
  } catch (e) {
    console.warn(`[compress] kept the original: ${(e as Error).message}`);
    return { video: input, compressed: false };
  } finally {
    await fs.rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
}
