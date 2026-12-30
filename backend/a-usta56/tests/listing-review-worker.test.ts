import {test} from 'node:test';
import assert from 'node:assert/strict';
import {imageHeaderMatches,reviewEmail,verifyReview} from '../src/notifications/listing-review-worker.ts';
const image=Buffer.from([255,216,255,0,1,2,3,4,5,6,255,217]);
test('reject forged image MIME and incomplete file signatures',()=>{
 assert.equal(imageHeaderMatches(image,'image/jpeg'),true);
 assert.equal(imageHeaderMatches(image,'image/png'),false);
 assert.equal(imageHeaderMatches(image.subarray(0,-1),'image/jpeg'),false);
 assert.equal(imageHeaderMatches(Buffer.from('this is not an actual JPEG'),'image/jpeg'),false);
});
test('exact rejection reason and canonical owner detail link, no account email in URL',()=>{
 const mail=reviewEmail({source:'marketplace_listings',listing_id:'1234',status:'rejected',reason:'Şəkil uyğun deyil.'},'https://a-usta.az');
 assert.match(mail.subject,/dərc olunmadı/);
 assert.match(mail.text,/Şəkil uyğun deyil/);
 assert.match(mail.text,/listing=1234&source=marketplace&austa_detail=1/);
});
test('valid bytes require an enabled private model; invalid bytes reject; transient failures stay pending',async()=>{
 const actions:string[]=[];let invalid=false,transient=false,unavailable=false;
 const client:any={from:()=>({select(){return this},eq(){return this},order(){return this},maybeSingle:async()=>({data:{status:'pending',brand:'BMW',model:'X5'}}),limit:async()=>({data:[{storage_path:'owner/1234/photo.jpg',owner_id:'owner',media_type:'image'}]})}),storage:{from:()=>({download:async()=>transient?{error:true}:{data:new Blob([invalid?Buffer.from('wrong bytes file'):image],{type:'image/jpeg'})}})},rpc:async(name:string,args:any)=>{actions.push(name);if(name==='austa_decide_listing_review')assert.equal(args.p_approve,false);if(name==='austa_finish_automatic_listing_review'){assert.deepEqual(args.p_findings,[{image:1,subject:'match',issue:'none'}]);return {data:{status:'active'}};}return {data:true}}};
 const review={source:'vehicle_listings' as const,listing_id:'1234',revision:'rev',category:'cars' as const};
 const config={endpoint:'http://austa-listing-vision-test:10000/classify' as const,token:'t'.repeat(32)};
 const recognize:typeof recognizeImage=async()=>unavailable?{image:1,subject:'uncertain',issue:'unavailable'}:{image:1,subject:'match',issue:'none'};
 await assert.rejects(verifyReview(client,review,{config:null,auto:false,recognize}));assert.deepEqual(actions,[]);
 await assert.rejects(verifyReview(client,review,{config,auto:false,recognize}));assert.deepEqual(actions,[]);
 unavailable=true;await assert.rejects(verifyReview(client,review,{config,auto:true,recognize}));assert.deepEqual(actions,[]);
 unavailable=false;await verifyReview(client,review,{config,auto:true,recognize});assert.deepEqual(actions,['austa_finish_automatic_listing_review']);
 invalid=true;await verifyReview(client,review,{config,auto:true,recognize});assert.deepEqual(actions,['austa_finish_automatic_listing_review','austa_decide_listing_review']);
 transient=true;await assert.rejects(verifyReview(client,review,{config,auto:true,recognize}));assert.equal(actions.length,2);
});

import {categoryRules,recognizeImage,configuredVision} from '../src/notifications/listing-review-vision.ts';
test('17 categories, private TEST/production endpoint only, no redirection or contact data',async()=>{
 assert.equal(Object.keys(categoryRules).length,17);
 const env={LISTING_REVIEW_LOCAL_VISION_ENABLED:'true',LISTING_REVIEW_PROJECT_REF:'xnhxneziasqthkhhntkv',SUPABASE_URL:'https://xnhxneziasqthkhhntkv.supabase.co',LISTING_REVIEW_LOCAL_VISION_URL:'http://austa-listing-vision-test:10000/classify',LISTING_REVIEW_LOCAL_VISION_TOKEN:'t'.repeat(32)};
 const config=configuredVision(env);assert.ok(config);
 assert.equal(configuredVision({...env,LISTING_REVIEW_LOCAL_VISION_URL:'https://external.example/classify'}),null);
 assert.equal(configuredVision({...env,LISTING_REVIEW_LOCAL_VISION_URL:'http://austa-listing-vision-prod:10000/classify'}),null);
 assert.equal(configuredVision({...env,LISTING_REVIEW_LOCAL_VISION_ENABLED:'false'}),null);
 let calls=0;
 const fake:typeof fetch=async(url,opts)=>{
  calls++;assert.equal(url,env.LISTING_REVIEW_LOCAL_VISION_URL);assert.equal(opts?.redirect,'error');
  const body=JSON.parse(String(opts?.body));assert.doesNotMatch(body.expected,/someone@example.com/);
  assert.deepEqual(Object.keys(body).sort(),['category','expected','image_base64','mime']);
  assert.equal(body.image_base64,image.toString('base64'));
  return Response.json({subject:'mismatch',issue:'unrelated'});
 };
 const r=await recognizeImage(config,'cars','BMW X5 someone@example.com',image,'image/jpeg',1,fake);
 assert.deepEqual(r,{image:1,subject:'mismatch',issue:'unrelated'});
 assert.equal((await recognizeImage(null,'cars','',image,'image/jpeg',1,fake)).issue,'unavailable');
 assert.equal((await recognizeImage({...config,endpoint:'https://external.example/classify'} as any,'cars','',image,'image/jpeg',1,fake)).issue,'unavailable');
 assert.equal(calls,1);
 assert.equal((await recognizeImage(config,'cars','',image,'image/jpeg',1,async()=>Response.json({status:'incomplete'}))).issue,'unavailable');
});
test('branded email includes public number, title, exact reason and escaped HTML',()=>{
 const mail=reviewEmail({source:'vehicle_listings',listing_id:'1234',status:'rejected',listing_title:'BMW <script>',public_number:1001,reason:'Şəkil <img> uyğun deyil.'},'https://a-usta.az');
 assert.match(mail.subject,/1001/);assert.match(mail.html,/BMW &lt;script&gt;/);assert.match(mail.html,/Şəkil &lt;img&gt;/);assert.doesNotMatch(mail.html,/<script>|<img>/);
});

test('pending email is not an approval or rejection and points to owner detail',()=>{
 const mail=reviewEmail({source:'vehicle_listings',listing_id:'1234',status:'pending',listing_title:'BMW'},'https://a-usta.az');
 assert.match(mail.subject,/yoxlamaya göndərildi/);assert.match(mail.text,/Təsdiq edilənədək/);assert.match(mail.text,/listing=1234&source=vehicle&austa_detail=1/);assert.doesNotMatch(mail.html,/İmtina səbəbi/);
});
