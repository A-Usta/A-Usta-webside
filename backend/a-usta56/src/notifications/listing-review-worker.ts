import type { SupabaseClient } from '@supabase/supabase-js';
const sources = {
  vehicle_listings: ['listing_media','listing-media','vehicle'],
  marketplace_listings: ['marketplace_listing_media','marketplace-media','marketplace'],
  service_provider_listings: ['service_provider_media','provider-media','service_provider'],
  auto_dealer_listings: ['auto_dealer_media','auto-dealer-media','auto_dealer'],
} as const;
type Source=keyof typeof sources;
type Review={source:Source; listing_id:string; revision:string};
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
export async function verifyReview(client:SupabaseClient,review:Review){
  if(!validSource(review.source))throw new Error('Invalid source');
  const [table,bucket]=sources[review.source];
  const {data,error}=await client.from(table).select('storage_path,media_type,owner_id').eq('listing_id',review.listing_id).order('sort_order',{ascending:true}).limit(100);
  if(error||!Array.isArray(data))throw new Error('Media unavailable');
  const images=data.filter(x=>x.media_type==='image');
  if(!images.length)throw new Error('Manifest changed');
  for(const [i,entry] of images.entries()){
    if(!entry.storage_path.startsWith(entry.owner_id+'/'+review.listing_id+'/'))throw new Error('Manifest changed');
    const {data:blob,error:downloadError}=await client.storage.from(bucket).download(entry.storage_path);
    if(downloadError||!blob)throw new Error('Storage temporarily unavailable');
    if(blob.size>maxBytes||!imageHeaderMatches(Buffer.from(await blob.arrayBuffer()),blob.type)){
      const result=await client.rpc('austa_decide_listing_review',{p_source:review.source,p_listing_id:review.listing_id,p_revision:review.revision,p_approve:false,p_reason:`${i+1}-ci şəkil: fayl formatı və ya bütövlüyü uyğun deyil. Orijinal şəkli yenidən yükləyin.`});
      if(result.error)throw new Error('Review changed');
      return;
    }
  }
  // This is ONLY a byte/signature check. A human reviewer still decides the
  // subject, provenance, visual quality, misleading content and accuracy.
  const result=await client.rpc('austa_mark_listing_review_bytes',{p_source:review.source,p_listing_id:review.listing_id,p_revision:review.revision});
  if(result.error)throw new Error('Review changed');
}
export function reviewEmail(mail:{source:string;listing_id:string;status:string;reason?:string},origin:string){
  if(!validSource(mail.source))throw new Error('Invalid source');
  const link=new URL('/',origin);link.searchParams.set('listing',mail.listing_id);link.searchParams.set('source',sources[mail.source][2]);link.searchParams.set('austa_detail','1');
  const approved=mail.status==='approved';
  return {subject:approved?'A-USTA — Elanınız dərc olundu':'A-USTA — Elanınız dərc olunmadı',text:`${approved?'Elanınız yoxlamadan keçdi və dərc olundu.':'Elanınız A-USTA qaydalarına uyğun olmadığı üçün dərc olunmadı.\nSəbəb: '+(mail.reason||'Səbəbi şəxsi kabinetdə yoxlayın.')}\n\nElanın detalları: ${link.href}\n\nA-USTA`};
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
  if(!((test&&testRecipient&&origin.startsWith('https://'))||(prod&&process.env.LISTING_REVIEW_PRODUCTION_ENABLED==='true'))||url!==`https://${ref}.supabase.co`||!key||!from)return null;
  let stopping=false,timer:ReturnType<typeof setTimeout>|undefined,flight:Promise<void>|undefined;
  async function loop(){
    try{
      const queue=await client.rpc('austa_pending_listing_reviews');
      if(!queue.error&&Array.isArray(queue.data))for(const review of queue.data.slice(0,5)){
        if(stopping)break;
        try{await verifyReview(client,review);}catch{/* transient failures stay pending */}
      }
      if(stopping)return;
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
