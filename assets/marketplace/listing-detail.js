/* P1.6: fresh source-aware detail. Database RLS/Storage remain authoritative. */
(function(){
'use strict';
const sources=Object.freeze({
 vehicle:{table:'vehicle_listings',field:'listing_type',types:{sale:'cars',rent:'rent'},statuses:['draft','active','sold','rented','archived','expired','pending','rejected']},
 marketplace:{table:'marketplace_listings',field:'category',types:Object.fromEntries(['parts','accessories','special','moto','plate','bus','water','caravan','trailer'].map(x=>[x,x])),statuses:['draft','active','sold','inactive','archived','expired','pending','rejected']},
 service_provider:{table:'service_provider_listings',field:'provider_type',types:{service:'service',usta:'usta'},statuses:['draft','active','inactive','archived','expired','pending','rejected']},
 auto_dealer:{table:'auto_dealer_listings',statuses:['draft','active','inactive','archived','expired','pending','rejected']}
});
const own=(o,k)=>typeof k==='string'&&Object.prototype.hasOwnProperty.call(o,k);
let hooks=null,client=null,subscription=null,authKey,authEpoch=0,revision=0,installation=0,active=null,linkSeen=null;
const stale=()=>Object.assign(new Error('Detail context changed'),{stale:true});
// A new-tab listing route must never momentarily show the Home feed.
// Keep private rows behind the existing fresh actor/parent authorization.
let pendingTimer=null;
function routePending(){
 const params=new URL(location.href).searchParams;
 return params.get('austa_detail')==='1'&&Boolean(params.get('listing'));
}
function clearPending(){
 clearTimeout(pendingTimer);pendingTimer=null;
 document.documentElement?.classList.remove('austa-detail-pending');
 document.getElementById('austaDetailLoading')?.remove();
}
function showPending(){
 if(!routePending()||!document.documentElement||!document.body||document.getElementById('austaDetailLoading'))return;
 document.documentElement.classList.add('austa-detail-pending');
 const panel=document.createElement('section');panel.id='austaDetailLoading';panel.setAttribute('aria-label','Elan yüklənir');
 const title=document.createElement('strong');title.textContent='A-USTA';
 const status=document.createElement('div');status.setAttribute('role','status');status.textContent='Elan açılır.';
 const retry=document.createElement('button');retry.type='button';retry.textContent='Yenidən cəhd et';retry.hidden=true;retry.onclick=()=>location.reload();
 panel.append(title,status,retry);document.body.append(panel);
 pendingTimer=setTimeout(()=>{
  if(!panel.isConnected)return;
  // Invalidate an outstanding slow read; a retry must start fresh.
  revision++;active=null;linkSeen=location.href;clearTimeout(linkTimer);
  panel.classList?.add('austa-v435-load-error');title.textContent='Elan yüklənmədi';status.textContent='Bağlantı gecikir. Yenidən cəhd edin.';retry.hidden=false;
 },25000);
}
function reference(id,source='vehicle'){
 if(!own(sources,source)||typeof id!=='string'||!id.trim()||id.length>128)throw new Error('Unavailable');
 return {id,source,config:sources[source]};
}
const key=s=>s?.user?.id?s.user.id+':'+(s.access_token||''):'';
function stop(page){page?.querySelectorAll?.('video').forEach(video=>{try{video.pause();}catch{}});}
function dismiss(){
 const page=document.getElementById('austaFinalListingPage');stop(page);hooks?.close?.();page?.remove();
}
function close(event){
 event?.preventDefault?.();event?.stopPropagation?.();event?.stopImmediatePropagation?.();
 const standalone=routePending();const focus=active?.focus;revision++;active=null;dismiss();clearPending();
 if(document.body)document.body.style.overflow='';
 try{const url=new URL(location.href);url.searchParams.delete('listing');url.searchParams.delete('source');url.searchParams.delete('austa_detail');if(url.hash.startsWith('#listing='))url.hash='';history.replaceState(null,'',url.pathname+url.search+url.hash);}catch{}
 if(focus?.isConnected)focus.focus?.({preventScroll:true});
 if(standalone)window.AUSTA_V151_MARKETPLACE?.loadMore?.();
}
function bind(){
 const next=window.AUSTA_SUPABASE;if(client===next)return;
 const wasBound=Boolean(client);subscription?.unsubscribe?.();client=next;authKey=undefined;authEpoch++;if(wasBound)close();
 const observed=client;
 subscription=client?.auth?.onAuthStateChange?.((_event,session)=>{
  if(client!==observed||window.AUSTA_SUPABASE!==observed)return;
  const nextKey=key(session);
  // Initial delivery establishes identity; later changes invalidate in-flight reads.
  // The first auth callback establishes the tab's session; it must not erase a
  // listing route before the detail hooks have consumed its query parameters.
  if(authKey!==nextKey&&authKey!==undefined){authEpoch++;close();}
  authKey=nextKey;
 })?.data?.subscription;
}
function current(c){return c.revision===revision&&c.epoch===authEpoch&&c.installation===installation&&c.client===window.AUSTA_SUPABASE&&c.body===document.body&&document.getElementById('austaFinalListingPage')===(c.page||c.anchor||null)&&(!c.page||c.page.isConnected!==false);}
function check(c){if(!current(c))throw stale();}
async function actor(c){
 check(c);if(!c.client?.auth)throw new Error('Unavailable');
 const session=await c.client.auth.getSession();check(c);if(session.error)throw new Error('Unavailable');
 const value=session.data?.session;let user=null;
 if(value?.user?.id){const result=await c.client.auth.getUser();check(c);if(result.error||result.data?.user?.id!==value.user.id)throw new Error('Unavailable');user=result.data.user;}
 const nextKey=key(value);if(c.key!==undefined&&c.key!==nextKey){authEpoch++;close();throw stale();}
 c.key=nextKey;c.user=user;authKey=nextKey;
}
async function read(c){
 await actor(c);
 let data=null,error=null;
 // All private rows are explicitly owner-scoped. Public detail always uses the redacted public projection.
 if(c.user){
  const ownerColumns={vehicle: 'id,owner_id,listing_type,status,brand,model,year,mileage,body_type,fuel_type,transmission,engine,color,price,daily_price,currency,deposit,region,district,address,description,phone,has_video,created_at,updated_at,published_at,expires_at,promotion_type,promotion_started_at,promotion_until,last_boosted_at,engine_volume,horsepower,drivetrain,vehicle_condition,seats,damage_condition,market,barter_available,credit_available,seller_profile_id,vin_public,rental_type,contact_name,details', marketplace: 'id,owner_id,category,status,title,description,details,price,currency,brand,model,year,condition,region,district,address,phone,latitude,longitude,has_video,created_at,updated_at,published_at,expires_at,promotion_type,promotion_started_at,promotion_until,last_boosted_at,seller_profile_id', service_provider: 'id,owner_id,provider_type,status,title,name,phone,message_contact,specialty,services,about,details,experience,working_hours,region,district,address,latitude,longitude,rating,reviews_count,created_at,updated_at,published_at,promotion_type,promotion_started_at,promotion_until,last_boosted_at,seller_profile_id', auto_dealer: 'id,owner_id,status,dealer_name,contact_name,phone,message_contact,region,district,address,working_hours,brands,vehicle_condition,credit_available,leasing_available,barter_available,delivery_available,about,details,latitude,longitude,created_at,updated_at,published_at,expires_at,promotion_type,promotion_started_at,promotion_until,last_boosted_at,seller_profile_id'};
  const owned=await c.client.from(c.config.table).select(ownerColumns[c.source]).eq('id',c.id).eq('owner_id',c.user.id).maybeSingle();check(c);
  if(owned.data?.owner_id===c.user.id)data=owned.data;
  if(data&&c.source==='vehicle'){
   const privateVin=await c.client.rpc('austa_get_owned_vehicle_listing_vin',{p_listing_id:c.id});check(c);
   if(privateVin.error)throw new Error('Unavailable');
   data.vin=typeof privateVin.data==='string'?privateVin.data:null;
  }
 }
 if(!data){
  const result=await c.client.from('austa_public_listing_feed').select('*').eq('source',c.source).eq('id',c.id).maybeSingle();check(c);
  error=result.error;
  if(result.data)data={...result.data.payload,id:result.data.id,owner_id:result.data.owner_id,status:result.data.status,
   created_at:result.data.created_at,updated_at:result.data.updated_at,published_at:result.data.published_at,expires_at:result.data.expires_at,
   promotion_type:result.data.promotion_type,promotion_started_at:result.data.promotion_started_at,
   promotion_until:result.data.promotion_until,last_boosted_at:result.data.last_boosted_at};
 }
 check(c);
 if(error||!data||String(data.id)!==c.id)return null;
 // The owner provider projection cannot read expires_at in TEST.
 if(c.source==='service_provider'&&data.owner_id===c.user?.id&&!data.expires_at&&['active','expired'].includes(data.status)){
  const published=Date.parse(data.published_at||data.created_at);
  if(Number.isFinite(published))data={...data,expires_at:new Date(published+30*86400000).toISOString()};
 }
 if(data.status==='active'&&data.expires_at&&Date.parse(data.expires_at)<=Date.now())data={...data,status:'expired'};
 const baseType=c.config.field?c.config.types[data[c.config.field]]:'dealer';
 const subtype=baseType==='service'&&['leasing','insurance','sober_driver'].includes(data.details?.service_category)?data.details.service_category:null;
 const type=subtype||baseType;
 if(!type||c.config.field&&!own(c.config.types,data[c.config.field])||c.expected&&type!==c.expected&&c.expected!==baseType)return null;
 const owner=Boolean(c.user&&data.owner_id===c.user.id);
 if(!c.config.statuses.includes(data.status)||data.status!=='active'&&!owner)return null;
 c.owner=owner;c.type=type;
 return {...data,category:type,__austa_table:c.config.table,__austa_source:c.source,_austaSupabase:true};
}
function mount(c,page){
 check(c);c.page=null;dismiss();check(c);
 const standalone=new URL(location.href).searchParams.get('austa_detail')==='1';
 if(standalone)page.classList.add('austa-v426-fullpage');
 document.body.appendChild(page);c.page=page;active=c;clearPending();
 page.setAttribute('aria-label',standalone?'Elan detal səhifəsi':'Elan məlumatları');page.tabIndex=-1;
 if(standalone){
  page.addEventListener('keydown',event=>{if(event.key==='Escape'&&!page.querySelector('.austa-v425-gallery-open'))close(event);});
 }else{
  page.setAttribute('role','dialog');page.setAttribute('aria-modal','true');
  page.addEventListener('keydown',event=>{if(event.key==='Escape')close(event);});
  document.body.style.overflow='hidden';
 }
 page.focus?.({preventScroll:true});
 try{history.replaceState(null,'',url(c.id,c.source));linkSeen=location.href;}catch{}
}
function unavailable(c){
 check(c);const page=document.createElement('div');page.id='austaFinalListingPage';
 page.innerHTML='<div class="austa-p16-unavailable"><h1>Bu elan artıq əlçatan deyil.</h1><button type="button" data-detail-unavailable-close>Geri</button></div>';
 page.querySelector('[data-detail-unavailable-close]')?.addEventListener('click',close);mount(c,page);return false;
}
function context(ref){return {...ref,client,epoch:authEpoch,revision,installation,focus:document.activeElement,body:document.body,anchor:document.getElementById('austaFinalListingPage')};}
async function open(id,source='vehicle',expected){
 bind();const focus=active?.focus||document.activeElement;revision++;dismiss();
 let ref;try{ref=reference(id,source);}catch{ref={id:typeof id==='string'?id:'',source:'vehicle'};}
 const c={...context(ref),focus,expected};c.isCurrent=()=>current(c);c.mount=page=>mount(c,page);active=c;
 try{
  if(!ref.config||!hooks)throw new Error('Unavailable');
  let row=await read(c);if(!row)return unavailable(c);
  // These two independent authorized reads overlap. Keep the final fresh
  // parent and actor checks AFTER both finish, never render stale/private rows.
  const identity=row.seller_profile_id&&window.AUSTA_SELLER_IDENTITY?.resolveFresh
   ? window.AUSTA_SELLER_IDENTITY.resolveFresh(row.seller_profile_id):Promise.resolve();
  [row]=await Promise.all([hooks.hydrate(row),identity]);check(c);
  const fresh=await read(c);if(!fresh)return unavailable(c);
  // An attachment/subtype change during hydration requires a new explicit open.
  if(fresh.seller_profile_id!==row.seller_profile_id||fresh[c.config.field]!==row[c.config.field])return unavailable(c);
  await actor(c);check(c);
  const item={...row,...fresh,image_paths:row.image_paths,cover_image_path:row.cover_image_path,video_path:row.video_path,_austaMediaError:row._austaMediaError};
  if(c.owner&&['pending','rejected'].includes(item.status)){
   const review=await Promise.resolve().then(()=>c.client.rpc('austa_my_listing_reviews')).catch(()=>({error:true}));check(c);
   item._reviewReason=review.error?'İmtina səbəbi hazırda əlçatan deyil.':(review.data||[]).find(r=>r.source===c.config.table&&String(r.listing_id)===c.id)?.reason;
  }
  c.item=item;await hooks.render(item,c);check(c);
  if(c.owner&&['pending','rejected','expired'].includes(item.status)){
   const side=c.page?.querySelector('.austa-final-side-card')||c.page;
   const notice=document.createElement('div');notice.setAttribute('role','status');
   notice.style.cssText='padding:12px 16px;border-radius:8px;margin:0 0 12px;font-weight:600;white-space:pre-wrap;background:'+(item.status==='pending'?'#fff2cc;color:#765400':item.status==='expired'?'#edf0f2;color:#475569':'#fce4e4;color:#9b2020');
   notice.textContent=item.status==='expired'?'Elanın müddəti bitib.':item.status==='pending'?'Elan yoxlama üçün gözləmədədir. Təsdiqdən əvvəl ictimai elanda görünməyəcək.':'Elan A-USTA qaydalarına uyğun deyil. '+(item._reviewReason||'İmtina səbəbi hazırda əlçatan deyil.');
   side?.prepend(notice);
   if(item.status==='pending'){
    const refresh=document.createElement('button');refresh.type='button';refresh.textContent='Yoxlama statusunu yenilə';
    refresh.style.cssText='display:block;margin-top:8px;text-decoration:underline';
    refresh.addEventListener('click',()=>{if(current(c))void open(c.id,c.source,c.expected);});
    notice.appendChild(refresh);
    // While this exact owner detail is open, check for a server decision.
    // Do not refresh unrelated listings or retain a timer after navigation.
    const refreshWhenDecided=async()=>{if(!current(c))return;try{const row=await read(c);if(!current(c))return;if(!row||row.status!=='pending'){window.AUSTA_V169D?.invalidate?.();void open(c.id,c.source,c.expected);return;}}catch{}if(current(c))window.setTimeout?.(refreshWhenDecided,20000);};
    window.setTimeout?.(refreshWhenDecided,20000);
   }
  }
  return true;
 }catch(error){if(!current(c)||error.stale)return false;return unavailable(c);}
}
async function lookup(id,source='vehicle'){
 bind();const c=context(reference(id,source)),row=await read(c);await actor(c);check(c);
 return row?{source:c.config.table,canonicalSource:c.source,listing:row}:null;
}
// Read-only presentation data for the exact already mounted, authorized page.
 // Never use this for a new open, a promotion, or a lifecycle action.
function presentation(page,id,source){
 const c=active;
 if(!c||!c.item||c.page!==page||c.id!==id||c.source!==source||!current(c))return null;
 return {listing:{...c.item}};
}
function url(id,source='vehicle'){
 reference(id,source);const value=new URL(location.href);value.searchParams.set('listing',id);value.searchParams.set('source',source);value.hash='';return value.href;
}
async function share(id,source,title){
 const href=url(id,source);try{if(navigator.share){await navigator.share({title,url:href});return;}}catch(error){if(error.name==='AbortError')return;}
 if(navigator.clipboard?.writeText){try{await navigator.clipboard.writeText(href);return;}catch{}}
 window.prompt?.('Elan linkini kopyala:',href);
}
function management(item){return {...item,__austa_source:item.__austa_source,__austa_title:item.title||item.dealer_name||[item.brand,item.model].filter(Boolean).join(' ')};}
async function promote(id,source,type){
 if(!['boost','vip','premium'].includes(type))return;
 try{const found=await lookup(id,source);if(found)await window.AUSTA_PROMOTION_V157?.open(management(found.listing),type);}catch{}
}
let linkWaits=0,linkTimer=null;
function openLink(){
 const href=location.href;if(linkSeen===href)return;
 const value=new URL(href),fragment=new URLSearchParams(value.hash.replace(/^#/,''));
 const id=value.searchParams.get('listing')||fragment.get('listing');if(!id)return;
 showPending();
 if(!hooks||!window.AUSTA_SUPABASE){if(linkWaits++<(routePending()?250:80)){clearTimeout(linkTimer);linkTimer=setTimeout(openLink,100);}return;}
 linkWaits=0;linkSeen=href;return open(id,value.searchParams.get('source')||fragment.get('source')||'vehicle');
}
function install(value){hooks=value;installation++;if(new URL(location.href).searchParams.has('listing'))setTimeout(openLink,0);}
window.AUSTA_LISTING_DETAIL=Object.freeze({install,open,lookup,presentation,close,url,share,promote,openLink});
showPending();
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',openLink,{once:true});else setTimeout(openLink,0);
window.addEventListener('hashchange',openLink);
})();
