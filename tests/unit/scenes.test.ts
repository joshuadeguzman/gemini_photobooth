import { describe, expect, it } from "vitest";
import { SCENES } from "@/scenes";
import { EVENTS, isEventId } from "@/config/events";

/** Guard rails for anyone (or any agent) adding a scene. */
describe("scene registry", () => {
  it("has unique, URL-safe ids", () => {
    const ids = SCENES.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/);
  });

  it("every event id fits in a film name's tag (letters and digits)", () => {
    for (const e of EVENTS) expect(e.id).toMatch(/^[a-z][a-z0-9]{1,23}$/);
  });

  it("every event has places, and every place has a known event", () => {
    for (const e of EVENTS) expect(SCENES.filter((s) => s.event === e.id).length).toBeGreaterThan(0);
    for (const s of SCENES) expect(isEventId(s.event)).toBe(true);
  });

  for (const s of SCENES) {
    describe(s.id, () => {
      it("has the text fields", () => {
        for (const k of ["name", "move", "photoPrompt", "videoPrompt"] as const) expect(s[k].trim().length).toBeGreaterThan(3);
        expect(s.shirt).toMatch(/^#[0-9a-f]{6}$/i);
      });
      it("has 3 or 4 back layers ordered far to near", () => {
        const back = s.preview.layers.filter((l) => l.name !== "front");
        expect(back.length).toBeGreaterThanOrEqual(3);
        expect(back.length).toBeLessThanOrEqual(4);
        expect(back[0]!.name).toBe("sky");
        for (let i = 1; i < back.length; i++) expect(back[i]!.depth).toBeGreaterThanOrEqual(back[i - 1]!.depth);
      });
      it("prompts mention the camera", () => {
        expect(s.photoPrompt).toMatch(/shot|angle|lens|camera/i);
        expect(s.videoPrompt).toMatch(/camera|shot|pan|push|orbit|tracking|crane|handheld|dolly/i);
      });
      it("prompts do not repeat the shared rules", () => {
        for (const p of [s.photoPrompt, s.videoPrompt]) expect(p).not.toMatch(/recognizable|no added text|9:16|3:4/i);
      });
      it("hero position is finite", () => {
        for (const t of [0, 0.5, 1.3, 2.9, 4]) {
          const p = s.preview.heroAt(t);
          expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
        }
      });
    });
  }
});
