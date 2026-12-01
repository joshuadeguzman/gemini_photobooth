import { NextResponse, type NextRequest } from "next/server";
import { GATE_COOKIE, gatePasscode, gateToken, sameToken } from "@/lib/gate";

/**
 * Next.js proxy (formerly middleware): the passcode gate.
 * With BOOTH_PASSCODE unset (local dev) every request passes.
 * Otherwise pages redirect to /unlock and API routes answer 401 until the
 * browser has the gate cookie.
 */
export async function proxy(req: NextRequest) {
  const passcode = gatePasscode();
  if (!passcode) return NextResponse.next();

  const token = req.cookies.get(GATE_COOKIE)?.value ?? "";
  if (token && sameToken(token, await gateToken(passcode))) return NextResponse.next();

  const { pathname, search } = req.nextUrl;
  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "locked", message: "Enter the booth passcode first." }, { status: 401 });
  }
  const url = req.nextUrl.clone();
  url.pathname = "/unlock";
  url.search = `?next=${encodeURIComponent(pathname + search)}`;
  return NextResponse.redirect(url);
}

export const config = {
  // Everything except the unlock page and its API, Next.js assets and static files.
  matcher: ["/((?!unlock|api/unlock|terms$|privacy$|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|svg|ico|webp|woff2?)$).*)"],
};
