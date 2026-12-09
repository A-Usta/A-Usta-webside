import { safeInboundMessages, safeStatusEvents, safeWebhookChallenge, verifyMetaSignature } from '../_shared/whatsapp-webhook.mjs';

const MAX_BODY_BYTES = 512 * 1024;
const response = (status: number, body: string, contentType = 'application/json; charset=utf-8') => new Response(body, {
  status,
  headers: { 'content-type': contentType, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
});

Deno.serve(async (request: Request) => {
  if (request.method === 'GET') {
    const challenge = safeWebhookChallenge(new URL(request.url).searchParams, Deno.env.get('META_WA_WEBHOOK_VERIFY_TOKEN') || '');
    return challenge === null ? response(403, JSON.stringify({ error: 'verification_failed' })) : response(200, challenge, 'text/plain; charset=utf-8');
  }
  if (request.method !== 'POST') return response(405, JSON.stringify({ error: 'method_not_allowed' }));
  const declaredLength = Number(request.headers.get('content-length') || '0');
  if (declaredLength > MAX_BODY_BYTES) return response(413, JSON.stringify({ error: 'payload_too_large' }));

  const rawBody = await request.text().catch(() => '');
  if (!rawBody || new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) return response(413, JSON.stringify({ error: 'payload_too_large' }));
  const appSecret = Deno.env.get('META_WA_APP_SECRET') || '';
  if (!(await verifyMetaSignature(rawBody, request.headers.get('x-hub-signature-256') || '', appSecret))) {
    return response(401, JSON.stringify({ error: 'invalid_signature' }));
  }

  let payload: unknown;
  try { payload = JSON.parse(rawBody); } catch { return response(400, JSON.stringify({ error: 'invalid_payload' })); }
  const events = safeStatusEvents(payload);
  const phoneNumberId = Deno.env.get('META_WA_PHONE_NUMBER_ID') || '';
  const inbound = safeInboundMessages(payload, phoneNumberId);
  if (!events.length && !inbound.length) return response(200, 'EVENT_RECEIVED', 'text/plain; charset=utf-8');

  const base = (Deno.env.get('SUPABASE_URL') || '').replace(/\/$/, '');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  if (!/^https:\/\/[a-z0-9.-]+$/i.test(base) || !serviceKey) return response(503, JSON.stringify({ error: 'status_store_not_configured' }));
  for (const message of inbound) {
    const stored = await fetch(`${base}/rest/v1/rpc/austa_capture_whatsapp_support_message`, {
      method: 'POST',
      headers: { apikey: serviceKey, authorization: `Bearer ${serviceKey}`, 'content-type': 'application/json', 'cache-control': 'no-store' },
      body: JSON.stringify({ p_provider_message_id:message.messageId, p_customer_phone:message.phone, p_customer_name:message.name, p_message_type:message.type, p_body:message.body, p_media_id:message.mediaId, p_media_mime_type:message.mimeType, p_media_filename:message.filename, p_message_at:message.timestamp }),
      signal: AbortSignal.timeout(8000),
    }).catch(() => null);
    if (!stored?.ok) return response(503, JSON.stringify({ error: 'support_store_unavailable' }));
  }
  for (const event of events) {
    const stored = await fetch(`${base}/rest/v1/rpc/austa_record_whatsapp_delivery_status`, {
      method: 'POST',
      headers: { apikey: serviceKey, authorization: `Bearer ${serviceKey}`, 'content-type': 'application/json', 'cache-control': 'no-store' },
      body: JSON.stringify({ p_provider_message_id: event.messageId, p_status: event.status, p_status_at: event.timestamp }),
      signal: AbortSignal.timeout(8000),
    }).catch(() => null);
    if (!stored?.ok) return response(503, JSON.stringify({ error: 'status_store_unavailable' }));
  }
  // Raw webhook bodies and secrets are never logged. Inbound support content is stored only
  // in the RLS-protected service-role inbox; OTP/auth flows do not call this support API.
  return response(200, 'EVENT_RECEIVED', 'text/plain; charset=utf-8');
});
