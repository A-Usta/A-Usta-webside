'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'../..');
const backend=path.resolve(root,'backend/a-usta56/src');

test('push worker feature gate is TEST-only and pinned to the TEST Supabase project',async()=>{
 const {shouldEnableNotificationPushWorker}=await import(path.join(backend,'notifications/worker-gate.ts'));
 const base={NOTIFICATION_PUSH_WORKER_ENABLED:'true',AUSTA_ENV:'test',SUPABASE_URL:'https://xnhxneziasqthkhhntkv.supabase.co'};
 assert.equal(shouldEnableNotificationPushWorker(base),true);
 for(const env of [
  {...base,NOTIFICATION_PUSH_WORKER_ENABLED:'false'},
  {...base,AUSTA_ENV:'production'},
  {...base,SUPABASE_URL:'https://yafpnqcoyvoclmxdlxxc.supabase.co'},
  {...base,SUPABASE_URL:'https://xnhxneziasqthkhhntkv.supabase.co.evil.invalid'},
  {...base,SUPABASE_URL:'not-a-url'},
  {...base,SUPABASE_URL:'https://xnhxneziasqthkhhntkv.supabase.co/path'},
  {...base,SUPABASE_URL:'https://user@xnhxneziasqthkhhntkv.supabase.co'},
 ])assert.equal(shouldEnableNotificationPushWorker(env),false);
});

test('TEST API owns worker lifecycle and exposes only safe health counters',()=>{
 const server=fs.readFileSync(path.join(backend,'config/server.ts'),'utf8');
 const worker=fs.readFileSync(path.join(backend,'notifications/push-worker.ts'),'utf8');
 const gate=fs.readFileSync(path.join(backend,'notifications/worker-gate.ts'),'utf8');
 const migration=fs.readFileSync(path.join(root,'supabase/migrations/20261201100000_v474_notification_outbox_realtime.sql'),'utf8');
 assert.match(server,/env\.notificationPushWorkerEnabled\)\s*\{\s*notificationPushWorker = startNotificationPushWorker\(\)/);
 assert.match(server,/notificationPushWorker\?\.health\(\)/);
 assert.match(server,/onClose[\s\S]*?notificationPushWorker\?\.stop\(\)/);
 assert.match(server,/process\.once\("SIGTERM", shutdown\)/);
 assert.match(worker,/austa_claim_notification_push/);
 assert.match(worker,/austa_claim_notification_receipts/);
 assert.match(worker,/austa_finish_notification_receipt/);
 assert.match(migration,/DeviceNotRegistered/);
 assert.match(gate,/NOTIFICATION_PUSH_WORKER_ENABLED/);
 assert.match(gate,/AUSTA_ENV/);
 assert.doesNotMatch(server+worker,/console\.(?:log|info|warn)\([^\n]*(?:SUPABASE_SERVICE_ROLE_KEY|EXPO_ACCESS_TOKEN|expo_push_token)/i);
});
