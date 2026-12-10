import type { FastifyInstance } from "fastify";

type ProxyOptions = { fetchImpl?: typeof fetch; env?: NodeJS.ProcessEnv };
const BODY_LIMIT = 8 * 1024 * 1024;
const TEST_SUPABASE_HOST = "xnhxneziasqthkhhntkv.supabase.co";

function testWebhookTarget(env: NodeJS.ProcessEnv) {
  if (env.AUSTA_ENV?.trim().toLowerCase() !== "test") return null;
  let supabase: URL;
  try { supabase = new URL(env.SUPABASE_URL || ""); } catch { return null; }
  if (supabase.protocol !== "https:" || supabase.hostname.toLowerCase() !== TEST_SUPABASE_HOST || supabase.port || supabase.username || supabase.password) return null;
  return new URL("/functions/v1/whatsapp-webhook", supabase.origin);
}

export async function whatsappWebhookProxyRoutes(app: FastifyInstance, options: ProxyOptions = {}) {
  const env = options.env ?? process.env;
  const fetchImpl = options.fetchImpl ?? fetch;

  // Keep raw body parsing isolated to the webhook routes. The edge function verifies
  // Meta's HMAC over the original bytes before processing or storing anything.
  await app.register(async (scope) => {
    scope.addContentTypeParser("application/json", { parseAs: "buffer", bodyLimit: BODY_LIMIT }, (_request, body, done) => done(null, body));
    scope.get("/webhooks/whatsapp", async (request, reply) => {
      const target = testWebhookTarget(env);
      if (!target) return reply.code(404).header("cache-control", "no-store").send({ error: "webhook_unavailable" });
      target.search = new URL(request.url, "https://render.invalid").search;
      const upstream = await fetchImpl(target, { method: "GET", signal: AbortSignal.timeout(10_000) }).catch(() => null);
      if (!upstream) return reply.code(502).header("cache-control", "no-store").send({ error: "webhook_upstream_unavailable" });
      const body = await upstream.text();
      return reply.code(upstream.status).header("cache-control", "no-store").type(upstream.headers.get("content-type")?.startsWith("text/plain") ? "text/plain; charset=utf-8" : "application/json; charset=utf-8").send(body);
    });
    scope.post("/webhooks/whatsapp", async (request, reply) => {
      const target = testWebhookTarget(env);
      if (!target) return reply.code(404).header("cache-control", "no-store").send({ error: "webhook_unavailable" });
      const raw = request.body;
      if (!Buffer.isBuffer(raw) || raw.length === 0 || raw.length > BODY_LIMIT) return reply.code(413).header("cache-control", "no-store").send({ error: "payload_too_large" });
      const signature = request.headers["x-hub-signature-256"];
      if (typeof signature !== "string" || !/^sha256=[a-f0-9]{64}$/i.test(signature)) return reply.code(401).header("cache-control", "no-store").send({ error: "invalid_signature" });
      const upstream = await fetchImpl(target, {
        method: "POST", headers: { "content-type": "application/json", "x-hub-signature-256": signature }, body: Uint8Array.from(raw).buffer,
        signal: AbortSignal.timeout(15_000),
      }).catch(() => null);
      if (!upstream) return reply.code(502).header("cache-control", "no-store").send({ error: "webhook_upstream_unavailable" });
      const body = await upstream.text();
      return reply.code(upstream.status).header("cache-control", "no-store").type(upstream.headers.get("content-type")?.startsWith("text/plain") ? "text/plain; charset=utf-8" : "application/json; charset=utf-8").send(body);
    });
  });
}
