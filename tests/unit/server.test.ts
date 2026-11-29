import { afterEach, describe, expect, it } from "vitest";
import { boothKey, classifyError, parseImageDataUrl, resolveKey, userKey } from "@/lib/server/gemini";

const req = (h: Record<string, string> = {}) => new Request("http://x/api", { headers: h });
const KEY = "test-visitor-key-" + "x".repeat(30);

describe("resolveKey", () => {
  afterEach(() => { delete process.env.GEMINI_API_KEY; });
  it("uses the browser header when the server has no key", () => {
    expect(resolveKey(req({ "x-gemini-key": KEY }))).toBe(KEY);
  });
  it("never hands out the booth key for ordinary calls", () => {
    process.env.GEMINI_API_KEY = "server-key-0123456789abcdef";
    // The visitor's own key wins; the booth key is only spent through the free-film cap.
    expect(resolveKey(req({ "x-gemini-key": KEY }))).toBe(KEY);
    expect(userKey(req({ "x-gemini-key": KEY }))).toBe(KEY);
    expect(resolveKey(req())).toBeNull();
    expect(boothKey()).toBe("server-key-0123456789abcdef");
  });
  it("rejects missing or junk keys", () => {
    expect(resolveKey(req())).toBeNull();
    expect(resolveKey(req({ "x-gemini-key": "short" }))).toBeNull();
    expect(resolveKey(req({ "x-gemini-key": "has space " + "x".repeat(30) }))).toBeNull();
  });
});

describe("classifyError", () => {
  it("maps common failures", () => {
    expect(classifyError({ status: 400, message: "API key not valid. Please pass a valid API key." })).toBe("badkey");
    expect(classifyError({ status: 429, message: "RESOURCE_EXHAUSTED" })).toBe("quota");
    expect(classifyError({ status: 400, message: "Prompt blocked for safety" })).toBe("blocked");
    expect(classifyError({ status: 403, message: "PERMISSION_DENIED" })).toBe("billing");
    expect(classifyError(new Error("boom"))).toBe("server");
  });
});

describe("parseImageDataUrl", () => {
  it("accepts small images and rejects others", () => {
    expect(parseImageDataUrl("data:image/jpeg;base64,AAAA", 100)).toEqual({ mimeType: "image/jpeg", data: "AAAA" });
    expect(parseImageDataUrl("data:text/html;base64,AAAA", 100)).toBeNull();
    expect(parseImageDataUrl("data:image/png;base64," + "A".repeat(400), 100)).toBeNull();
    expect(parseImageDataUrl(42, 100)).toBeNull();
  });
});
