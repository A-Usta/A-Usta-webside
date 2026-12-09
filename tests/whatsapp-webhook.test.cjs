const test=require('node:test');
const assert=require('node:assert/strict');
const {createHmac}=require('node:crypto');
let webhook;
test.before(async()=>{webhook=await import('../supabase/functions/_shared/whatsapp-webhook.mjs');});

test('Meta webhook accepts only an exact verified GET challenge',()=>{
  const params=new URLSearchParams({'hub.mode':'subscribe','hub.verify_token':'owner-secret-token','hub.challenge':'987654'});
  assert.equal(webhook.safeWebhookChallenge(params,'owner-secret-token'),'987654');
  assert.equal(webhook.safeWebhookChallenge(params,'other-secret-token'),null);
  assert.equal(webhook.safeWebhookChallenge(new URLSearchParams({'hub.mode':'unsubscribe','hub.verify_token':'owner-secret-token','hub.challenge':'987654'}),'owner-secret-token'),null);
});

test('Meta webhook signature is HMAC verified without logging body content',async()=>{
  const body='{"object":"whatsapp_business_account"}',secret='a-long-random-meta-app-secret';
  const signature='sha256='+createHmac('sha256',secret).update(body).digest('hex');
  assert.equal(await webhook.verifyMetaSignature(body,signature,secret),true);
  assert.equal(await webhook.verifyMetaSignature(body,signature,secret+'wrong'),false);
  assert.equal(await webhook.verifyMetaSignature(body,'sha256='+('0'.repeat(64)),secret),false);
});

test('delivery parser stores no inbound message content or customer phone',()=>{
  const payload={object:'whatsapp_business_account',entry:[{changes:[{field:'messages',value:{
    messages:[{from:'994501234567',text:{body:'private inbound message'}}],
    statuses:[
      {id:'wamid.ABCDEFGH123456',status:'delivered',timestamp:'1796800000',recipient_id:'994501234567'},
      {id:'wamid.BAD',status:'delivered',timestamp:'1796800000'},
      {id:'wamid.ABCDEFGH123456',status:'sent',timestamp:'not-a-time'},
      {id:'wamid.ABCDEFGH123456',status:'unknown',timestamp:'1796800000'},
    ],
  }}]}]};
  const events=webhook.safeStatusEvents(payload,1796800100);
  assert.deepEqual(events,[{messageId:'wamid.ABCDEFGH123456',status:'delivered',timestamp:'2026-12-09T07:06:40.000Z'}]);
  assert.equal(JSON.stringify(events).includes('994501234567'),false);
  assert.equal(JSON.stringify(events).includes('private inbound message'),false);
});


test('signed inbound support parsing is bounded and bound to the configured business phone number ID',()=>{
  const expected='123456789012345';
  const payload={object:'whatsapp_business_account',entry:[{changes:[{field:'messages',valu