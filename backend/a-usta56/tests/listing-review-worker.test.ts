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
test('valid bytes only attest; invalid bytes reject; transient failure stays pending',async()=>{
 const actions:string[]=[];let invalid=false,transient=false;
 const client:any={from:()=>({select(){return this},eq(){return this},order(){return this},limit:async()=>({data:[{storage_path:'owner/1234/photo.jpg',owner_id:'owner',media_type:'image'}]})}),storage:{from:()=>({download:async()=>transient?{error:true}:{data:new Blob([invalid?Buffer.from('wrong bytes file'):image],{type:'image/jpeg'})}})},rpc:async(name:string,args:any)=>{actions.push(name);if(name==='austa_decide_listing_review')assert.equal(args.p_approve,false);return {data:true}}};
 const review={source:'vehicle_listings' as const,listing_id:'1234',revision:'rev'};
 await verifyReview(client,review);assert.deepEqual(actions,['austa_mark_listing_review_bytes']);
 invalid=true;await verifyReview(client,review);assert.deepEqual(actions,['austa_mark_listing_review_bytes','austa_decide_listing_review']);
 transient=true;await assert.rejects(verifyReview(client,review));assert.equal(actions.length,2);
});
