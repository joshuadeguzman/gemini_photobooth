import { GATE_COOKIE, GATE_MAX_AGE, gatePasscode, gateToken, sameToken } from "@/lib/gate";

export const dynamic = "force-dynamic";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** POST /api/unlock { passcode } -> sets the gate cookie (once per browser, for a year). */
export async function POST(req: Request): Promise<Response> {
  const passcode = gatePasscode();
  if (!passcode) return Response.json({ ok: true });

  let given = "";
  try {
    const body = (await req.json()) as { passcode?: unknown };
    given = typeof body.passcode === "string" ? body.passcode.slice(0, 200) : "";
  } catch {
    /* empty body */
  }
  const want = await gateToken(passcode);
  const got = await gateToken(given);
  if (!sameToken(got, want)) {
    await sleep(1000); // slow down guessing
    return Response.json({ ok: false, message: "That passcode is not right." }, { status: 401 });
  }
  const secure = new URL(req.url).protocol === "https:" ? "; Secure" : "";
  return Response.json(
    { ok: true },
    { headers: { "set-cookie": `${GATE_COOKIE}=${want}; Path=/; Max-Age=${GATE_MAX_AGE}; HttpOnly; SameSite=Lax${secure}` } },
  );
}
