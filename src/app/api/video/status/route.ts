import { FRIENDLY } from "@/lib/server/gemini";
import { getJob } from "@/lib/server/videoJobs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/video/status?id=<job id> -> { status, elapsedMs, error?, message? } */
export async function GET(req: Request): Promise<Response> {
  const id = new URL(req.url).searchParams.get("id") ?? "";
  const job = /^[0-9a-f-]{36}$/.test(id) ? getJob(id) : undefined;
  if (!job) return Response.json({ status: "missing" }, { status: 404 });
  const end = job.finishedAt ?? Date.now();
  return Response.json(
    {
      status: job.status,
      elapsedMs: end - job.startedAt,
      ...(job.error ? { error: job.error, message: FRIENDLY[job.error] } : {}),
    },
    { headers: { "cache-control": "no-store" } },
  );
}
