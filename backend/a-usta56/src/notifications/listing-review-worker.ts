import type { SupabaseClient } from '@supabase/supabase-js';
import { configuredVision, recognizeImage, safeExpectation, type Category, type Finding } from './listing-review-vision.js';
const sources = {
  vehicle_listings: ['listing_media','listing-media','vehicle'],
  marketplace_listings: ['marketplace_listing_media','marketplace-media','marketplace'],
  service_provider_listings: ['service_provider_media','provider-media','service_provider'],
  auto_dealer_listings: ['auto_dealer_media','auto-dealer-media','auto_dealer'],
} as const;
type Source=keyof typeof sources;
type Review={source:Source; listing_id:string; revision:string; category:Category};
const validSource=(s:string):s is Source=>Object.hasOwn(sources,s);
const maxBytes=50*1024*1024;
export function imageHeaderMatches(bytes:Buffer,mime:string):boolean {
  if(bytes.length<12||bytes.length>maxBytes)return false;
  switch(mime){
    case 'image/jpeg':return bytes[0]===255&&bytes[1]===216&&bytes[2]===255&&bytes[bytes.length-2]===255&&bytes[bytes.length-1]===217;
    case 'image/png':return bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&bytes.subarray(-8,-4).toString()==='IEND';
    case 'image/webp':return bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP'&&bytes.readUInt32LE(4)+8===bytes.length;
    case 'image/gif':return ['GIF87a','GIF89a'].includes(bytes.toString('ascii',0,6))&&bytes[bytes.length-1]===59;
    case 'image/heic':case 'image/heif':return bytes.toString('ascii',4,8)==='ftyp'&&['heic','heix','hevc','hevx','mif1','msf1'].includes(bytes.toString('ascii',8,12));
    default:return false;
  }
}
export async function verifyReview(client:SupabaseClient,review:Review,options={config:configuredVision(),auto:process.env.LISTING_REVIEW_AUTOMATIC_ENABLED==='true',recognize:recognizeImage}){
  if(!validSource(review.source))throw new Error('Invalid source');
  const [table,bucket]=sources[review.source];
  const {data,error}=await client.from(table).select('storage_path,media_type,owner_id').eq('listing_id',review.listing_id).order('storage_path',{ascending:true}).limit(100);
  if(error||!Array.isArray(data))throw new Error('Media unavailable');
  const images=data.filter(x=>x.media_type==='image');
  if(!images.length)throw new Error('Manifest changed');
  if(images.length>21)throw new Error('Manifest changed');
  const config=options.config;
  let expected='';
  if(config){
    const row=await client.from(review.source).select('*').eq('id',review.listing_id).maybeSingle();
    if(row.error||!row.data||row.data.status!=='pending')throw new Error('Listing changed');
    // For plates never submit a plate number; for services send category only.
    if(['cars','rent','moto','special','bus','water','caravan','trailer','parts','accessories'].includes(review.category)){
      expected=[row.data.brand,row.data.model,row.data.details?.brand,row.data.details?.model,row.data.details?.part_name,row.data.details?.accessory_name].map(safeExpectation).filter(Boolean).join(' ').slice(0,100);
    }
  }
  const findings:Finding[]=[];
  for(const [i,entry] of images.entries()){
    if(!entry.storage_path.startsWith(entry.owner_id+'/'+review.listing_id+'/'))throw new Error('Manifest changed');
    const {data:blob,error:downloadError}=await client.storage.from(bucket).download(entry.storage_path);
    if(downloadError||!blob)throw new Error('Storage temporarily unavailable');
    const bytes=blob.size<=maxBytes?Buffer.from(await blob.arrayBuffer()):Buffer.alloc(0);
    if(!imageHeaderMatches(bytes,blob.type)){
      const result=await client.rpc('austa_decide_listing_review',{p_source:review.source,p_listing_id:review.listing_id,p_revision:review.revision,p_approve:false,p_reason:`${i+1}-ci şəkil: fayl formatı və ya bütövlüyü uyğun deyil. Orijinal şəkli yenidən yükləyin.`});
      if(result.error)throw new Error('Review changed');
      return;
    }
    if(!['image/jpeg','image/png','image/webp'].includes(blob.type)||bytes.length>12*1024*1024){
      findings.push({image:i+1,subject:'uncertain',issue:'poor_quality'});continue;
    }
    findings.push(await options.recognize(config,review.category,expected,bytes,blob.type,i+1));
  }
  // Missing service or unavailable inference is a retryable outage, not a
  // reason to reject an otherwise valid listing. Automatic release stays off
  // until the actual private model passes its release evaluation.
  if(!config||!options.auto||findings.some(f=>f.issue==='unavailable'))throw new Error('Automatic moderation unavailable');
  const result=await client.rpc('austa_finish_automatic_listing_review',{p_source:review.source,p_listing_id:review.listing_id,p_revision:review.revision,p_findings:findings});
  if(result.error||!['active','rejected'].includes(result.data?.status))throw new Error('Review changed');
}
const htmlEscape=(value:string)=>value.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export function reviewEmail(mail:{source:string;listing_id:string;status:string;reason?:string;listing_title?:string;public_number?:string|number},origin:string){
 if(!validSource(mail.source)||!['pending','approved','rejected'].includes(mail.status))throw new Error('Invalid review email');
 const link=new URL('/',origin);if(link.protocol!=='https:')throw new Error('Invalid web origin');
 link.searchParams.set('listing',mail.listing_id);link.searchParams.set('source',sources[mail.source][2]);link.searchParams.set('austa_detail','1');
 const pending=mail.status==='pending',approved=mail.status==='approved',number=String(mail.public_number||mail.listing_id.slice(0,8)),title=(mail.listing_title||'Elan').slice(0,200).replace(/[\r\n]/g,' '),
 status=pending?'Elanınız yoxlamaya göndərildi':approved?'Elanınız dərc olundu':'Elanınız dərc olunmadı',message=pending?'Elanınız yoxlanılır. Təsdiq edilənədək ictimai kataloqda görünməyəcək.':approved?'Elanınız yoxlamadan keçdi və A-USTA-da yayımlandı.':'Elanınız yoxlamadan keçmədi və ana səhifədə yayımlanmayacaq.',
 reason=approved||pending?'':(mail.reason||'Səbəbi şəxsi kabinetdə yoxlayın.');
 const text=`Salam!\n\n${status} — № ${number}\n${title}\n${message}${reason?'\nSəbəb: '+reason:''}\n\nElanın detalları: ${link.href}\n\nA-USTA | ${link.origin}`;
 const esc=htmlEscape;
 const html=`<!doctype html><html lang="az"><body style="margin:0;background:#f0f4f3;font-family:Arial,sans-serif;color:#17352d"><div style="max-width:580px;margin:24px auto;background:#fff;border:1px solid #d8e4df;border-radius:16px;overflow:hidden"><div style="padding:22px 28px;background:#173f36;color:#fff;font-weight:bold;letter-spacing:2px">A-USTA</div><div style="padding:28px"><p style="margin:0 0 12px;color:#516d65">Elan № ${esc(number)}</p><h1 style="font-size:24px;margin:0 0 20px;color:${pending?'#765400':approved?'#17633b':'#962d2d'}">${esc(status)}</h1><p><a style="color:#17654f;font-weight:bold" href="${esc(link.href)}">${esc(title)}</a></p><p style="line-height:1.6">${esc(message)}</p>${reason?`<div style="padding:16px;background:#fff1ee;border-left:4px solid #a63333;border-radius:6px"><strong>İmtina səbəbi</strong><p style="margin-bottom:0;line-height:1.5">${esc(reason)}</p></div>`:''}<p style="margin:28px 0"><a href="${esc(link.href)}" style="display:inline-block;background:#17654f;color:#fff;padding:14px 22px;border-radius:8px;text-decoration:none;font-weight:bold">Elanın detallarına bax</a></p></div><div style="padding:18px 28px;background:#edf4f0;font-size:13px;color:#516d65">A-USTA • <a href="${esc(link.origin)}" style="color:#17654f">Veb-sayt</a></div></div></body></html>`;
 return {subject:`A-USTA | № ${number} — ${status}`,text,html};
}
export function startListingReviewWorker(client:SupabaseClient){
  // Production is deliberately not enabled by a TEST deployment or missing configuration.
  const ref=process.env.LISTING_REVIEW_PROJECT_REF||'';
  const url=process.env.SUPABASE_URL||'';
  const test=ref==='xnhxneziasqthkhhntkv';
  const prod=ref==='yafpnqcoyvoclmxdlxxc';
  const origin=test?process.env.LISTING_REVIEW_TEST_WEB_ORIGIN||'':'https://a-usta.az';
  const testRecipient=process.env.LISTING_REVIEW_TEST_RECIPIENT;
  const key=process.env.RESEND_API_KEY,from=process.env.LISTING_REVIEW_EMAIL_FROM;
  if(process.env.LISTING_REVIEW_WORKER_ENABLED!=='true')return null;
  if(!((test&&testRecipient&&origin.startsWith('https://'))||(prod&&process.env.LISTING_REVIEW_PRODUCTION_ENABLED==='true'))||url!==`https://${ref}.supabase.co`)return null;
  let stopping=false,timer:ReturnType<typeof setTimeout>|undefined,flight:Promise<void>|undefined;
  async function loop(){
    try{
      const queue=await client.rpc('austa_pending_listing_reviews');
      if(!queue.error&&Array.isArray(queue.data))for(const review of queue.data.slice(0,5)){
        if(stopping)break;
        try{const claim=await client.rpc('austa_claim_listing_review_vision',{p_source:review.source,p_listing_id:review.listing_id,p_revision:review.revision});if(!claim.error&&claim.data===true)await verifyReview(client,review);}catch{/* transient failures stay pending until lease expires */}
      }
      if(stopping||!key||!from)return; // Media review is independent of mail availability.
      const result=await client.rpc('austa_claim_listing_review_mail',{p_test_recipient:test?testRecipient:null});
      const mail=result.data;
      if(result.error||!mail)return;
      let sent=false;
      try{
        if(test&&String(mail.recipient).toLowerCase()!==testRecipient!.toLowerCase())throw new Error('Test recipient mismatch');
        const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json','Idempotency-Key':'listing-review/'+mail.revision},body:JSON.stringify({from,to:[mail.recipient],...reviewEmail(mail,origin)}),signal:AbortSignal.timeout(15000)});
        sent=response.ok&&typeof (await response.json()).id==='string';
      }catch{/* retry lease; no PII or provider response logged */}
      await client.rpc('austa_finish_listing_review_mail',{p_revision:mail.revision,p_lease_token:mail.lease_token,p_sent:sent});
    }catch{/* fail closed; next tick retries */}
  }
  const tick=()=>{if(stopping)return;flight=loop().finally(()=>{if(!stopping)timer=setTimeout(tick,15000);});};
  tick();return {async stop(){stopping=true;if(timer)clearTimeout(timer);await flight;}};
}
