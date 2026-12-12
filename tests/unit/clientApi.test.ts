// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { GenError, startVideo } from "@/lib/client/api";

const req = { face: "data:image/jpeg;base64,AA", sceneId: "chewjetty", style: "pixel" as const, seconds: 4 };

async function errorFor(status: number, body: unknown): Promise<GenError> {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(body), { status })));
  return startVideo(req).then(() => { throw new Error("expected a failure"); }, (e: GenError) => e);
}

describe("startVideo errors", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("turns the Vercel Firewall's 429 into a friendly quota error", async () => {
    const e = await errorFor(429, { error: { code: "429", message: "Too Many Requests", id: "x" } });
    expect(e.kind).toBe("quota");
    expect(e.message).toMatch(/wait a few minutes/i);
  });

  it("keeps the app's own error kind and message", async () => {
    const e = await errorFor(429, { error: "free_gone", message: "The free films are all gone!" });
    expect(e).toMatchObject({ kind: "free_gone", message: "The free films are all gone!" });
  });
});
