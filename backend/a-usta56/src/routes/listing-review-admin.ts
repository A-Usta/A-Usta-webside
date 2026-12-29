import type { FastifyInstance } from 'fastify';
import { supabase } from '../config/supabase.js';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const buckets=new Set(['listing-media','marketplace-media','provider-media','auto-dealer-media']);
const sources=new Set(['vehicle_listings','marketplace_listings','service_provider_listings','auto_dealer_listings']);
export async function listingReviewAdminRoutes(app:FastifyInstance){
 app.post('/admin/listing-review/detail',{preHandler:requireAuth},async(request,reply)=>{
  reply.header('Cache-Control','private, no-store');
  const input=request.body as {source?:string;listing_id?:string;revision?:string}|null;
  if(!input||!sources.has(input.source||'')||!uuid.test(input.listing_id||'')||!uuid.test(input.revision||''))return reply.code(400).send({error:'Elan məlumatları düzgün deyil.'});
  const actor=(request as AuthenticatedRequest).user.id;
  const {data,error}=await supabase.rpc('austa_admin_listing_review_detail',{p_actor:actor,p_source:input.source,p_listing_id:input.listing_id,p_revision:input.revision});
  if(error||!data||!buckets.has(data.bucket)||!Array.isArray(data.media)||data.media.length>100)return reply.code(403).send({error:'Elan əlçatan deyil və ya baxış dəyişib.'});
  // Paths come only from the authorized DB listing revision. Never accept
  // a client-provided storage path. Signed links expire in 5 minutes.
  const media=[];
  for(const [index,entry] of data.media.entries()){
   if(typeof entry.path!=='string'||!['image','video'].includes(entry.type)||entry.path.split('/')[1]!==input.listing_id)return reply.code(409).send({error:'Media siyahısı düzgün deyil.'});
   const signed=await supabase.storage.from(data.bucket).createSignedUrl(entry.path,300);
   if(signed.error||!signed.data?.signedUrl)return reply.code(503).send({error:'Media əlçatan deyil. Yenidən yoxlayın.'});
   media.push({index:index+1,type:entry.type,url:signed.data.signedUrl});
  }
  // Verify active role again before releasing the signed links.
  const {data:admin,error:adminError}=await supabase.from('profiles').select('id').eq('id',actor).eq('role','admin').eq('is_active',true).maybeSingle();
  if(adminError||!admin)return reply.code(403).send({error:'Admin icazəsi yoxdur.'});
  return reply.send({listing:data.listing,media,vision_status:data.vision_status,vision_findings:data.vision_findings});
 });
}
