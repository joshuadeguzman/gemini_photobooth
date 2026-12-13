import { afterEach, describe, expect, it, vi } from "vitest";

async function eventsWith(env: Record<string, string | undefined>) {
  vi.resetModules();
  for (const k of ["NEXT_PUBLIC_OPEN_EVENTS", "NEXT_PUBLIC_EVENT"]) delete process.env[k];
  Object.assign(process.env, env);
  return import("@/config/events");
}

afterEach(() => {
  for (const k of ["NEXT_PUBLIC_OPEN_EVENTS", "NEXT_PUBLIC_EVENT"]) delete process.env[k];
});

describe("open events", () => {
  it("every event is open by default", async () => {
    const m = await eventsWith({});
    expect(m.OPEN_EVENTS.map((e) => e.id)).toEqual(m.EVENTS.map((e) => e.id));
    expect(m.BOOTH_EVENT).toBe("danang");
  });
  it("NEXT_PUBLIC_OPEN_EVENTS closes the rest", async () => {
    const m = await eventsWith({ NEXT_PUBLIC_OPEN_EVENTS: " DaNang " });
    expect(m.OPEN_EVENTS.map((e) => e.id)).toEqual(["danang"]);
    expect(m.isOpenEvent("danang")).toBe(true);
    for (const id of ["georgetown", "zamboanga", "cebu"]) expect(m.isOpenEvent(id)).toBe(false);
  });
  it("keeps the order of EVENTS and ignores unknown ids", async () => {
    const m = await eventsWith({ NEXT_PUBLIC_OPEN_EVENTS: "cebu,nowhere,danang" });
    expect(m.OPEN_EVENTS.map((e) => e.id)).toEqual(["danang", "cebu"]);
    expect((await eventsWith({ NEXT_PUBLIC_OPEN_EVENTS: "nowhere" })).OPEN_EVENTS.length).toBe(4);
  });
  it("the booth opens on an open event even if the default is closed", async () => {
    const m = await eventsWith({ NEXT_PUBLIC_EVENT: "georgetown", NEXT_PUBLIC_OPEN_EVENTS: "cebu" });
    expect(m.DEFAULT_EVENT).toBe("georgetown");
    expect(m.BOOTH_EVENT).toBe("cebu");
  });
});
