import { describe, expect, it } from "vitest";
import { isSafeName, newFileName, parseName, stampOf } from "@/lib/server/gallery";

describe("gallery file names", () => {
  it("parses place and style, with or without a suffix", () => {
    expect(parseName("gemini-photobooth-kawasan-pixel.mp4")).toEqual({ sceneId: "kawasan", style: "pixel", tag: "cebu" });
    expect(parseName("gemini-photobooth-kawasan-pixel-20261129-1144.mp4")).toEqual({ sceneId: "kawasan", style: "pixel", tag: "cebu" });
    expect(parseName("gemini-photobooth-my-place-real-1.mp4")).toEqual({ sceneId: "my-place", style: "real", tag: "cebu" });
    expect(parseName("holiday.mp4")).toBeNull();
  });
  it("only accepts plain mp4 names (letters, digits, dashes)", () => {
    expect(isSafeName("gemini-photobooth-itpark-pixel.mp4")).toBe(true);
    expect(isSafeName("gemini-photobooth-itpark-pixel-20261129-1144-Ab3dEf9GhIjKlMnO.mp4")).toBe(true); // Blob suffix
    for (const bad of ["../.env", "a/b.mp4", "a.mov", ".mp4x", "a b.mp4", "a..mp4", "%2e%2e.mp4"]) expect(isSafeName(bad)).toBe(false);
  });
  it("makes names that parse back", () => {
    const n = newFileName("sinulog", "comic", new Date(2026, 10, 29, 9, 5, 7));
    expect(n).toBe("gemini-photobooth-sinulog-comic-cebu-20261129-090507.mp4");
    expect(isSafeName(n)).toBe(true);
    expect(parseName(n)).toEqual({ sceneId: "sinulog", style: "comic", tag: "cebu" });
  });
});

describe("gallery order", () => {
  it("takes the time from the file name, not the file system", () => {
    expect(stampOf("gemini-photobooth-kawasan-pixel-20261129-1144.mp4")).toBe(new Date(2026, 10, 29, 11, 44).getTime());
    expect(stampOf("gemini-photobooth-sinulog-comic-20261129-090507.mp4")).toBe(new Date(2026, 10, 29, 9, 5, 7).getTime());
    expect(stampOf("gemini-photobooth-kawasan-pixel.mp4")).toBeNull();
  });
});

import { splitBlurhash, withBlurhash } from "@/lib/filmName";
import { encode } from "blurhash";

describe("BlurHash in film names", () => {
  const px = new Uint8ClampedArray(27 * 48 * 4).map((_, i) => (i * 37) % 255);
  const bh = encode(px, 27, 48, 3, 4);

  it("round-trips through a safe file name", () => {
    const name = withBlurhash("gemini-photobooth-leah-comic-20261129-090507.mp4", bh);
    expect(name).toMatch(/^gemini-photobooth-leah-comic-20261129-090507-bh[A-Za-z0-9_-]{38}\.mp4$/);
    expect(isSafeName(name)).toBe(true);
    expect(splitBlurhash(name)).toEqual({ name: "gemini-photobooth-leah-comic-20261129-090507.mp4", blurhash: bh });
  });

  it("still finds the hash with Blob's random suffix after it", () => {
    const name = withBlurhash("gemini-photobooth-leah-comic-20261129-090507.mp4", bh).replace(/\.mp4$/, "-AbCdEf0123456789xyZ.mp4");
    expect(splitBlurhash(name).blurhash).toBe(bh);
  });

  it("place, style and time still parse from a name with a hash", () => {
    const name = withBlurhash("gemini-photobooth-kawasan-pixel-20261129-1144.mp4", bh);
    const plain = splitBlurhash(name).name;
    expect(parseName(plain)).toEqual({ sceneId: "kawasan", style: "pixel", tag: "cebu" });
    expect(stampOf(plain)).toBe(new Date(2026, 10, 29, 11, 44).getTime());
  });

  it("leaves names without a hash alone", () => {
    expect(splitBlurhash("gemini-photobooth-kawasan-pixel.mp4")).toEqual({ name: "gemini-photobooth-kawasan-pixel.mp4", blurhash: null });
    expect(withBlurhash("x.mp4", null)).toBe("x.mp4");
  });
});

describe("films saved before the rename", () => {
  it("still parse", () => {
    expect(parseName("pixel-booth-kawasan-pixel-20261129-1144.mp4")).toEqual({ sceneId: "kawasan", style: "pixel", tag: "cebu" });
    expect(isSafeName("pixel-booth-itpark-pixel-20261129-1144-Ab3dEf9GhIjKlMnO.mp4")).toBe(true);
  });
});

describe("event tags", () => {
  it("films without a tag were made in Cebu", () => {
    expect(parseName("pixel-booth-itpark-pixel-20261129-1121.mp4")?.tag).toBe("cebu");
    expect(parseName("gemini-photobooth-itpark-pixel.mp4")?.tag).toBe("cebu");
  });
  it("new films carry their place's event, before the time stamp", () => {
    const n = newFileName("leah", "real", new Date(2026, 11, 2, 10, 15, 0));
    expect(n).toBe("gemini-photobooth-leah-real-cebu-20261202-101500.mp4");
    expect(parseName(n)).toEqual({ sceneId: "leah", style: "real", tag: "cebu" });
    // A place no scene knows falls back to this event.
    expect(newFileName("nowhere", "real", new Date(2026, 11, 2, 10, 15, 0))).toBe("gemini-photobooth-nowhere-real-georgetown-20261202-101500.mp4");
    expect(stampOf(n)).toBe(new Date(2026, 11, 2, 10, 15, 0).getTime());
  });
  it("an event tag can be passed, and survives a Blob suffix", () => {
    const n = newFileName("moalboal", "pixel", new Date(2026, 11, 2, 10, 15, 0), null, "zamboanga");
    expect(parseName(n)?.tag).toBe("zamboanga");
    expect(parseName(n.replace(/\.mp4$/, "-abcdefghijklmnop.mp4"))).toEqual({ sceneId: "moalboal", style: "pixel", tag: "zamboanga" });
  });
  it("a hand-made suffix is not mistaken for a tag", () => {
    expect(parseName("gemini-photobooth-kawasan-pixel-take2.mp4")?.tag).toBe("cebu");
  });
});

describe("event tags only come from known events", () => {
  it("an old hand-made word before the time stamp is not a tag", () => {
    expect(parseName("pixel-booth-kawasan-pixel-take2-20261129-1144.mp4")?.tag).toBe("cebu");
    expect(parseName("gemini-photobooth-vinta-pixel-take2-20261202-101500.mp4")?.tag).toBe("zamboanga");
  });
});
