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
const validPhone = value => typeof value === 'string' && /^\+?[1-9]\d{7,14}$/.test(value);
const normalizedPhone = value => value?.startsWith('+') ? value.slice(1) : value;
const cleanName = value => typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0,120) || null : null;
const cleanUserId = value => typeof value === 'string' && /^[A-Za-z0-9._:-]{3,128}$/.test(value) ? value : null;

function cleanMessage(message, { direction, phone, name, nowSeconds, allowMediaPlaceholder = false }) {
  const id = typeof message?.id === 'string' ? message.id : '';
  const stamp = typeof message?.timestamp === 'string' ? message.timestamp : '';
  if (!/^wamid\.[A-Za-z0-9._:-]{8,250}$/.test(id) || !/^\d{1,12}$/.test(stamp)) return null;
  const seconds = Number(stamp);
  if (!Number.isSafeInteger(seconds) || seconds < 946684800 || seconds > nowSeconds + 300) return null;
  const type = typeof message.type === 'string' ? message.type : '';
  if (type === 'text' && typeof message.text?.body === 'string') {
    return { messageId:id, phone, userId:null, name, direction, type:'text', body:message.text.body.slice(0,4096), mediaId:null, mimeType:null, filename:null, timestamp:new Date(seconds*1000).toISOString() };
  }
  if (MEDIA_TYPES.has(type)) {
    const media = message[type], mediaId = typeof media?.id === 'string' ? media.id : '', mime = typeof media?.mime_type === 'string' ? media.mime_type : '';
    if (!/^\d{6,30}$/.test(mediaId) || !MEDIA_MIME.test(mime)) return null;
    const filename = type === 'document' && typeof media.filename === 'string' ? media.filename.replace(/[^A-Za-z0-9._-]/g,'_').slice(0,160) : null;
    return { messageId:id, phone, userId:null, name, direction, type, body:typeof media.caption === 'string' ? media.caption.slice(0,4096) : '', mediaId, mimeType:mime, filename, timestamp:new Date(seconds*1000).toISOString() };
  }
  // History can reference media for which Meta does not provide an asset ID.
  if (allowMediaPlaceholder && type === 'media_placeholder') {
    return { messageId:id, phone, userId:null, name, direction, type:'text', body:'[Media əvvəlki tarixçədə mövcuddur]', mediaId:null, mimeType:null, filename:null, timestamp:new Date(seconds*1000).toISOString() };
  }
  return null;
}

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

