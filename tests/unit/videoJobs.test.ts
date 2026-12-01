import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/* A fake Vercel Blob store kept in a Map, so Blob mode can be tested offline. */
const blobs = new Map<string, { body: string | Buffer; url: string }>();
vi.mock("@vercel/blob", () => ({
  put: vi.fn(async (pathname: string, body: string | Buffer, o: { addRandomSuffix?: boolean }) => {
    const name = o.addRandomSuffix ? pathname.replace(/(\.\w+)$/, "-RAND$1") : pathname;
    const url = `https://blob.test/${name}`;
    blobs.set(name, { body, url });
    return { url, pathname: name };
  }),
  get: vi.fn(async (pathname: string) => {
    const b = blobs.get(pathname);
    if (!b) return null;
    return { statusCode: 200, stream: new Response(b.body as string).body };
  }),
  setTtl: vi.fn(async () => ({})),
  list: vi.fn(async () => ({ blobs: [], hasMore: false })),
  copy: vi.fn(async (_from: string, to: string) => ({ url: `https://blob.test/${to}` })),
}));

/* Compression is tested on its own (compress.test.ts); skip ffmpeg here. */
vi.mock("@/lib/server/compress", () => ({
  compressVideo: async (v: Buffer) => ({ video: v, compressed: false }),
  blurhashOf: async () => "LEHV6nWB2yk8pyo0adR*.7kCMdnj",
}));

/* waitUntil: collect the background work so tests can await it. */
const pending: Promise<unknown>[] = [];
vi.mock("@vercel/functions", () => ({ waitUntil: (p: Promise<unknown>) => pending.push(p) }));

/* A fake Omni: controlled per test. */
let omni: () => Promise<unknown> = async () => ({ status: "completed", output_video: { data: Buffer.from("MP4DATA").toString("base64"), mime_type: "video/mp4" } });
vi.mock("@/lib/server/gemini", async (orig) => {
  const real = await orig<typeof import("@/lib/server/gemini")>();
  return { ...real, client: () => ({ interactions: { create: () => omni() } }) };
});

const { getJob, runningJobFor, startVideoJob } = await import("@/lib/server/videoJobs");
const { takeMemoryVideo } = await import("@/lib/server/storage");

const args = { key: "k".repeat(30), clientId: "browser-1234", prompt: "p", face: { mimeType: "image/jpeg", data: "AAAA" }, seconds: 4, sceneId: "vinta", style: "pixel" };
const settle = async () => { await Promise.all(pending.splice(0)); };

for (const mode of ["memory", "blob"] as const) {
  describe(`video jobs (${mode})`, () => {
    beforeEach(() => {
      blobs.clear();
      if (mode === "blob") process.env.BLOB_READ_WRITE_TOKEN = "test";
      else delete process.env.BLOB_READ_WRITE_TOKEN;
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
    });
    afterEach(() => { delete process.env.BLOB_READ_WRITE_TOKEN; });

    it("runs a job to done and hands over the video", async () => {
      let release!: () => void;
      const gate = new Promise<void>((r) => (release = r));
      const ok = omni;
      omni = async () => { await gate; return ok(); };
      const job = await startVideoJob(args);
      expect((await getJob(job.id))?.status).toBe("running");
      expect((await runningJobFor(args.clientId))?.id).toBe(job.id);
      release();
      await settle();
      omni = ok;
      const done = await getJob(job.id);
      expect(done?.status).toBe("done");
      expect(await runningJobFor(args.clientId)).toBeNull(); // lock released
      if (mode === "blob") {
        expect(done?.videoUrl).toMatch(/^https:\/\/blob\.test\/jobs\/.*-RAND\.mp4$/);
        expect(done?.blurhash).toBe("LEHV6nWB2yk8pyo0adR*.7kCMdnj"); // preview kept for the gallery
        expect(JSON.stringify(done)).not.toContain(args.key); // key never stored
      } else {
        expect(takeMemoryVideo(job.id)?.toString()).toBe("MP4DATA");
      }
    });

    it("records a refusal as blocked", async () => {
      omni = async () => ({ status: "completed" }); // no video
      const job = await startVideoJob({ ...args, clientId: "browser-5678" });
      await settle();
      expect(await getJob(job.id)).toMatchObject({ status: "failed", error: "blocked" });
      omni = async () => ({ status: "completed", output_video: { data: Buffer.from("MP4DATA").toString("base64") } });
    });

    it("records an API error without the key", async () => {
      omni = async () => { throw Object.assign(new Error(`bad key ${args.key}`), { status: 400, message: `API key not valid ${args.key}` }); };
      const job = await startVideoJob({ ...args, clientId: "browser-9999" });
      await settle();
      const j = await getJob(job.id);
      expect(j).toMatchObject({ status: "failed", error: "badkey" });
      expect(JSON.stringify(j)).not.toContain(args.key);
      omni = async () => ({ status: "completed", output_video: { data: Buffer.from("MP4DATA").toString("base64") } });
    });
  });
}

