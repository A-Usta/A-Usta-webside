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
      if (value?.metadata?.phone_number_id !== expectedPhoneNumberId || !Array.isArray(value?.messages) || value.messages.