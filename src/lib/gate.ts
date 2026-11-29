/**
 * Passcode gate. Off unless BOOTH_PASSCODE is set (set it on the deployment only).
 *
 * After the right passcode, the browser gets a cookie holding a hash of the
 * passcode (never the passcode itself). It lasts a year, so people are asked
 * once. Changing BOOTH_PASSCODE changes the hash, which signs everyone out.
 *
 * Works in the proxy (edge-style runtime) and in route handlers: Web Crypto only.
 */
export const GATE_COOKIE = "pbc_gate";
export const GATE_MAX_AGE = 60 * 60 * 24 * 365;

export function gatePasscode(): string | null {
  const p = process.env.BOOTH_PASSCODE?.trim();
  return p ? p : null;
}

export async function gateToken(passcode: string): Promise<string> {
  const data = new TextEncoder().encode(`pixel-booth-cebu:gate:v1:${passcode}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Compare without leaking timing (both strings are hex digests of equal length). */
export function sameToken(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
