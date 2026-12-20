const test=require('node:test');
const assert=require('node:assert/strict');
const {createHmac}=require('node:crypto');
let deletion;
test.before(async()=>{deletion=await import('../supabase/functions/_shared/meta-data-deletion.mjs');});

function signedRequest(payload,secret='test-only-meta-app-secret-never-for-production'){
  const encoded=Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature=createHmac('sha256',secret).update(encoded).digest('base64url');
  return `${signature}.${encoded}`;
}

test('Meta deletion signed request yields only keyed receipt data, never the app-scoped user ID',async()=>{
  const now=1796800000,secret='test-only-meta-app-secret-never-for-production';
  const receipt=await deletion.verifyMetaDataDeletionSignedRequest(signedRequest({algorithm:'HMAC-SHA256',user_id:'9988776655443322',issued_at:now},secret),secret,'4652223431702180',now);
  assert.ok(receipt);
  assert.match(receipt.requestDigest,/^[0-9a-f]{64}$/);
  assert.match(receipt.confirmationCode,/^[A-F0-9]{32}$/);
  assert.equal(receipt.confirmationCodeHash,await deletion.hashMetaDeletionConfirmationCode(receipt.confirmationCode));
  assert.equal(JSON.stringify(receipt).includes('9988776655443322'),false);
  assert.equal(JSON.stringify(receipt).includes('user_id'),false);
});

test('Meta deletion callback verification rejects bad signatures, wrong algorithms, expired and malformed requests',async()=>{
  const now=1796800000,secret='test-only-meta-app-secret-never-for-production';
  const valid={algorithm:'HMAC-SHA256',user_id:'9988776655443322',issued_at:now};
  assert.equal(await deletion.verifyMetaDataDeletionSignedRequest(signedRequest(valid,secret),secret+'x','4652223431702180',now),null);
  assert.equal(await deletion.verifyMetaDataDeletionSignedRequest(signedRequest({...valid,algorithm:'SHA-1'},secret),secret,'4652223431702180',now),null);
  assert.equal(await deletion.verifyMetaDataDeletionSignedRequest(signedRequest({...valid,issued_at:now-86401},secret),secret,'4652223431702180',now),null);
  assert.equal(await deletion.verifyMetaDataDeletionSignedRequest(signedRequest({...valid,user_id:'not-an-id'},secret),secret,'4652223431702180',now),null);
  assert.equal(await deletion.verifyMetaDataDeletionSignedRequest('bad.payload',secret,'4652223431702180',now),null);
  assert.equal(await deletion.verifyMetaDataDeletionSignedRequest(signedRequest(valid,secret),secret,'not-app-id',now),null);
  assert.equal(await deletion.hashMetaDeletionConfirmationCode('too-short'),null);
});
