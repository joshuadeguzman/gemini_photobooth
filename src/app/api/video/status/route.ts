import { FRIENDLY, type ErrorKind } from "@/lib/server/gemini";
import { getJob } from "@/lib/server/videoJobs";
import { allow } from "@/lib/server/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/video/status?id=<job id> -> { status, elapsedMs, error?, message? } */
export async function GET(req: Request): Promise<Response> {
  if (!allow(req, "status", 120, 60_000)) return Response.json({ status: "running", elapsedMs: 0 }, { status: 429 });
  const id = new URL(req.url).searchParams.get("id") ?? "";
  const job = /^[0-9a-f-]{36}$/.test(id) ? await getJob(id) : null;
  if (!job) return Response.json({ status: "missing" }, { status: 404 });
  const end = job.finishedAt ?? Date.now();
  const kind = job.error as ErrorKind | undefined;
  return Response.json(
    {
      status: job.status,
      elapsedMs: end - job.startedAt,
      ...(kind ? { error: kind, message: FRIENDLY[kind] ?? FRIENDLY.server } : {}),
    },
    { headers: { "cache-control": "no-store" } },
  );
}