// Coexistence history and phone-app echoes use the same private support inbox.
// Messages without a phone number are retained only when a valid BSUID is available.
export function safeCoexistenceEvents(payload, expectedPhoneNumberId, nowSeconds = Math.floor(Date.now() / 1000), expectedWabaId = '') {
  if (!payload || payload.object !== 'whatsapp_business_account' || !/^\d{6,30}$/.test(expectedPhoneNumberId || '') || !Array.isArray(payload.entry) || payload.entry.length > 100) return { messages:[], contacts:[], accountUpdates:[], historyProgress:[], historyNotices:[], overflow:false };
  const result = { messages:[], contacts:[], accountUpdates:[], historyProgress:[], historyNotices:[], overflow:false };
  const pushMessage=message=>{if(!message)return;if(result.messages.length>=10000){result.overflow=true;return;}result.messages.push(message);};
  const pushContact=contact=>{if(result.contacts.length>=5000){result.overflow=true;return;}result.contacts.push(contact);};
  for (const entry of payload.entry) {
    if (!Array.isArray(entry?.changes) || entry.changes.length > 50) continue;
    for (const change of entry.changes) {
      const value = change?.value || {};
      if (['messages','history','smb_message_echoes','smb_app_state_sync'].includes(change?.field) && value.metadata?.phone_number_id !== expectedPhoneNumberId) continue;
      if (change?.field === 'history' && Array.isArray(value.history)) {
        if(value.history.length>100)result.overflow=true;
        for (const chunk of value.history) {
          const meta=chunk?.metadata||{};
          if (Array.isArray(chunk?.errors) && chunk.errors.some(error=>error?.code===2593109)) result.historyNotices.push({wabaId:/^\d{6,30}$/.test(entry?.id||'')?entry.id:null,code:2593109});
          if ([0,1,2].includes(meta.phase) && Number.isInteger(meta.chunk_order) && meta.chunk_order >= 0 && Number.isInteger(meta.progress) && meta.progress >= 0 && meta.progress <= 100) result.historyProgress.push({wabaId:/^\d{6,30}$/.test(entry?.id||'')?entry.id:null,phase:meta.phase,chunkOrder:meta.chunk_order,progress:meta.progress});
          if (!Array.isArray(chunk?.threads)) continue;
          for (const thread of chunk.threads) {
            const context=thread?.context||{}, rawPhone=thread?.id||context.wa_id, phone=validPhone(rawPhone)?normalizedPhone(rawPhone):null;
            const userId=cleanUserId(context.user_id), name=cleanName(context.username);
            if (!Array.isArray(thread?.messages)) continue;
            for (const raw of thread.messages) {
              const outbound=typeof raw?.to==='string' && validPhone(raw.to);
              const msg=cleanMessage(raw,{direction:outbound?'outbound':'inbound',phone:outbound?normalizedPhone(raw.to):phone,name,nowSeconds,allowMediaPlaceholder:true});
              if (msg) { msg.userId=userId; pushMessage(msg); }
            }
          }
        }
      } else if (change?.field === 'smb_message_echoes' && Array.isArray(value.message_echoes)) {
        const contacts=Array.isArray(value.contacts)?value.contacts:[];
        for (const raw of value.message_echoes) {
          const to=validPhone(raw?.to)?raw.to:null, contact=contacts.find(c=>c?.wa_id===to||c?.user_id===raw?.to_user_id);
          const msg=cleanMessage(raw,{direction:'outbound',phone:to?normalizedPhone(to):null,name:cleanName(contact?.profile?.name||contact?.profile?.username),nowSeconds});
          if (msg) { msg.userId=cleanUserId(raw?.to_user_id)||cleanUserId(contact?.user_id); pushMessage(msg); }
        }
      } else if (change?.field === 'messages' && Array.isArray(value.messages)) {
        const contacts=Array.isArray(value.contacts)?value.contacts:[];
        for (const raw of value.messages) {
          if (!validPhone(raw?.from)) continue;
          const waId=raw.from, contact=contacts.find(c=>c?.wa_id===waId);
          const msg=cleanMessage(raw,{direction:'inbound',phone:normalizedPhone(waId),name:cleanName(contact?.profile?.name),nowSeconds});
          if (msg) pushMessage(msg);
        }
      } else if (change?.field === 'smb_app_state_sync' && Array.isArray(value.state_sync)) {
        if(value.state_sync.length>5000)result.overflow=true;
        for (const state of value.state_sync) {
          if (state?.type!=='contact' || !['add','remove'].includes(state.action)) continue;
          const contact=state.contact||{}, stamp=state.metadata?.timestamp||'';
          if (!/^\d{1,12}$/.test(String(stamp))) continue;
          const seconds=Number(stamp); if (!Number.isSafeInteger(seconds)||seconds<946684800||seconds>nowSeconds+300) continue;
          const phone=validPhone(contact.phone_number)?normalizedPhone(contact.phone_number):null, userId=cleanUserId(contact.user_id);
          if (!phone&&!userId) continue;
          pushContact({phone,userId,name:cleanName(contact.full_name||contact.first_name||contact.username),action:state.action,timestamp:new Date(seconds*1000).toISOString()});
        }
      } else if (change?.field === 'account_update' && typeof value.event==='string' && /^[A-Z][A-Z0-9_]{1,63}$/.test(value.event)) {
        const wabaId=value.waba_info?.waba_id;
        if (/^\d{6,30}$/.test(wabaId||'') && (!expectedWabaId || wabaId===expectedWabaId)) {
          const rawTime=String(entry?.time??''), seconds=/^\d{1,12}$/.test(rawTime)?Number(rawTime):NaN;
          result.accountUpdates.push({wabaId,event:value.event,phoneNumber:typeof value.phone_number==='string'?value.phone_number.slice(0,32):null,ownerBusinessId:/^\d{6,30}$/.test(value.waba_info?.owner_business_id||'')?value.waba_info.owner_business_id:null,timestamp:Number.isSafeInteger(seconds)&&seconds>=946684800&&seconds<=nowSeconds+300?new Date(seconds*1000).toISOString():null});
        }
      }
    }
  }
  if(result.accountUpdates.length>100||result.historyProgress.length>100||result.historyNotices.length>20)result.overflow=true;
  result.accountUpdates=result.accountUpdates.slice(0,100); result.historyProgress=result.historyProgress.slice(0,100); result.historyNotices=result.historyNotices.slice(0,20);
  if(result.overflow)return {messages:[],contacts:[],accountUpdates:[],historyProgress:[],historyNotices:[],overflow:true};
  return result;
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

export function isSecureWebhookVerifyToken(value) {
  return typeof value === 'string' && value.length >= 32 && value.length <= 256 && /^[A-Za-z0-9._~-]+$/.test(value);
}