describe("Range pieces", async () => {
  const { clampRange, CHUNK } = await import("@/lib/server/storage");
  it("caps every piece at CHUNK bytes", () => {
    expect(clampRange("bytes=0-")).toEqual({ start: 0, end: CHUNK - 1 });
    expect(clampRange("bytes=0-", 1000)).toEqual({ start: 0, end: 999 });
    expect(clampRange(`bytes=${CHUNK}-`, CHUNK * 2 + 5)).toEqual({ start: CHUNK, end: CHUNK * 2 - 1 });
    expect(clampRange("bytes=10-20", 1000)).toEqual({ start: 10, end: 20 });
    expect(clampRange("bytes=-100", 1000)).toEqual({ start: 900, end: 999 });
    expect(clampRange(null)).toEqual({ start: 0, end: CHUNK - 1 });
  });
});

describe("failure reasons", () => {
  it("tells onFail why the job failed, so free slots are only returned when nothing was billed", async () => {
    delete process.env.BLOB_READ_WRITE_TOKEN;
    const kinds: string[] = [];
    omni = async () => { throw Object.assign(new Error("API key not valid"), { status: 400 }); };
    await startVideoJob({ ...args, clientId: "browser-kind-1", onFail: async (k) => { kinds.push(k); } });
    await settle();
    omni = async () => { throw Object.assign(new Error("request timed out"), { name: "AbortError" }); };
    await startVideoJob({ ...args, clientId: "browser-kind-2", onFail: async (k) => { kinds.push(k); } });
    await settle();
    expect(kinds).toEqual(["badkey", "timeout"]);
    omni = async () => ({ status: "completed", output_video: { data: Buffer.from("MP4DATA").toString("base64") } });
  });
});

describe("free slot after generation", () => {
  it("is kept when the video was made but storing it failed", async () => {
    delete process.env.BLOB_READ_WRITE_TOKEN;
    process.env.BLOB_READ_WRITE_TOKEN = "test"; // blob mode, so saveVideo uses the (mocked) put
    const blob = await import("@vercel/blob");
    const put = blob.put as unknown as ReturnType<typeof vi.fn>;
    const real = put.getMockImplementation()!;
    put.mockImplementation(async (path: string, ...rest: unknown[]) => {
      if (path.endsWith(".mp4")) throw new Error("storage unavailable");
      return (real as (...a: unknown[]) => unknown)(path, ...rest);
    });
    const kinds: string[] = [];
    await startVideoJob({ ...args, clientId: "browser-gen-0001", onFail: async (k) => { kinds.push(k); } });
    await settle();
    put.mockImplementation(real);
    delete process.env.BLOB_READ_WRITE_TOKEN;
    expect(kinds).toEqual(["after_generation"]);
  });
});

describe("job record", () => {
  it("remembers the place and style, so the gallery can't be told otherwise", async () => {
    const job = await startVideoJob({ ...args, clientId: "browser-scene-1" });
    expect(job).toMatchObject({ sceneId: "vinta", style: "pixel" });
  });
});
