import { describe, expect, it, vi } from "vitest";

async function limitWith(env: Record<string, string | undefined>) {
  vi.resetModules();
  for (const k of ["FREE_VIDEO_LIMIT", "FREE_VIDEO_LIMIT_ZAMBOANGA", "FREE_VIDEO_LIMIT_MANILA", "FREE_ROUND"]) delete process.env[k];
  Object.assign(process.env, env);
  return (await import("@/config/models")).FREE_FILMS;
}

describe("free film limit", () => {
  it("is off by default", async () => {
    expect((await limitWith({})).videos).toBe(0);
  });
  it("a round's own limit wins over FREE_VIDEO_LIMIT", async () => {
    expect((await limitWith({ FREE_VIDEO_LIMIT: "0", FREE_VIDEO_LIMIT_ZAMBOANGA: "30" })).videos).toBe(30);
    expect((await limitWith({ FREE_VIDEO_LIMIT: "5" })).videos).toBe(5);
    const m = await limitWith({ FREE_ROUND: "Manila", FREE_VIDEO_LIMIT_ZAMBOANGA: "30", FREE_VIDEO_LIMIT_MANILA: "12" });
    expect(m).toMatchObject({ round: "manila", videos: 12 });
  });
});
