/* P0.3: private staging + attempt-scoped compensation, not a DB transaction. */
(function(){
'use strict';
let flight=null, completed=null, pending=null, reviewPending=null;
// Trusted source contract; form fields and caller-provided stagingStatus have no authority.
const stagingBySource=Object.freeze({vehicle_listings:'draft',marketplace_listings:'inactive',
  service_provider_listings:'inactive',auto_dealer_listings:'inactive'});
const failure=code=>Object.assign(new Error(code==='PUBLISH_FAILED'
  ? 'Elan yerləşdirilmədi. Məlumatlar saxlanılıb; yenidən cəhd edə bilərsiniz.'
  : 'Elan yerləşdirilmədi. Əvvəlki əməliyyatın təmizlənməsi təsdiqlənmədi; təkrar elan yaradılmadı. Yenidən cəhd edin və ya dəstəyə müraciət edin.'),{code});
const imageFailure=(index,reason)=>Object.assign(new Error(`Elan dərc olunmadı. ${index+1}-ci şəkil: ${reason} Şəkli yenidən seçib cəhd edin.`),{code:'PUBLISH_IMAGE_INVALID'});
async function decodeImage(blob){
  if(typeof window.createImageBitmap==='function'){
    const bitmap=await window.createImageBitmap(blob);
    try{return bitmap.width>0&&bitmap.height>0;}finally{bitmap.close();}
  }
  const url=window.URL.createObjectURL(blob);
  try{
    const image=new window.Image();image.src=url;await image.decode();
    return image.naturalWidth>0&&image.naturalHeight>0;
  }finally{window.URL.revokeObjectURL(url);}
}
// Read back the actual private Supabase Storage bytes before making the row public.
// This verifies transport and image decodability, not the subject or provenance.
async function verifyImages(a){
  const images=a.files.images||[];
  for(let i=0;i<images.length;i++){
    const original=images[i],entry=a.objects[i];
    if(!entry?.path?.startsWith(`${a.user.id}/${a.listing.id}/`))throw imageFailure(i,'yükləmə təsdiqlənmədi.');
    let stored;
    try{
      const response=await a.client.storage.from(a.config.bucket).download(entry.path);
      if(response.error||!response.data)throw new Error();
      stored=response.data;
    }catch{throw imageFailure(i,'Supabase yaddaşından oxunmadı.');}
    if(stored.size!==original.size||!stored.size)throw imageFailure(i,'fayl tam yüklənməyib.');
    if(!/^image\//i.test(stored.type)||stored.type.toLowerCase()!==original.type.toLowerCase())throw imageFailure(i,'fayl formatı uyğun deyil.');
    try{
      const source=new Uint8Array(await original.arrayBuffer()),actual=new Uint8Array(await stored.arrayBuffer());
      if(source.length!==actual.length||!source.every((byte,j)=>byte===actual[j]))throw new Error();
    }catch{throw imageFailure(i,'yüklənmiş fayl seçilmiş şəkillə uyğun gəlmir.');}
    try{if(!await decodeImage(stored))throw new Error();}
    catch{throw imageFailure(i,'şəkil zədələnib və ya oxuna bilmir.');}
  }
}
async function cleanup(a){
  if(!a.listing){
    if(!a.insertStarted)return true;
    // The INSERT response may have been lost after commit. Reconcile only the
    // cryptographically assigned ID and authenticated owner for this attempt.
    if(!a.listingId)return false;
  }
  const sb=a.client,owner=a.user.id;
  try{
    const auth=await sb.auth.getUser();
    if(auth.error||auth.data?.user?.id!==owner)return false;
    if(!a.listing){
      const reconciled=await sb.from(a.config.parentTable).select('id,owner_id,status')
        .eq('id',a.listingId).eq('owner_id',owner).maybeSingle();
      if(reconciled.error)return false;
      // A successful owner-scoped read confirms the ambiguous INSERT did not
      // leave a row. No listing or media cleanup is then necessary.
      if(!reconciled.data)return true;
      if(reconciled.data.id!==a.listingId||reconciled.data.owner_id!==owner)return false;
      a.listing=reconciled.data;
    }
    const id=a.listing.id;
    // Check ownership/state before touching this attempt's media or parent.
    const current=await sb.from(a.config.parentTable).select('id,owner_id,status')
      .eq('id',id).eq('owner_id',owner).maybeSingle();
    if(current.error||!current.data||current.data.owner_id!==owner)return false;
    // Never remove a row after a successful or uncertain review submission.
    if(current.data.status!==a.stagingStatus)return false;
    let clean=true;
    for(const entry of [...a.objects].reverse()){
      if(!entry.path.startsWith(`${owner}/${id}/`)){clean=false;continue;}
      try{
        if(!entry.rowsRemoved){
          const {data,error}=await sb.from(a.config.table).delete()
            .eq('listing_id',id).eq('owner_id',owner).eq('storage_path',entry.path)
            .select('storage_path');
          if(error||!Array.isArray(data))throw failure('PUBLISH_CLEANUP_PENDING');
          entry.rowsRemoved=true;
        }
        if(!entry.objectRemoved){
          const {data,error}=await sb.storage.from(a.config.bucket).remove([entry.path]);
          if(error||!Array.isArray(data)||!data.some(object=>object.name===entry.path))throw failure('PUBLISH_CLEANUP_PENDING');
          entry.objectRemoved=true;
        }
      }catch{clean=false;}
    }
    // Storage policies may require the parent to exist: never remove it early.
    if(!clean)return false;
    const {data,error}=await sb.from(a.config.parentTable).delete()
      .eq('id',id).eq('owner_id',owner).eq('status',a.stagingStatus).select('id');
    if(error||!Array.isArray(data))return false;
    if(data.length===0){
      const check=await sb.from(a.config.parentTable).select('id')
        .eq('id',id).eq('owner_id',owner).maybeSingle();
      if(check.error||check.data)return false;
    }
    return true;
  }catch{return false;}
}
function begin(){
  if(flight)return false;
  completed=null;
  // An unfinished cleanup must survive form reopening.
  return true;
}
function requestId(){
  const api=window.crypto;
  if(typeof api?.randomUUID==='function')return api.randomUUID();
  if(typeof api?.getRandomValues!=='function')return null;
  const bytes=api.getRandomValues(new Uint8Array(16));bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;
  const hex=[...bytes].map(value=>value.toString(16).padStart(2,'0')).join('');
  return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;
}
async function submitReview(a){
  const {data,error}=await Promise.resolve().then(()=>a.client.rpc('austa_submit_listing_review',{p_source:a.config.parentTable,p_listing_id:a.listing.id,p_email:a.email})).catch(()=>({error:true}));
  let confirmed=data;
  if(error||!data||data.id!==a.listing.id||!['pending','rejected','active'].includes(data.status)){
    const read=await a.client.from(a.config.parentTable).select('id,status,owner_id').eq('id',a.listing.id).eq('owner_id',a.user.id).maybeSingle();
    if(read.error||!read.data||read.data.id!==a.listing.id||read.data.owner_id!==a.user.id||!['pending','rejected','active'].includes(read.data.status))throw failure('PUBLISH_FAILED');
    confirmed=read.data;
  }
  const result=a.result;
  return result?.listing?{...result,listing:confirmed}:result?.data?{...result,data:confirmed}:confirmed;
}
function run(options){
  if(flight)return flight;
  if(completed){
    return completed.owner===options.user.id
      ? Promise.resolve(completed.result)
      : Promise.reject(failure('PUBLISH_CLEANUP_PENDING'));
  }
  flight=(async()=>{
    if(pending){
      if(!await cleanup(pending))throw failure('PUBLISH_CLEANUP_PENDING');
      pending=null;
    }
    if(!options.user.email_confirmed_at || !options.email || options.email.trim().toLowerCase()!==String(options.user.email||'').toLowerCase())throw Object.assign(new Error('Hesabınızın təsdiqlənmiş e-poçt ünvanını daxil edin.'),{code:'REVIEW_EMAIL_INVALID'});
    if(reviewPending){
      if(reviewPending.user.id!==options.user.id)throw failure('PUBLISH_CLEANUP_PENDING');
      const result=await submitReview(reviewPending);reviewPending=null;completed={owner:options.user.id,result};return result;
    }
    const listingId=requestId();
    if(!listingId)throw failure('PUBLISH_FAILED');
    const a={client:options.client,user:options.user,config:options.config,
      files:options.files,objects:[],listing:null,listingId,insertStarted:false,activationStarted:false};
    if(!Object.prototype.hasOwnProperty.call(stagingBySource,a.config.parentTable))throw failure('PUBLISH_FAILED');
    // Snapshot the internal table/config so an in-flight caller cannot change the contract.
    a.config={...a.config};
    a.stagingStatus=stagingBySource[a.config.parentTable];
    if(options.stagingStatus!==undefined && options.stagingStatus!==a.stagingStatus ||
       a.config.stagingStatus!==undefined && a.config.stagingStatus!==a.stagingStatus)throw failure('PUBLISH_FAILED');
    let result;
    try{
      result=await options.create(a);
      const listing=result?.listing||result?.data||result;
      if(!listing?.id||listing.owner_id!==a.user.id||listing.status!==a.stagingStatus){
        throw failure('PUBLISH_CLEANUP_PENDING');
      }
      a.listing=listing;
      await options.upload(a);
      await verifyImages(a);
      a.activationStarted=true;a.email=options.email;a.result=result;reviewPending=a;
      result=await submitReview(a);reviewPending=null;
    }catch(error){
      // A rejected SQL statement is known not to have inserted a row. A lost
      // response is ambiguous: block a new create rather than assume rollback.
      if(!a.listing&&/^(22|23|42)[0-9A-Z]{3}$/.test(String(error?.code||'')))a.insertStarted=false;
      if(a.activationStarted){throw Object.assign(new Error('Elanın yoxlama növbəsinə göndərilməsi təsdiqlənmədi. Elanlarım bölməsində statusu yoxlayın.'),{code:'REVIEW_SUBMISSION_UNCERTAIN'});}
      if(!await cleanup(a)){pending=a;throw failure('PUBLISH_CLEANUP_PENDING');}
      if(error?.code==='PUBLISH_IMAGE_INVALID')throw error;
      throw failure('PUBLISH_FAILED');
    }
    completed={owner:a.user.id,result};
    return result;
  })().finally(()=>{flight=null;});
  return flight;
}
window.AUSTA_LISTING_PUBLISH=Object.freeze({begin,run});
})();
