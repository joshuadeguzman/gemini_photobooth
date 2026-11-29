import { describe, expect, it } from "vitest";
import { isSafeName, newFileName, parseName, stampOf } from "@/lib/server/gallery";

describe("gallery file names", () => {
  it("parses place and style, with or without a suffix", () => {
    expect(parseName("pixel-booth-kawasan-pixel.mp4")).toEqual({ sceneId: "kawasan", style: "pixel" });
    expect(parseName("pixel-booth-kawasan-pixel-20261129-1144.mp4")).toEqual({ sceneId: "kawasan", style: "pixel" });
    expect(parseName("pixel-booth-my-place-real-1.mp4")).toEqual({ sceneId: "my-place", style: "real" });
    expect(parseName("holiday.mp4")).toBeNull();
  });
  it("only accepts plain mp4 names (letters, digits, dashes)", () => {
    expect(isSafeName("pixel-booth-itpark-pixel.mp4")).toBe(true);
    expect(isSafeName("pixel-booth-itpark-pixel-20261129-1144-Ab3dEf9GhIjKlMnO.mp4")).toBe(true); // Blob suffix
    for (const bad of ["../.env", "a/b.mp4", "a.mov", ".mp4x", "a b.mp4", "a..mp4", "%2e%2e.mp4"]) expect(isSafeName(bad)).toBe(false);
  });
  it("makes names that parse back", () => {
    const n = newFileName("sinulog", "comic", new Date(2026, 10, 29, 9, 5, 7));
    expect(n).toBe("pixel-booth-sinulog-comic-20261129-090507.mp4");
    expect(isSafeName(n)).toBe(true);
    expect(parseName(n)).toEqual({ sceneId: "sinulog", style: "comic" });
  });
});

describe("gallery order", () => {
  it("takes the time from the file name, not the file system", () => {
    expect(stampOf("pixel-booth-kawasan-pixel-20261129-1144.mp4")).toBe(new Date(2026, 10, 29, 11, 44).getTime());
    expect(stampOf("pixel-booth-sinulog-comic-20261129-090507.mp4")).toBe(new Date(2026, 10, 29, 9, 5, 7).getTime());
    expect(stampOf("pixel-booth-kawasan-pixel.mp4")).toBeNull();
  });
});
