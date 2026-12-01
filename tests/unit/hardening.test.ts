import { afterEach, describe, expect, it, vi } from "vitest";
import { keyWorks } from "@/lib/server/keyCheck";
import { allow, ipOf } from "@/lib/server/rateLimit";
import { freeFilmsOn } from "@/lib/server/freeFilms";

const req = (h: Record<string, string> = {}) => new Request("http://x/api", { headers: h });

describe("key check before any job is created", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("rejects a key Google refuses, and remembers it", async () => {
    const f = vi.fn(async () => new Response("{}", { status: 400 }));
    vi.stubGlobal("fetch", f);
    expect(await keyWorks("fake-key-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa")).toBe(false);
    expect(await keyWorks("fake-key-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa")).toBe(false);
    expect(f).toHaveBeenCalledTimes(1); // cached
  });
  it("accepts a working key and doesn't block on Google trouble", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 200 })));
    expect(await keyWorks("good-key-bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb")).toBe(true);
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("network down"); }));
    expect(await keyWorks("another-key-cccccccccccccccccccccccccccccccc")).toBe(true);
  });
  it("never sends the key anywhere but Google, and refuses redirects", async () => {
    const f = vi.fn(async (_u: string, _o: RequestInit) => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", f);
    await keyWorks("check-host-dddddddddddddddddddddddddddddddddd");
    const [url, opts] = f.mock.calls[0]!;
    expect(String(url).startsWith("https://generativelanguage.googleapis.com/")).toBe(true);
    expect(opts.redirect).toBe("error");
  });
});

describe("rate limits", () => {
  afterEach(() => { delete process.env.VERCEL; });
  it("are off on a local booth, where every guest shares one laptop", () => {
    for (let i = 0; i < 50; i++) expect(allow(req(), "t-local", 2, 60_000)).toBe(true);
    expect(ipOf(req({ "x-forwarded-for": "1.2.3.4" }))).toBe("local"); // header not trusted locally
  });
  it("apply per address on Vercel", () => {
    process.env.VERCEL = "1";
    const a = req({ "x-forwarded-for": "203.0.113.5" });
    expect(allow(a, "t-vercel", 2, 60_000)).toBe(true);
    expect(allow(a, "t-vercel", 2, 60_000)).toBe(true);
    expect(allow(a, "t-vercel", 2, 60_000)).toBe(false);
    expect(allow(req({ "x-forwarded-for": "198.51.100.9" }), "t-vercel", 2, 60_000)).toBe(true);
  });
});

describe("free films need shared storage on Vercel", () => {
  afterEach(() => { delete process.env.VERCEL; delete process.env.GEMINI_API_KEY; delete process.env.BLOB_STORE_ID; });
  it("stay off on Vercel without a Blob store, even with a key and a limit", () => {
    process.env.VERCEL = "1";
    process.env.GEMINI_API_KEY = "booth-key-xxxxxxxxxxxxxxxxxxxxxxxx";
    expect(freeFilmsOn()).toBe(false);
  });
});
