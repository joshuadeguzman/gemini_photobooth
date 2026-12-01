import { afterEach, describe, expect, it } from "vitest";
import { digest, gatePasscode, gateToken, sameToken } from "@/lib/gate";

describe("passcode gate", () => {
  afterEach(() => { delete process.env.BOOTH_PASSCODE; });
  it("is off unless BOOTH_PASSCODE is set", () => {
    expect(gatePasscode()).toBeNull();
    process.env.BOOTH_PASSCODE = "  long-test-passcode  ";
    expect(gatePasscode()).toBe("long-test-passcode");
  });
  it("cookie token is a stable slow hash that never contains the passcode", async () => {
    const a = await gateToken("long-test-passcode");
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(await gateToken("long-test-passcode")).toBe(a);
    expect(await gateToken("other-passcode")).not.toBe(a);
    expect(a).not.toContain("long-test-passcode");
  });
  it("compares in constant time", async () => {
    expect(sameToken(await digest("x"), await digest("x"))).toBe(true);
    expect(sameToken(await digest("x"), await digest("y"))).toBe(false);
    expect(sameToken("ab", "abc")).toBe(false);
  });
});
