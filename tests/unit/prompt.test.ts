import { describe, expect, it } from "vitest";
import { buildPrompt } from "@/lib/prompt";
import { PROMPT_PARTS, STYLES, STYLE_IDS } from "@/config/prompts";
import { IMAGE_MODEL, VIDEO_MODEL } from "@/config/models";
import { SCENES } from "@/scenes";

describe("buildPrompt", () => {
  for (const scene of SCENES) {
    for (const style of STYLE_IDS) {
      it(`photo: ${scene.id} / ${style}`, () => {
        const p = buildPrompt({ scene, style, out: "photo" });
        expect(p.text.startsWith("Start from the face of the person")).toBe(true);
        expect(p.text).toContain(scene.photoPrompt);
        expect(p.text).toContain(STYLES[style].line);
        expect(p.text).toContain("Keep their face clearly recognizable");
        expect(p.text).toContain("One main character");
        expect(p.text).toContain("No added text");
        expect(p.text).toContain("Portrait 3:4");
        expect(p.model).toContain(IMAGE_MODEL.id);
      });

      it(`video: ${scene.id} / ${style}`, () => {
        const p = buildPrompt({ scene, style, out: "video", seconds: 6 });
        expect(p.text.startsWith("A 6-second vertical 9:16 video. Start from the face")).toBe(true);
        expect(p.text).toContain(scene.videoPrompt);
        expect(p.text).toContain("the same in every frame");
        expect(p.text).toContain("One main character");
        expect(p.text).toContain("No added text");
        expect(p.text).toContain(STYLES[style].line);
        expect(p.model).toContain(VIDEO_MODEL.id);
        expect(p.model).toContain("6 seconds");
      });
    }
  }

  it("defaults video length from config", () => {
    const p = buildPrompt({ scene: SCENES[0]!, style: "real", out: "video" });
    expect(p.text).toContain(`A ${VIDEO_MODEL.defaultSeconds}-second`);
  });

  it("collapses whitespace and is deterministic", () => {
    const scene = { photoPrompt: "  lots   of\n space ", videoPrompt: "x" };
    const a = buildPrompt({ scene, style: "comic", out: "photo" });
    expect(a.text).not.toMatch(/\s{2,}/);
    expect(buildPrompt({ scene, style: "comic", out: "photo" })).toEqual(a);
  });

  it("rejects an unknown style", () => {
    expect(() => buildPrompt({ scene: SCENES[0]!, style: "oil" as never, out: "photo" })).toThrow();
  });

  it("opening text comes from config", () => {
    expect(buildPrompt({ scene: SCENES[0]!, style: "pixel", out: "photo" }).text.startsWith(PROMPT_PARTS.photoOpening)).toBe(true);
  });
});

import { IMAGE_PRICES, estimateVideoUsd, videoUsdPerSecond } from "@/config/models";

describe("cost config", () => {
  it("uses just-enough quality: 1K photos and 720p video", () => {
    expect(IMAGE_MODEL.imageSize).toBe("1K");
    expect(VIDEO_MODEL.resolution).toBe("720p");
    expect(IMAGE_MODEL.usdPerImage).toBe(IMAGE_PRICES["1K"]);
  });
  it("video price follows the token table", () => {
    expect(videoUsdPerSecond("360p")).toBeCloseTo(0.0232, 4);
    expect(videoUsdPerSecond("720p")).toBeCloseTo(0.0695, 4);
    expect(videoUsdPerSecond("1080p")).toBeCloseTo(0.1043, 4);
    expect(estimateVideoUsd(4)).toBe(0.28);
    expect(estimateVideoUsd(8)).toBe(0.56);
  });
});
