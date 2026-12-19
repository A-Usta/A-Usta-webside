'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const ui=read('assets/marketplace/business-review-admin.js'),loader=read('assets/marketplace/seller-verification.js');
test('admin-only business review is mounted in the authenticated KYC page and uses the scoped RPC',()=>{
 assert.match(loader,/austa-admin-kyc/);assert.match(loader,/business-review-admin\.js/);
 assert.match(ui,/p\.data\?\.role!=='admin'\|\|p\.data\?\.is_active!==true/);
 assert.match(ui,/austa_admin_business_review_queue/);assert.match(ui,/p_application_id:row\.application_id,p_decision:kind,p_reason:reason\.value\.trim\(\)/);
 assert.match(ui,/reason\.value\.trim\(\)\.length<3/);assert.match(ui,/kind==='approve'&&!confirm\.checked/);
 assert.doesNotMatch(ui,/service_role|\.update\(|\.insert\(|\.delete\(/);
 assert.match(ui,/createSignedUrl\(d\.storage_path,120\)/);
});
test('web and mobile owner cabinets display the recorded decision reason',()=>{
 assert.match(read('assets/marketplace/business-cabinet.js'),/p\.review_reason\?[^\n]*esc\(p\.review_reason\)/);
 assert.match(read('mobile/src/components/BusinessCabinet.tsx'),/selected\.review_reason\?<Text[^>]*>\{selected\.review_reason\}/);
});
