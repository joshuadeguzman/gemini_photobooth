import { describe, expect, it } from "vitest";
import { isSafeName, newFileName, parseName } from "@/lib/server/gallery";

describe("gallery file names", () => {
  it("parses place and style, with or without a suffix", () => {
    expect(parseName("pixel-booth-kawasan-pixel.mp4")).toEqual({ sceneId: "kawasan", style: "pixel" });
    expect(parseName("pixel-booth-kawasan-pixel-20261129-1144.mp4")).toEqual({ sceneId: "kawasan", style: "pixel" });
    expect(parseName("pixel-booth-my-place-real-1.mp4")).toEqual({ sceneId: "my-place", style: "real" });
    expect(parseName("holiday.mp4")).toBeNull();
  });
  it("only accepts plain lowercase mp4 names", () => {
    expect(isSafeName("pixel-booth-itpark-pixel.mp4")).toBe(true);
    for (const bad of ["../.env", "a/b.mp4", "X.mp4", "a.mov", ".mp4x", "a b.mp4"]) expect(isSafeName(bad)).toBe(false);
  });
  it("makes names that parse back", () => {
    const n = newFileName("sinulog", "comic", new Date(2026, 10, 29, 9, 5, 7));
    expect(n).toBe("pixel-booth-sinulog-comic-20261129-090507.mp4");
    expect(isSafeName(n)).toBe(true);
    expect(parseName(n)).toEqual({ sceneId: "sinulog", style: "comic" });
  });
});
