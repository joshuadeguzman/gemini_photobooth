import { describe, expect, it } from "vitest";
import { faceCropRect, inCircle, quantize } from "@/lib/faceCrop";

const inside = (r: { x: number; y: number; w: number; h: number }, W: number, H: number) =>
  r.x >= 0 && r.y >= 0 && r.x + r.w <= W && r.y + r.h <= H;

describe("faceCropRect", () => {
  it("is square and inside the image without a detector", () => {
    for (const [w, h] of [[1280, 960], [960, 1280], [500, 500], [4032, 3024], [37, 91]] as const) {
      const r = faceCropRect(w, h);
      expect(r.w).toBe(r.h);
      expect(inside(r, w, h)).toBe(true);
      expect(r.w).toBe(Math.round(Math.min(w, h) * 0.62));
    }
  });

  it("centres horizontally and sits in the upper part of a portrait selfie", () => {
    const r = faceCropRect(1000, 2000);
    expect(r.x + r.w / 2).toBeCloseTo(500, 0);
    expect(r.y + r.h / 2).toBeLessThan(1000);
  });

  it("wraps a detected face box with a margin", () => {
    const face = { x: 400, y: 300, w: 200, h: 240 };
    const r = faceCropRect(1280, 960, face, { margin: 1.5, lift: 0 });
    expect(r.w).toBe(360);
    expect(r.x + r.w / 2).toBeCloseTo(500, 0);
    expect(r.y + r.h / 2).toBeCloseTo(420, 0);
    expect(r.x).toBeLessThanOrEqual(face.x);
    expect(r.x + r.w).toBeGreaterThanOrEqual(face.x + face.w);
  });

  it("clamps a face near the edge into the image", () => {
    const r = faceCropRect(800, 600, { x: 0, y: 0, w: 100, h: 100 }, { margin: 2 });
    expect(r).toEqual({ x: 0, y: 0, w: 200, h: 200 });
    const r2 = faceCropRect(800, 600, { x: 750, y: 550, w: 50, h: 50 }, { margin: 2 });
    expect(inside(r2, 800, 600)).toBe(true);
  });

  it("never gets bigger than the short side", () => {
    const r = faceCropRect(400, 300, { x: 50, y: 20, w: 300, h: 280 }, { margin: 3 });
    expect(r.w).toBe(300);
    expect(inside(r, 400, 300)).toBe(true);
  });

  it("ignores an empty face box", () => {
    expect(faceCropRect(1000, 1000, { x: 10, y: 10, w: 0, h: 0 })).toEqual(faceCropRect(1000, 1000));
  });

  it("throws on an image with no size", () => {
    expect(() => faceCropRect(0, 100)).toThrow();
  });
});

describe("pixel face helpers", () => {
  it("quantizes to the given number of levels", () => {
    const vals = new Set(Array.from({ length: 256 }, (_, i) => quantize(i, 4)));
    expect([...vals].sort((a, b) => a - b)).toEqual([0, 85, 170, 255]);
  });

  it("round mask keeps the centre and drops the corners", () => {
    expect(inCircle(7, 7, 14)).toBe(true);
    expect(inCircle(0, 0, 14)).toBe(false);
    expect(inCircle(13, 13, 14)).toBe(false);
  });
});
