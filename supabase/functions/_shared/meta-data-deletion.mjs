const encoder = new TextEncoder();

function decodeBase64Url(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]+$/.test(value) || value.length > 8192) return null;
  try {
    const base64 = value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - value.length % 4) % 4);
    const raw = atob(base64);
    return Uint8Array.from(raw, char => char.charCodeAt(0));
  } catch { return null; }
}

function toHex(bytes) {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

async function hmacHex(secret, message) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name:'HMAC', hash:'SHA-256' }, false, ['sign']);
  return toHex(new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(message))));
}

export async function hashMetaDeletionConfirmationCode(code) {
  if (typeof code !== 'string' || !/^[A-F0-9]{32}$/.test(code)) return null;
  return toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(code))));
}

// Meta sends base64url(signature).base64url(JSON payload); retain only a keyed
// digest and a deterministic, opaque status code. Never return or persist user_id.
export async function verifyMetaDataDeletionSignedRequest(signedRequest, appSecret, appId, nowSeconds = Math.floor(Date.now()/1000)) {
  if (typeof signedRequest !== 'string' || signedRequest.length > 12000 || typeof appSecret !== 'string' || appSecret.length < 32 || !/^\d{6,30}$/.test(appId || '')) return null;
  const parts = signedRequest.split('.');
  if (parts.length !== 2) return null;
  const supplied = decodeBase64Url(parts[0]), payloadBytes = decodeBase64Url(parts[1]);
  if (!supplied || supplied.length !== 32 || !payloadBytes) return null;
  let payload;
  try { payload = JSON.parse(new TextDecoder('utf-8', { fatal:true }).decode(payloadBytes)); } catch { return null; }
  if (!payload || payload.algorithm !== 'HMAC-SHA256' || typeof payload.user_id !== 'string' || !/^\d{1,64}$/.test(payload.user_id)) return null;
  const issuedAt = payload.issued_at;
  if (!Number.isSafeInteger(issuedAt) || issuedAt < nowSeconds - 86400 || issuedAt > nowSeconds + 300) return null;
  if (payload.expires !== undefined && (!Number.isSafeInteger(payload.expires) || payload.expires < nowSeconds || payload.expires > nowSeconds + 86400)) return null;

  const expected = new Uint8Array(await crypto.subtle.sign(
    'HMAC',
    await crypto.subtle.importKey('raw', encoder.encode(appSecret), { name:'HMAC', hash:'SHA-256' }, false, ['sign']),
    encoder.encode(parts[1]),
  ));
  let mismatch = 0;
  for (let i=0;i<expected.length;i++) mismatch |= expected[i] ^ supplied[i];
  if (mismatch !== 0) return null;

  const userDigest = await hmacHex(appSecret, `austa-meta-user:${appId}:${payload.user_id}`);
  const requestDigest = await hmacHex(appSecret, `austa-meta-deletion:${appId}:${userDigest}:${issuedAt}`);
  const confirmationCode = (await hmacHex(appSecret, `austa-meta-deletion-code:${requestDigest}`)).slice(0,32).toUpperCase();
  return { requestDigest, confirmationCode, confirmationCodeHash: await hashMetaDeletionConfirmationCode(confirmationCode) };
}
