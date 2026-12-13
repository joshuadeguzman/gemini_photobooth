import { describe, expect, it, vi } from "vitest";

async function limitWith(env: Record<string, string | undefined>) {
  vi.resetModules();
  for (const k of ["FREE_VIDEO_LIMIT", "FREE_VIDEO_LIMIT_ZAMBOANGA", "FREE_VIDEO_LIMIT_MANILA", "FREE_VIDEO_LIMIT_GEORGETOWN", "FREE_VIDEO_LIMIT_DANANG", "FREE_ROUND", "FREE_FILMS"]) delete process.env[k];
  Object.assign(process.env, env);
  return (await import("@/config/models")).FREE_FILMS;
}

describe("free film limit", () => {
  it("is off by default", async () => {
    expect((await limitWith({})).videos).toBe(0);
  });
  it("is off unless FREE_FILMS=on, whatever the limits say", async () => {
    expect((await limitWith({ FREE_VIDEO_LIMIT: "30", FREE_VIDEO_LIMIT_ZAMBOANGA: "30" })).videos).toBe(0);
    expect((await limitWith({ FREE_FILMS: "off", FREE_VIDEO_LIMIT_ZAMBOANGA: "30" })).videos).toBe(0);
  });
  it("a round's own limit wins over FREE_VIDEO_LIMIT", async () => {
    expect((await limitWith({ FREE_FILMS: "on", FREE_VIDEO_LIMIT: "0", FREE_VIDEO_LIMIT_ZAMBOANGA: "30" })).videos).toBe(30);
    expect((await limitWith({ FREE_FILMS: " On ", FREE_VIDEO_LIMIT: "5" })).videos).toBe(5);
    const m = await limitWith({ FREE_FILMS: "on", FREE_ROUND: "Manila", FREE_VIDEO_LIMIT_ZAMBOANGA: "30", FREE_VIDEO_LIMIT_MANILA: "12" });
    expect(m).toMatchObject({ round: "manila", videos: 12 });
  });
  it("gives George Town its own 30, apart from earlier rounds", async () => {
    const gt = await limitWith({ FREE_FILMS: "on", FREE_ROUND: "georgetown", FREE_VIDEO_LIMIT_ZAMBOANGA: "30", FREE_VIDEO_LIMIT_GEORGETOWN: "30" });
    expect(gt).toMatchObject({ round: "georgetown", videos: 30 });
  });
  it("gives Da Nang its own 30, apart from George Town", async () => {
    const dn = await limitWith({ FREE_FILMS: "on", FREE_ROUND: "danang", FREE_VIDEO_LIMIT_GEORGETOWN: "5", FREE_VIDEO_LIMIT_DANANG: "30" });
    expect(dn).toMatchObject({ round: "danang", videos: 30 });
  });
});
