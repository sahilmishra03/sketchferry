// Sketchferry API proxy (runs as a Vercel / Next.js serverless function).
//
// Browsers can't call api.excalidraw.com directly (CORS), so the app sends
// requests to /api/... on its own origin and this route forwards them.
// It is stateless on purpose:
//   - no database, no sessions, no login
//   - API keys are read from a request header, forwarded once, and never
//     stored or logged

import type { NextRequest } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Room for retries when Excalidraw rate-limits us.
export const maxDuration = 60;

const UPSTREAM = "https://api.excalidraw.com/api/v1";
// Only these upstream paths are forwarded, so this can't be used as an open
// proxy to anything else.
const ALLOWED_PATH = /^\/(scenes|collections)(\/[A-Za-z0-9_.%-]+(\/(content|link-sharing))?)?$/;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const json = (status: number, body: unknown) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

async function forward(method: string, target: string, key: string, body?: ArrayBuffer) {
  for (let attempt = 0; ; attempt++) {
    let upstream: Response;
    try {
      upstream = await fetch(target, {
        method,
        headers: {
          Authorization: "Bearer " + key,
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        body,
        cache: "no-store",
      });
    } catch (err) {
      // Flaky networks: retry connection failures and timeouts.
      if (attempt >= 3) throw err;
      await sleep(1000 * (attempt + 1));
      continue;
    }
    if (upstream.status !== 429 || attempt >= 3) return upstream;
    // Rate limited: wait as long as the API asks (capped), then try again.
    await sleep(Math.min(Number(upstream.headers.get("retry-after") || 5), 10) * 1000);
  }
}

async function handle(req: NextRequest) {
  // Keep the raw (still percent-encoded) path: "/api/scenes/x" -> "/scenes/x"
  const path = req.nextUrl.pathname.slice(4);
  if (!ALLOWED_PATH.test(path)) return json(404, { message: "Unknown API path" });

  const key = req.headers.get("x-excalidraw-key");
  if (!key) return json(400, { message: "Missing API key" });

  try {
    const hasBody = !["GET", "HEAD"].includes(req.method);
    const body = hasBody ? await req.arrayBuffer() : undefined;
    const upstream = await forward(req.method, UPSTREAM + path + req.nextUrl.search, key, body?.byteLength ? body : undefined);
    return new Response(await upstream.arrayBuffer(), {
      status: upstream.status,
      headers: {
        "Content-Type": upstream.headers.get("content-type") || "application/json",
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    const e = err as Error & { cause?: { code?: string; message?: string } };
    const cause = e.cause ? ` (${[e.cause.code, e.cause.message].filter(Boolean).join(" ")})` : "";
    // Log the error only: never the request headers, which contain the key.
    console.error(`proxy error ${req.method} ${path}: ${e.message}${cause}`);
    return json(502, { message: "Proxy error: " + e.message + cause });
  }
}

export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE };
