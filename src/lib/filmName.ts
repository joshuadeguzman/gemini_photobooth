/**
 * Film file names carry their own BlurHash, so the gallery gets every preview
 * from the file listing alone (no extra storage reads per film):
 *
 *   gemini-photobooth-<place>-<style>-<tag>-<YYYYMMDD-HHMMSS>-bh<38 chars>.mp4
 *
 * A BlurHash uses characters that aren't safe in file names (#, %, :, ...), so
 * it is stored base64url-encoded. With 3x4 components a BlurHash is always 28
 * characters, which encodes to exactly 38. Both server and browser use this.
 */
export const BH_COMPONENTS = { x: 3, y: 4 } as const;
const BH_LEN = 38;
const BH_RE = new RegExp(`-bh([A-Za-z0-9_-]{${BH_LEN}})(?=(?:-[A-Za-z0-9]{16,})?\\.mp4$)`);

function toB64url(s: string): string {
  const b64 = typeof btoa === "function" ? btoa(s) : Buffer.from(s, "latin1").toString("base64");
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64url(s: string): string {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/");
  return typeof atob === "function" ? atob(b64) : Buffer.from(b64, "base64").toString("latin1");
}

/** Insert a BlurHash into a film name, before ".mp4". */
export function withBlurhash(name: string, blurhash: string | null | undefined): string {
  if (!blurhash) return name;
  const enc = toB64url(blurhash);
  if (enc.length !== BH_LEN) return name; // unexpected size: leave the name alone
  return name.replace(/\.mp4$/, `-bh${enc}.mp4`);
}

/** Read the BlurHash back out, and the name without it (for parsing place, style, time). */
export function splitBlurhash(name: string): { name: string; blurhash: string | null } {
  const m = BH_RE.exec(name);
  if (!m) return { name, blurhash: null };
  try {
    return { name: name.replace(m[0], ""), blurhash: fromB64url(m[1]!) };
  } catch {
    return { name, blurhash: null };
  }
}
