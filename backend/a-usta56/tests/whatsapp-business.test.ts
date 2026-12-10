import test from 'node:test';
import assert from 'node:assert/strict';
import { sendWhatsAppBusinessNotification } from '../src/notifications/whatsapp-business.js';

const notification = {
  recipient: '+994000000000',
  consentRecorded: true as const,
  templateName: 'service_order_update',
  language: 'az',
  parameters: ['Sifariş statusu yeniləndi'],
};

test('WhatsApp business adapter is disabled without owner activation and makes no network call', async () => {
  let calls = 0;
  const result = await sendWhatsAppBusinessNotification(notification, { env: {}, fetchImpl: async () => {
    calls += 1;
    throw new Error('fetch must not be called');
  } });
  assert.deepEqual(result, { status: 'disabled' });
  assert.equal(calls, 0);
});

test('WhatsApp business adapter requires consent and constrains template input', async () => {
  await assert.rejects(sendWhatsAppBusinessNotification({ ...notification, consentRecorded: false as never }, { env: {} }), /consent/);
  await assert.rejects(sendWhatsAppBusinessNotification({ ...notification, recipient: '+12025550123' }, { env: {} }), /recipient/);
  await assert.rejects(sendWhatsAppBusinessNotification({ ...notification, parameters: ['x'.repeat(513)] }, { env: {} }), /parameters/);
});

test('WhatsApp business adapter checks Meta-approved utility template before sending', async () => {
  const env = {
    WHATSAPP_BUSINESS_NOTIFICATIONS_ENABLED: 'true',
    META_GRAPH_API_VERSION: 'v23.0',
    META_WA_PHONE_NUMBER_ID: '1234567890',
    META_WA_WABA_ID: '123456789012',
    META_WA_ACCESS_TOKEN: 'test-token',
  } as NodeJS.ProcessEnv;
  const requests: Array<{ url: string; init?: RequestInit }> = [];
  const fetchImpl: typeof fetch = async (input, init) => {
    const url = String(input);
    requests.push({ url, init });
    if (url.includes('/message_templates')) return new Response(JSON.stringify({ data: [{
      name: notification.templateName, language: notification.language, status: 'APPROVED', category: 'UTILITY',
    }] }), { status: 200 });
    return new Response(JSON.stringify({ messages: [{ id: 'wamid.ABCDEFGH123456' }] }), { status: 200 });
  };
  const result = await sendWhatsAppBusinessNotification(notification, { env, fetchImpl });
  assert.deepEqual(result, { status: 'sent', messageId: 'wamid.ABCDEFGH123456' });
  assert.equal(requests.length, 2);
  assert.match(requests[0].url, /status=APPROVED/);
  assert.match(requests[0].url, /category=UTILITY/);
  assert.equal(requests[1].url, 'https://graph.facebook.com/v23.0/1234567890/messages');
  const body = JSON.parse(String(requests[1].init?.body));
  assert.equal(body.to, '994000000000');
  assert.equal(body.type, 'template');
});
