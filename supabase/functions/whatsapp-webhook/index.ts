import { isSecureWebhookVerifyToken, safeCoexistenceEvents, safeStatusEvents, safeWebhookChallenge, verifyMetaSignature } from '../_shared/whatsapp-webhook.mjs';

const MAX_BODY_BYTES = 8 * 1024 * 1024;
const response = (status: number, body: string, contentType = 'application/json; charset=utf-8') => new Response(body, {
  status,
  headers: { 'content-type': contentType, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
});

Deno.serve(async (request: Request) => {
  if (request.method === 'GET') {
    const token=Deno.env.get('AUSTA_TEST_META_WEBHOOK_VERIFY_TOKEN')||'';
    if (!isSecureWebhookVerifyToken(token)) return response(503, JSON.stringify({ error: 'verification_not_configured' }));
    const challenge = safeWebhookChallenge(new URL(request.url).searchParams, token);
    return challenge === null ? response(403, JSON.stringify({ error: 'verification_failed' })) : response(200, challenge, 'text/plain; charset=utf-8');
  }
  if (request.method !== 'POST') return response(405, JSON.stringify({ error: 'method_not_allowed' }));
  const declaredLength = Number(request.headers.get('content-length') || '0');
  if (declaredLength > MAX_BODY_BYTES) return response(413, JSON.stringify({ error: 'payload_too_large' }));

  const rawBody = await request.text().catch(() => '');
  if (!rawBody || new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) return response(413, JSON.stringify({ error: 'payload_too_large' }));
  const appSecret = Deno.env.get('AUSTA_TEST_META_APP_SECRET') || '';
  if (!(await verifyMetaSignature(rawBody, request.headers.get('x-hub-signature-256') || '', appSecret))) {
    return response(401, JSON.stringify({ error: 'invalid_signature' }));
  }

  let payload: unknown;
  try { payload = JSON.parse(rawBody); } catch { return response(400, JSON.stringify({ error: 'invalid_payload' })); }
  const events = safeStatusEvents(payload);
  const phoneNumberId = Deno.env.get('AUSTA_TEST_META_PHONE_NUMBER_ID') || '';
  const expectedWabaId=Deno.env.get('AUSTA_TEST_META_WABA_ID')||'';
  const coexistence = safeCoexistenceEvents(payload, phoneNumberId, Math.floor(Date.now()/1000), expectedWabaId);
  if (coexistence.overflow) return response(413, JSON.stringify({ error: 'coexistence_payload_over_sync_limit' }));
  if (!events.length && !coexistence.messages.length && !coexistence.contacts.length && !coexistence.accountUpdates.length && !coexistence.historyProgress.length && !coexistence.historyNotices.length) return response(200, 'EVENT_RECEIVED', 'text/plain; charset=utf-8');

  const base = (Deno.env.get('SUPABASE_URL') || '').replace(/\/$/, '');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  if (!/^https:\/\/[a-z0-9.-]+$/i.test(base) || !serviceKey) return response(503, JSON.stringify({ error: 'webhook_store_not_configured' }));
  const rpc = async (name: string, data: Record<string,unknown>) => fetch(`${base}/rest/v1/rpc/${name}`, {
    method:'POST',headers:{apikey:serviceKey,authorization:`Bearer ${serviceKey}`,'content-type':'application/json','cache-control':'no-store'},
    body:JSON.stringify(data),signal:AbortSignal.timeout(30_000),
  }).catch(()=>null);
  if (coexistence.messages.length) {
    const stored=await rpc('austa_capture_whatsapp_coexistence_messages',{p_messages:coexistence.messages});
    if (!stored?.ok) return response(503, JSON.stringify({ error: 'coexistence_message_store_unavailable' }));
  }
  if (coexistence.contacts.length) {
    const stored=await rpc('austa_record_whatsapp_coexistence_contacts',{p_contacts:coexistence.contacts});
    if (!stored?.ok) return response(503, JSON.stringify({ error: 'coexistence_contact_store_unavailable' }));
  }
  const accountEvents=coexistence.accountUpdates.map(event=>({wabaId:event.wabaId,eventType:event.event,eventKey:`${event.event}:${event.timestamp||'unknown'}:${event.phoneNumber||''}:${event.ownerBusinessId||''}`,timestamp:event.timestamp,safeMetadata:{phone_number:event.phoneNumber,owner_business_id:event.ownerBusinessId}}));
  const historyEvents=coexistence.historyProgress.filter(event=>event.wabaId&&(!expectedWabaId||event.wabaId===expectedWabaId)).map(event=>({wabaId:event.wabaId,eventType:'HISTORY_SYNC_PROGRESS',eventKey:`phase:${event.phase}:chunk:${event.chunkOrder}:progress:${event.progress}`,timestamp:null,safeMetadata:{phase:event.phase,chunk_order:event.chunkOrder,progress:event.progress}}));
  const historyNotices=coexistence.historyNotices.filter(event=>event.wabaId&&(!expectedWabaId||event.wabaId===expectedWabaId)).map(event=>({wabaId:event.wabaId,eventType:'HISTORY_SHARING_DECLINED',eventKey:`history_sharing_declined:${event.code}`,timestamp:null,safeMetadata:{error_code:event.code}}));
  const records=[...accountEvents,...historyEvents,...historyNotices];
  if (records.length) {
    const stored=await rpc('austa_record_whatsapp_coexistence_events',{p_events:records});
    if (!stored?.ok) return response(503, JSON.stringify({ error: 'coexistence_event_store_unavailable' }));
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
