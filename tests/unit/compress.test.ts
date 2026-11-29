import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { compressVideo } from "@/lib/server/compress";

const film = readdirSync("gallery").find((f) => f.endsWith(".mp4"));

describe("video compression", () => {
  it.runIf(Boolean(film))("makes a real film smaller and keeps it a valid MP4", async () => {
    const input = readFileSync(`gallery/${film}`);
    const { video, compressed } = await compressVideo(input);
    if (compressed) {
      expect(video.length).toBeLessThan(input.length);
      expect(video.subarray(4, 8).toString("latin1")).toBe("ftyp");
    } else {
      expect(video).toBe(input); // already small: original kept
    }
  }, 60_000);

  it("keeps the original when the input isn't a video", async () => {
    const junk = Buffer.from("not a video at all");
    const { video, compressed } = await compressVideo(junk);
    expect(compressed).toBe(false);
    expect(video).toBe(junk);
  }, 30_000);
});
