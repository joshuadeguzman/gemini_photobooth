import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/* A fake Blob store that, like the real one, refuses to overwrite when allowOverwrite is false. */
const store = new Map<string, string>();
vi.mock("@vercel/blob", () => ({
  put: vi.fn(async (pathname: string, body: string, o: { allowOverwrite?: boolean }) => {
    await new Promise((r) => setTimeout(r, Math.random() * 5)); // let concurrent claims interleave
    if (o.allowOverwrite === false && store.has(pathname)) throw new Error("This blob already exists");
    store.set(pathname, body);
    return { url: `https://blob.test/${pathname}`, pathname };
  }),
  get: vi.fn(async (pathname: string) => (store.has(pathname) ? { statusCode: 200, stream: new Response(store.get(pathname)).body } : null)),
  list: vi.fn(async ({ prefix }: { prefix: string }) => ({
    blobs: [...store.keys()].filter((k) => k.startsWith(prefix)).map((pathname) => ({ pathname })),
    hasMore: false,
  })),
  del: vi.fn(async (paths: string[]) => { for (const p of paths) store.delete(p); }),
  copy: vi.fn(),
  setTtl: vi.fn(),
}));

process.env.GEMINI_API_KEY = "booth-key-for-tests-0000000000";
process.env.FREE_VIDEO_LIMIT = "20"; // free films are off by default; turn them on for these tests
const { claimFreeFilm, freeStatus, releaseFreeFilm } = await import("@/lib/server/freeFilms");
const { FREE_FILMS } = await import("@/config/models");

const g = globalThis as unknown as { __gpbFree?: { slots: Set<number>; devices: Set<string> } };

for (const mode of ["memory", "blob"] as const) {
  describe(`free films (${mode})`, () => {
    beforeEach(() => {
      store.clear();
      g.__gpbFree?.slots.clear();
      g.__gpbFree?.devices.clear();
      if (mode === "blob") process.env.BLOB_STORE_ID = "store_test";
      else delete process.env.BLOB_STORE_ID;
    });
    afterEach(() => { delete process.env.BLOB_STORE_ID; });

    it(`never gives more than ${FREE_FILMS.videos}, even when everyone presses at once`, async () => {
      const crowd = FREE_FILMS.videos + 10;
      const results = await Promise.all(Array.from({ length: crowd }, (_, i) => claimFreeFilm(`device-${String(i).padStart(4, "0")}`)));
      const ok = results.filter((r) => r.ok);
      expect(ok).toHaveLength(FREE_FILMS.videos);
      expect(new Set(ok.map((r) => (r.ok ? r.slot : 0))).size).toBe(FREE_FILMS.videos); // every slot distinct
      expect(results.filter((r) => !r.ok && r.reason === "free_gone")).toHaveLength(10);
    });

    it("gives one free film per device", async () => {
      expect((await claimFreeFilm("device-aaaa1111")).ok).toBe(true);
      expect(await claimFreeFilm("device-aaaa1111")).toEqual({ ok: false, reason: "free_used" });
      expect((await freeStatus("device-aaaa1111")).usedHere).toBe(true);
      expect((await freeStatus("device-bbbb2222")).usedHere).toBe(false);
    });

    it("gives the slot back when Gemini fails", async () => {
      const c = await claimFreeFilm("device-cccc3333");
      expect(c.ok).toBe(true);
      const before = (await freeStatus(null)).left;
      if (c.ok) await releaseFreeFilm("device-cccc3333", c.slot);
      expect((await freeStatus(null)).left).toBe(before + 1);
      expect((await claimFreeFilm("device-cccc3333")).ok).toBe(true); // can try again
    });

    it("reuses a released slot even when it is far from the end", async () => {
      const claims = [];
      for (let i = 0; i < FREE_FILMS.videos; i++) claims.push(await claimFreeFilm(`device-fill-${String(i).padStart(4, "0")}`));
      expect(await claimFreeFilm("device-late-0001")).toEqual({ ok: false, reason: "free_gone" });
      const third = claims[2]!;
      if (third.ok) await releaseFreeFilm(`device-fill-0002`, third.slot); // an early slot comes back
      const again = await claimFreeFilm("device-late-0002");
      expect(again.ok).toBe(true);
      if (third.ok && again.ok) expect(again.slot).toBe(third.slot);
    });

    it("reports how many are left", async () => {
      await claimFreeFilm("device-dddd4444");
      await claimFreeFilm("device-eeee5555");
      const s = await freeStatus(null);
      expect(s).toMatchObject({ on: true, limit: FREE_FILMS.videos, left: FREE_FILMS.videos - 2, seconds: 4 });
    });
  });
}

describe("free films without a booth key", () => {
  it("are off", async () => {
    const saved = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    expect(await claimFreeFilm("device-ffff6666")).toEqual({ ok: false, reason: "free_gone" });
    expect((await freeStatus(null)).on).toBe(false);
    process.env.GEMINI_API_KEY = saved;
  });
});
