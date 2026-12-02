// Sketchferry API proxy
//
// Browsers can't call api.excalidraw.com directly (CORS), so the web app sends
// requests here and this server forwards them. It is stateless on purpose:
//   - no database, no sessions, no login
//   - API keys are read from a request header, forwarded once, and never
//     stored or logged
//
// Run:  node server.js   (Node 18+, no npm install needed)
// Env:  PORT             port to listen on (default 8787)
//       HOST             interface (default 0.0.0.0 when PORT is set, else 127.0.0.1)
//       ALLOWED_ORIGINS  comma-separated list of web origins allowed to call
//                        this server, e.g. https://sketchferry.vercel.app
//                        (default: http://localhost:3000)

const http = require("http");

const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || (process.env.PORT ? "0.0.0.0" : "127.0.0.1");
const UPSTREAM = "https://api.excalidraw.com/api/v1";
const ALLOWED = (process.env.ALLOWED_ORIGINS || "http://localhost:3000")
  .split(",")
  .map((s) => s.trim().replace(/\/$/, ""))
  .filter(Boolean);
const MAX_BODY = 50 * 1024 * 1024; // scenes with embedded images can be large
// Only these upstream paths are forwarded, so the server can't be used as an
// open proxy to anything else.
const ALLOWED_PATH = /^\/(scenes|collections)(\/[A-Za-z0-9_.%-]+(\/(content|link-sharing))?)?(\?.*)?$/;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function cors(req, res) {
  const origin = (req.headers.origin || "").replace(/\/$/, "");
  if (origin && (ALLOWED.includes("*") || ALLOWED.includes(origin))) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Excalidraw-Key");
    res.setHeader("Access-Control-Max-Age", "600");
  }
}

function json(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > MAX_BODY) throw Object.assign(new Error("Request body too large"), { status: 413 });
    chunks.push(c);
  }
  return chunks.length ? Buffer.concat(chunks) : undefined;
}

async function forward(method, target, key, body) {
  for (let attempt = 0; attempt < 5; attempt++) {
    let upstream;
    try {
      upstream = await fetch(target, {
        method,
        headers: {
          Authorization: "Bearer " + key,
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        body: ["GET", "HEAD"].includes(method) ? undefined : body,
      });
    } catch (err) {
      // Flaky networks: retry connection failures and timeouts.
      if (attempt === 4) throw err;
      console.warn(`upstream network error (attempt ${attempt + 1}/5): ${err.cause?.code || err.message}`);
      await sleep(1000 * (attempt + 1));
      continue;
    }
    if (upstream.status !== 429 || attempt === 4) return upstream;
    // Rate limited: wait as long as the API asks, then try again.
    await sleep(Math.min(Number(upstream.headers.get("retry-after") || 5), 60) * 1000);
  }
}

const server = http.createServer(async (req, res) => {
  cors(req, res);
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    return res.end();
  }

  try {
    if (req.url === "/" || req.url === "/health") {
      return json(res, 200, { ok: true, name: "sketchferry-server" });
    }

    if (!req.url.startsWith("/api/")) return json(res, 404, { message: "Not found" });

    const path = req.url.slice(4); // "/api/scenes?x" -> "/scenes?x"
    if (!ALLOWED_PATH.test(path)) return json(res, 404, { message: "Unknown API path" });

    const key = req.headers["x-excalidraw-key"];
    if (!key || typeof key !== "string") return json(res, 400, { message: "Missing API key" });

    const body = await readBody(req);
    const upstream = await forward(req.method, UPSTREAM + path, key, body);
    const buf = Buffer.from(await upstream.arrayBuffer());
    res.writeHead(upstream.status, {
      "Content-Type": upstream.headers.get("content-type") || "application/json",
      "Cache-Control": "no-store",
    });
    res.end(buf);
  } catch (err) {
    const cause = err.cause ? ` (${[err.cause.code, err.cause.message].filter(Boolean).join(" ")})` : "";
    // Log the error only: never the request headers, which contain the key.
    console.error(`proxy error ${req.method} ${req.url.split("?")[0]}: ${err.message}${cause}`);
    if (!res.headersSent) json(res, err.status || 502, { message: "Proxy error: " + err.message + cause });
    else res.end();
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Sketchferry server on http://${HOST === "0.0.0.0" ? "localhost" : HOST}:${PORT}`);
  console.log(`Allowed origins: ${ALLOWED.join(", ")}`);
});
