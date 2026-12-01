import "server-only";

/**
 * Small per-IP rate limiter (sliding window, kept in this instance's memory).
 * On serverless each instance counts on its own, so this slows abuse rather than
 * stopping a distributed attack; pair it with a Vercel Firewall rule for that.
 *
 * Only on Vercel: there the platform sets x-forwarded-for, so it can be trusted.
 * On a local booth every guest shares one laptop (one address) and the header
 * would come from the client, so limits there would only block the booth itself.
 */
const hits = new Map<string, number[]>();

export function ipOf(req: Request): string {
  if (!process.env.VERCEL) return "local";
  return (req.headers.get("x-forwarded-for") ?? "").split(",")[0]!.trim() || req.headers.get("x-real-ip") || "unknown";
}

/** True if this IP may do `bucket` again: at most `max` times per `windowMs`. */
export function allow(req: Request, bucket: string, max: number, windowMs: number): boolean {
  if (!process.env.VERCEL) return true;
  const key = `${bucket}:${ipOf(req)}`;
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
  return true;
}
