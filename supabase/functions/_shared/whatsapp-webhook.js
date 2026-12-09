const textEncoder = new TextEncoder();

export function safeStatusEvents(payload, nowSeconds = Math.floor(Date.now() / 1000)) {
  if (!payload || payload.object !== 'whatsapp_business_account' || !Array.isArray(payload.entry) || payload.entry.length > 100) return [];
  const events = [];
  for (const entry of payload.entry) {
    if (!Array.isArray(entry?.changes) || entry.changes.length > 50) continue;
    for (const change of entry.changes) {
      const statuses = change?.field === 'messages' ? change?.value?.statuses : null;
      if (!Array.isArray(statuses)) continue;
      for (const status of statuses) {
        const id = typeof status?.id === 'string' ? status.id : '';
        const value = typeof status?.status === 'string' ? status.status : '';
        const rawTimestamp = typeof status?.timestamp === 'string' ? status.timestamp : '';
        if (!/^wamid\.[A-Za-z0-9._:-]{8,250}$/.test(id) || !['sent', 'delivered', 'read', 'failed'].includes(value) || !/^\d{1,12}$/.test(rawTimestamp)) continue;
        const timestampSeconds = Number(rawTimestamp);
        if (!Number.isSafeInteger(timestampSeconds) || timestampSeconds < 946684800 || timestampSeconds > nowSeconds + 300) continue;
        events.push({ messageId: id, status: value, timestamp: new Date(timestampSeconds * 1000).toISOString() });
        if (events.length >= 250) return events;
      }
    }
  }
  return events;
}

export async function verifyMetaSignature(rawBody, suppliedHeader, appSecret) {
  if (typeof suppliedHeader !== 'string' || !/^sha256=[a-f0-9]{64}$/i.test(suppliedHeader) || typeof appSecret !== 'string' || appSecret.length < 16) return false;
  const key = await crypto.subtle.importKey('raw', textEncoder.encode(appSecret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const expected = new Uint8Array(await crypto.subtle.sign('HMAC', key, textEncoder.encode(rawBody)));
  const hex = Array.from(expected, byte => byte.toString(16).padStart(2, '0')).join('');
  const supplied = suppliedHeader.slice(7).toLowerCase();
  let diff = 0;
  for (let index = 0; index < hex.length; index++) diff |= hex.charCodeAt(index) ^ supplied.charCodeAt(index);
  return diff === 0;
}

export function safeWebhookChallenge(params, verifyToken) {
  const mode = params.get('hub.mode') || '';
  const supplied = params.get('hub.verify_token') || '';
  const challenge = params.get('hub.challenge') || '';
  if (mode !== 'subscribe' || !verifyToken || supplied.length !== verifyToken.length || !/^[\x20-\x7e]{1,256}$/.test(challenge)) return null;
  let diff = 0;
  for (let index = 0; index < verifyToken.length; index++) diff |= verifyToken.charCodeAt(index) ^ supplied.charCodeAt(index);
  return diff === 0 ? challenge : null;
}
