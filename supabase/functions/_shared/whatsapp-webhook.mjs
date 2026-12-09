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

const MEDIA_TYPES = new Set(['image', 'video', 'document']);
const MEDIA_MIME = /^(?:image\/(?:jpeg|png|webp)|video\/(?:mp4|quicktime)|application\/pdf|text\/plain|application\/(?:msword|vnd\.openxmlformats-officedocument\.wordprocessingml\.document))$/i;

// Keep only customer-support message fields needed by the private admin inbox.
// Delivery status events and inbound content are parsed separately.
export function safeInboundMessages(payload, expectedPhoneNumberId, nowSeconds = Math.floor(Date.now() / 1000)) {
  if (!payload || payload.object !== 'whatsapp_business_account' || !/^\d{6,30}$/.test(expectedPhoneNumberId || '') || !Array.isArray(payload.entry) || payload.entry.length > 100) return [];
  const events = [];
  for (const entry of payload.entry) {
    if (!Array.isArray(entry?.changes) || entry.changes.length > 50) continue;
    for (const change of entry.changes) {
      const value = change?.field === 'messages' ? change?.value : null;
      if (value?.metadata?.phone_number_id !== expectedPhoneNumberId || !Array.isArray(value?.messages) || value.messages.length > 100) continue;
      const contacts = Array.isArray(value.contacts) ? value.contacts : [];
      for (const message of value.messages) {
        const id = typeof message?.id === 'string' ? message.id : '';
        const phone = typeof message?.from === 'string' ? message.from : '';
        const stamp = typeof message?.timestamp === 'string' ? message.timestamp : '';
        if (!/^wamid\.[A-Za-z0-9._:-]{8,250}$/.test(id) || !/^\+?[1-9]\d{7,14}$/.test(phone) || !/^\d{1,12}$/.test(stamp)) continue;
        const seconds = Number(stamp);
        if (!Number.isSafeInteger(seconds) || seconds < 946684800 || seconds > nowSeconds + 300) continue;
        const type = typeof message.type === 'string' ? message.type : '';
        if (type === 'text' && typeof message.text?.body === 'string') {
          const body = message.text.body.slice(0, 4096);
          events.push({ messageId:id, phone:phone.startsWith('+') ? phone.slice(1) : phone, name:contacts.find(c=>c.wa_id===phone)?.profile?.name?.slice(0,120)||null, type:'text', body, mediaId:null, mimeType:null, filename:null, timestamp:new Date(seconds*1000).toISOString() });
        } else if (MEDIA_TYPES.has(type)) {
          const media = message[type];
          const mediaId = typeof media?.id === 'string' ? media.id : '';
          const mime = typeof media?.mime_type === 'string' ? media.mime_type : '';
          if (!/^\d{6,30}$/.test(mediaId) || !MEDIA_MIME.test(mime)) continue;
          const caption = typeof media.caption === 'string' ? media.caption.slice(0,4096) : '';
          const filename = type === 'document' && typeof media.filename === 'string' ? media.filename.replace(/[^A-Za-z0-9._-]/g,'_').slice(0,160) : null;
          events.push({ messageId:id, phone:phone.startsWith('+') ? phone.slice(1) : phone, name:contacts.find(c=>c.wa_id===phone)?.profile?.name?.slice(0,120)||null, type, body:caption, mediaId, mimeType:mime, filename, timestamp:new Date(seconds*1000).toISOString() });
        }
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
