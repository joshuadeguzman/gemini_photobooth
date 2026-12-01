import { GATE_COOKIE, GATE_MAX_AGE, digest, gatePasscode, gateToken, sameToken } from "@/lib/gate";

export const dynamic = "force-dynamic";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Wrong tries per IP: after MAX_FAILS in WINDOW_MS the IP must wait. Kept in this
 * instance's memory, so it slows guessing rather than stopping a determined,
 * distributed attack. A long passcode is the real protection.
 */
const MAX_FAILS = 8;
const WINDOW_MS = 10 * 60 * 1000;
const fails = new Map<string, { n: number; since: number }>();

/** Trust x-forwarded-for only on Vercel, where the platform sets it. */
function ipOf(req: Request): string {
  if (!process.env.VERCEL) return "local";
  return (req.headers.get("x-forwarded-for") ?? "").split(",")[0]!.trim() || req.headers.get("x-real-ip") || "unknown";
}

/** POST /api/unlock { passcode } -> sets the gate cookie (once per browser, for a year). */
export async function POST(req: Request): Promise<Response> {
  const passcode = gatePasscode();
  if (!passcode) return Response.json({ ok: true });

  const ip = ipOf(req);
  const now = Date.now();
  const f = fails.get(ip);
  if (f && now - f.since > WINDOW_MS) fails.delete(ip);
  if ((fails.get(ip)?.n ?? 0) >= MAX_FAILS) {
    return Response.json({ ok: false, message: "Too many tries. Wait a few minutes and try again." }, { status: 429 });
  }

  let given = "";
  try {
    const body = (await req.json()) as { passcode?: unknown };
    given = typeof body.passcode === "string" ? body.passcode.slice(0, 200) : "";
  } catch {
    /* empty body */
  }
  if (!sameToken(await digest(given), await digest(passcode))) {
    const cur = fails.get(ip) ?? { n: 0, since: now };
    fails.set(ip, { n: cur.n + 1, since: cur.since });
    await sleep(1000); // slow down guessing
    return Response.json({ ok: false, message: "That passcode is not right." }, { status: 401 });
  }
  fails.delete(ip);
  const secure = new URL(req.url).protocol === "https:" ? "; Secure" : "";
  return Response.json(
    { ok: true },
    { headers: { "set-cookie": `${GATE_COOKIE}=${await gateToken(passcode)}; Path=/; Max-Age=${GATE_MAX_AGE}; HttpOnly; SameSite=Lax${secure}` } },
  );
}
