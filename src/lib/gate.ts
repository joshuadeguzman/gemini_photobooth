/**
 * Passcode gate. Off unless BOOTH_PASSCODE is set (set it on the deployment only).
 *
 * After the right passcode, the browser gets a cookie holding a PBKDF2 hash of
 * the passcode (never the passcode itself). PBKDF2 with many rounds makes the
 * cookie useless for guessing the passcode offline if it ever leaks. It lasts a
 * year, so people are asked once. Changing BOOTH_PASSCODE signs everyone out.
 *
 * Works in the proxy and in route handlers: Web Crypto only.
 */
export const GATE_COOKIE = "gpb_gate";
export const GATE_MAX_AGE = 60 * 60 * 24 * 365;
const ROUNDS = 150_000;

export function gatePasscode(): string | null {
  const p = process.env.BOOTH_PASSCODE?.trim();
  return p ? p : null;
}

const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join("");

let cached: { passcode: string; token: Promise<string> } | null = null;

/** The cookie value for a passcode. Slow on purpose, so it is computed once per instance and cached. */
export function gateToken(passcode: string): Promise<string> {
  if (cached?.passcode === passcode) return cached.token;
  const token = (async () => {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey("raw", enc.encode(passcode), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits(
      { name: "PBKDF2", hash: "SHA-256", salt: enc.encode("gemini-photobooth:gate:v2"), iterations: ROUNDS },
      key,
      256,
    );
    return hex(bits);
  })();
  cached = { passcode, token };
  return token;
}

/** Fast digest, only for comparing a typed passcode in constant time. */
export async function digest(s: string): Promise<string> {
  return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
}

/** Compare without leaking timing (both strings are hex digests of equal length). */
export function sameToken(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
