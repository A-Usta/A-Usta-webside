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
  assert.equal(webhook.isSecureWebhookVerifyToken('owner-secret-token'),false);
  assert.equal(webhook.isSecureWebhookVerifyToken('r4nd0m.secure_token-value.with.32.chars'),true);
  assert.equal(webhook.isSecureWebhookVerifyToken('unsafe token with spaces that is long enough'),false);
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
  const payload={object:'whatsapp_business_account',entry:[{changes:[{field:'messages',value:{
    metadata:{phone_number_id:expected},contacts:[{wa_id:'994501234567',profile:{name:'Aysel'}}],
    messages:[
      {id:'wamid.INBOUND123456',from:'994501234567',timestamp:'1796800000',type:'text',text:{body:'Texniki problem var'}},
      {id:'wamid.MEDIA123456',from:'994501234567',timestamp:'1796800001',type:'image',image:{id:'1234567890',mime_type:'image/jpeg',caption:'Elan şəkli'}},
      {id:'wamid.BADMEDIA123456',from:'994501234567',timestamp:'1796800001',type:'image',image:{id:'1234567890',mime_type:'application/x-executable'}},
      {id:'wamid.BADDATE123456',from:'994501234567',timestamp:'1796801000',type:'text',text:{body:'future'}},
    ],
  }}]}]};
  const messages=webhook.safeInboundMessages(payload,expected,1796800100);
  assert.equal(messages.length,2);
  assert.deepEqual(messages[0],{messageId:'wamid.INBOUND123456',phone:'994501234567',name:'Aysel',type:'text',body:'Texniki problem var',mediaId:null,mimeType:null,filename:null,timestamp:'2026-12-09T07:06:40.000Z'});
  assert.equal(messages[1].mediaId,'1234567890');
  assert.deepEqual(webhook.safeInboundMessages(payload,'999999999999999',1796800100),[]);
  assert.equal(webhook.safeInboundMessages({...payload,entry:Array(101).fill({})},expected).length,0);
});

test('Coexistence history, phone echoes, BSUID contacts and account updates are normalized and bounded',()=>{
  const expected='123456789012345', payload={object:'whatsapp_business_account',entry:[{id:'4715344318686853',time:1796800000,changes:[
    {field:'history',value:{metadata:{phone_number_id:expected},history:[{metadata:{phase:1,chunk_order:2,progress:55},threads:[{id:'994501234567',context:{wa_id:'994501234567',user_id:'BSUID.contact_123',username:'Aysel'},messages:[
      {id:'wamid.HISTORYIN123456',from:'994501234567',timestamp:'1796799900',type:'text',text:{body:'phone inbound'}},
      {id:'wamid.HISTORYOUT123456',from:'994992342762',to:'994501234567',timestamp:'1796799901',type:'text',text:{body:'phone reply'}},
    ]}]},{errors:[{code:2593109,title:'history not shared'}]}]}},
    {field:'smb_message_echoes',value:{metadata:{phone_number_id:expected},contacts:[{wa_id:'994501234567',user_id:'BSUID.contact_123',profile:{username:'Aysel'}}],message_echoes:[{from:'994992342762',to:'994501234567',id:'wamid.ECHO123456789',timestamp:'1796799902',type:'text',text:{body:'sent from phone'}}]}},
    {field:'smb_app_state_sync',value:{metadata:{phone_number_id:expected},state_sync:[{type:'contact',contact:{full_name:'Aysel',phone_number:'994501234567',user_id:'BSUID.contact_123'},action:'add',metadata:{timestamp:'1796799903'}},{type:'contact',contact:{user_id:'BSUID.private_123',username:'Private'},action:'remove',metadata:{timestamp:'1796799904'}}]}},
    {field:'account_update',value:{event:'PARTNER_REMOVED',phone_number:'+994992342762',waba_info:{waba_id:'4715344318686853',owner_business_id:'3654470038051633'}}},
  ]} ]};
  const events=webhook.safeCoexistenceEvents(payload,expected,1796800100);
  assert.equal(events.messages.length,3);
  assert.deepEqual(events.messages.map(message=>message.direction),['inbound','outbound','outbound']);
  assert.equal(events.messages[0].phone,'994501234567');
  assert.equal(events.messages[2].userId,'BSUID.contact_123');
  assert.deepEqual(events.historyProgress,[{wabaId:'4715344318686853',phase:1,chunkOrder:2,progress:55}]);
  assert.deepEqual(events.historyNotices,[{wabaId:'4715344318686853',code:2593109}]);
  assert.deepEqual(events.contacts.map(({phone,userId,name,action})=>({phone,userId,name,action})),[
    {phone:'994501234567',userId:'BSUID.contact_123',name:'Aysel',action:'add'},
    {phone:null,userId:'BSUID.private_123',name:'Private',action:'remove'},
  ]);
  assert.equal(events.accountUpdates[0].event,'PARTNER_REMOVED');
  assert.equal(events.accountUpdates[0].wabaId,'4715344318686853');
  const mismatch=webhook.safeCoexistenceEvents(payload,expected,1796800100,'999999999999999');assert.equal(mismatch.accountUpdates.length,0);assert.equal(mismatch.messages.length,3);
  assert.equal(JSON.stringify(events).includes('raw webhook'),false);
});

test('Coexistence payloads above the sync bound fail closed instead of silently truncating history',()=>{
  const message={id:'wamid.BOUNDARY123456',from:'994501234567',timestamp:'1796799900',type:'text',text:{body:'sync'}};
  const payload={object:'whatsapp_business_account',entry:[{changes:[{field:'history',value:{metadata:{phone_number_id:'123456789012345'},history:[{threads:[{id:'994501234567',context:{wa_id:'994501234567'},messages:Array(10001).fill(message)}]}]}}]}]};
  const result=webhook.safeCoexistenceEvents(payload,'123456789012345',1796800100);
  assert.equal(result.overflow,true);assert.deepEqual(result.messages,[]);assert.deepEqual(result.contacts,[]);
});
