/* V169F.2D — public verified dealer view; registry identity and explicit listing links only. */
(function(){
'use strict';
const BATCH_SIZE=40;
const directoryLabels={dealer:'Avtosalonlar',service:'Avtoservislər',leasing:'Lizinq şirkətləri',insurance:'Sığorta şirkətləri',store:'Mağazalar',rent:'Rent a Car şirkətləri'};
const bannerSectors=['dealer','service','leasing','insurance','store','rent','moto','sober_driver'];
const fields='id,listing_type,status,seller_profile_id,brand,model,year,mileage,engine,engine_volume,horsepower,fuel_type,price,region,district,barter_available,credit_available,promotion_type,promotion_started_at,promotion_until,published_at,created_at';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let current=null,session=0;
const active=state=>current===state&&state.session===session&&state.root.isConnected;
function close(){
  const state=current;if(!state)return;
  current=null;++session;state.controller?.abort();state.subscription?.unsubscribe();state.observer?.disconnect();state.root.remove();
  if(!document.getElementById('austaFinalListingPage'))document.body.style.overflow=state.overflow;
  if(state.returnFocus?.isConnected)state.returnFocus.focus({preventScroll:true});
}
function status(state,text,retry=false){
  state.message.textContent=text;
  state.retry.hidden=!retry;
}
function controls(state){
  state.more.hidden=!state.profile||!state.hasMore;
  state.more.disabled=state.loading;
  state.more.textContent=state.loading?'Yüklənir...':'Daha çox elan göstər';
}
// Resolve only media attached to already authorized public feed results.
async function hydrateCards(rows){
 const sb=window.AUSTA_SUPABASE,api=window.AUSTA_V151_MARKETPLACE;
 await Promise.all([api?.hydrateVehicleCardMedia?.(rows.filter(r=>r._source==='vehicle')),
 ...Object.entries({marketplace:['marketplace_listing_media','marketplace-media'],service_provider:['service_provider_media','provider-media'],auto_dealer:['auto_dealer_media','auto-dealer-media']}).map(async([source,[table,bucket]])=>{
  const group=rows.filter(r=>r._source===source);if(!group.length)return;
  try{const r=await sb.from(table).select('listing_id,storage_path,is_cover,sort_order').in('listing_id',group.map(x=>x.id)).eq('media_type','image').order('is_cover',{ascending:false}).order('sort_order',{ascending:true});if(r.error)return;
   const items=new Map(group.map(item=>[item.id,item])),seen=new Set();
   const covers=(r.data||[]).filter(m=>items.has(m.listing_id)&&typeof m.storage_path==='string'&&!seen.has(m.listing_id)&&seen.add(m.listing_id));
   const storage=sb.storage.from(bucket);
   // Storage still authorizes each exact path; never reuse URLs across sessions.
   if(typeof storage.createSignedUrls==='function'){
    const urls=new Map();
    for(let i=0;i<covers.length;i+=100){
     const paths=[...new Set(covers.slice(i,i+100).map(m=>m.storage_path))];
     const signed=await storage.createSignedUrls(paths,600);if(signed.error)throw signed.error;
     for(const row of signed.data||[])if(paths.includes(row.path)&&!row.error&&row.signedUrl)urls.set(row.path,row.signedUrl);
    }
    for(const m of covers){const url=urls.get(m.storage_path);if(url)items.get(m.listing_id)._austaV151Image=url;}
   }else{
    // Older adapters: keep concurrency bounded instead of flooding the server.
    for(let i=0;i<covers.length;i+=4)await Promise.all(covers.slice(i,i+4).map(async m=>{const signed=await storage.createSignedUrl(m.storage_path,600);if(!signed.error&&signed.data?.signedUrl)items.get(m.listing_id)._austaV151Image=signed.data.signedUrl;}));
   }
  }catch{/* Missing or denied media stays absent. */}
 })]);
}
// Preserve PostgreSQL's microsecond timestamp and all tie-breakers. Never
// interpolate arbitrary user input into the PostgREST logical filter.
function sellerAfter(row){
 const b=row?.sort_bucket,t=row?.sort_at,s=row?.source,id=row?.id;
 if(!Number.isInteger(b)||b<0||b>3||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/.test(t)||!['vehicle','marketplace','auto_dealer','service_provider'].includes(s)||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id))throw new Error('Invalid public-feed cursor');
 return `sort_bucket.gt.${b},and(sort_bucket.eq.${b},sort_at.lt.${t}),and(sort_bucket.eq.${b},sort_at.eq.${t},source.gt.${s}),and(sort_bucket.eq.${b},sort_at.eq.${t},source.eq.${s},id.lt.${id})`;
}
async function loadBatch(state){
  if(!active(state)||!state.profile||state.loading||!state.hasMore)return;
  state.loading=true;status(state,'Elanlar yüklənir...');controls(state);
  const controller=new AbortController();state.controller=controller;
  try{
    const sb=window.AUSTA_SUPABASE,api=window.AUSTA_V151_MARKETPLACE;
    if(!sb?.from||!api?.hydrateVehicleCardMedia||!api?.vehicleCardHtml)throw new Error('Elanlar hazırda yüklənmir.');
    let query=sb.from('austa_public_listing_feed').select('*',state.cursor?{}:{count:'exact'})
      .eq('payload->>seller_profile_id',state.id).eq('status','active')
      .order('sort_bucket',{ascending:true}).order('sort_at',{ascending:false}).order('source',{ascending:true}).order('id',{ascending:false})
      .limit(BATCH_SIZE+1);
    if(state.cursor)query=query.or(state.cursor);
    if(state.search)query=query.ilike('payload->>title','%'+state.search.replace(/[\\%_]/g,'\\$&')+'%');
    if(state.listingType!=='all')query=query.eq('category',state.listingType==='rent'?'rent':'cars');
    if(typeof query.abortSignal==='function')query=query.abortSignal(controller.signal);
    const {data,error,count}=await query;
    if(!active(state)||controller.signal.aborted)return;
    if(error)throw error;
    if(!Array.isArray(data))throw new Error('Elan məlumatının formatı düzgün deyil.');
    const consumed=data.slice(0,BATCH_SIZE);
    const next=data.length>BATCH_SIZE?sellerAfter(consumed.at(-1)):null;
    if(next&&next===state.cursor)throw new Error('Public-feed cursor did not advance');
    const eligible=consumed.filter(row=>row?.id&&row.status==='active'&&row.payload?.seller_profile_id===state.id&&(state.listingType==='all'||row.category===(state.listingType==='rent'?'rent':'cars'))&&!state.seen.has(row.source+':'+row.id))
      .map(row=>({...row.payload,id:row.id,status:row.status,created_at:row.created_at,published_at:row.published_at,updated_at:row.updated_at,promotion_type:row.promotion_type,promotion_started_at:row.promotion_started_at,promotion_until:row.promotion_until,_category:row.category,_source:row.source}));
    await Promise.all([hydrateCards(eligible),window.AUSTA_SELLER_IDENTITY?.hydrate?.(eligible)]);
    if(!active(state)||controller.signal.aborted)return;
    const markup=eligible.map(item=>window.AUSTA_LISTING_CARDS.render(item._category,item,{promotion:item.promotion_type})).join('');
    if(!state.cursor){
      const covers=eligible.filter(x=>x._austaV151Image).slice(0,5);
      const hero=state.header.querySelector('[data-v447-hero]');
      if(hero&&covers.length&&!state.customBanner){hero.hidden=false;let i=0;const img=hero.querySelector('img');const paint=()=>{img.src=covers[i]._austaV151Image;img.alt=[covers[i].brand,covers[i].model].filter(Boolean).join(' ')||'Biznesin elanı';hero.querySelector('output').textContent=(i+1)+' / '+covers.length;};hero.querySelector('[data-prev]').onclick=()=>{i=(i+covers.length-1)%covers.length;paint();};hero.querySelector('[data-next]').onclick=()=>{i=(i+1)%covers.length;paint();};paint();}
      const phone=eligible.map(x=>String(x.phone||'')).find(p=>/^\+?[\d ()-]{7,24}$/.test(p));
      const call=state.header.querySelector('[data-v447-call]');if(call&&phone){call.hidden=false;call.onclick=()=>{call.textContent=phone;call.onclick=()=>{location.href='tel:'+phone.replace(/[^+\d]/g,'');};};}
    }
    if(count!==null&&count!==undefined)state.header.querySelector('[data-bc-count]').textContent=count+' aktiv elan';
    state.grid.insertAdjacentHTML('beforeend',markup);
    eligible.forEach(item=>state.seen.add(item._source+':'+item.id));
    state.cursor=next;state.hasMore=Boolean(next);
    status(state,state.seen.size?'':state.hasMore?'':'Bu biznesin aktiv elanı yoxdur.');
  }catch(error){
    if(active(state)&&!controller.signal.aborted){console.warn('A-USTA seller listings:',error?.message);status(state,'Elanlar yüklənmədi. Yenidən cəhd edin.',true);}
  }finally{if(active(state)){state.loading=false;controls(state);}}
}
async function resolve(state){
  if(!active(state)||state.resolving)return;
  state.resolving=true;
  status(state,'Biznes profili yüklənir...');state.retry.hidden=true;
  try{
    const api=window.AUSTA_SELLER_IDENTITY;
    if(!api?.resolveFresh)throw new Error('Satıcı məlumatı hazır deyil.');
    const profile=await api.resolveFresh(state.id);
    if(!active(state))return;
    if(!profile||profile.id!==state.id||profile.status!=='active'||profile.verification_status!=='verified'){
      status(state,'Biznes profili mövcud deyil');return;
    }
    state.profile=profile;
    const publicInfo=await window.AUSTA_SUPABASE.rpc('austa_get_public_business_cabinet',{p_seller_profile_id:state.id});
    if(!active(state))return;
    const info=!publicInfo.error&&publicInfo.data?.[0]?.id===state.id?publicInfo.data[0]:{},labels={dealer:'Avtosalon',rent:'Rent a Car',service:'Avtoservis',moto:'Moto / Moped',leasing:'Lizinq şirkəti',insurance:'Sığorta şirkəti',sober_driver:'Ayıq sürücü',store:'Mağaza'};
    const companyLabel=labels[info.sector]||(state.listingType==='rent'?'Rent a Car':api.label?.(profile))||'Biznes';
    state.header.innerHTML=`<div class="v447-seller-hero" data-v447-hero hidden><img alt=""><button type="button" data-prev aria-label="Əvvəlki şəkil">‹</button><button type="button" data-next aria-label="Sonrakı şəkil">›</button><output></output></div><div class="v447-seller-identity"><div style="display:flex;align-items:center;gap:16px"><img data-bc-avatar hidden alt="Şirkət loqosu" style="width:80px;height:80px;object-fit:contain;border-radius:12px"><div><h1 id="austaSellerPageTitle">${esc(profile.display_name||companyLabel)}</h1><div class="austa-seller-page-meta"><span>${esc(companyLabel)}</span>${api.isOfficial(profile)===true?'<span class="austa-seller-page-official">Rəsmi</span>':''}<span data-bc-count></span></div></div></div><button type="button" class="v447-call" data-v447-call hidden>Nömrəni göstər</button></div>${info.description?'<p>'+esc(info.description)+'</p>':''}${info.address?'<p>'+esc(info.address)+'</p>':''}${info.working_hours?'<p>İş saatları: '+esc(info.working_hours)+'</p>':''}${info.created_at?'<p>A-USTA-da '+esc(new Date(info.created_at).toLocaleDateString('az-AZ',{month:'2-digit',year:'numeric'}))+' tarixindən</p>':''}`;
    void (async()=>{const sb=window.AUSTA_SUPABASE,r=await sb.rpc('austa_get_public_seller_avatar',{p_seller_profile_id:state.id});if(!r.data?.[0]?.avatar_path)return;const signed=await sb.storage.from('seller-profile-avatars').createSignedUrl(r.data[0].avatar_path,600);if(active(state)&&signed.data?.signedUrl){const img=state.header.querySelector('[data-bc-avatar]');img.src=signed.data.signedUrl;img.hidden=false;}})().catch(()=>{});
    if(bannerSectors.includes(info.sector))void (async()=>{
      try{const sb=window.AUSTA_SUPABASE,banner=await sb.from('seller_profile_public_banners').select('storage_path').eq('seller_profile_id',state.id).eq('public_consent',true).maybeSingle();
        if(banner.data?.storage_path){const signed=await sb.storage.from('seller-profile-banners').createSignedUrl(banner.data.storage_path,120);if(active(state)&&signed.data?.signedUrl){const hero=state.header.querySelector('[data-v447-hero]');state.customBanner=true;hero.hidden=false;hero.querySelector('img').src=signed.data.signedUrl;hero.querySelector('img').alt=info.sector==='dealer'?'Avtosalonun banneri':'Biznesin banneri';hero.querySelectorAll('button,output').forEach(el=>{el.hidden=true;el.onclick=null;});}}
      }catch{/* Existing listing gallery remains available. */}
    })();
    if(info.sector==='store'){
      const form=document.createElement('form');form.className='v448-seller-search';
      form.innerHTML='<label>Elanlarda axtarış <input name="search" type="search" maxlength="120" placeholder="Məhsulun / elanın adı"></label><button type="submit">Axtar</button>';
      form.onsubmit=e=>{e.preventDefault();if(state.loading)return;state.search=form.elements.search.value.trim();state.grid.replaceChildren();state.seen.clear();state.cursor=null;state.hasMore=true;void loadBatch(state);};
      state.header.append(form);
    }
    await loadBatch(state);
  }catch(error){if(active(state)){console.warn('A-USTA seller page:',error?.message);status(state,'Biznes məlumatı yüklənmədi. Yenidən cəhd edin.',true);}}
  finally{state.resolving=false;}
}
async function open(id,listingType='sale'){
  if(!['sale','rent','all'].includes(listingType))return;
  close();
  if(typeof id!=='string'||!id)return;
  const root=document.createElement('section');root.id='austaSellerPage';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-labelledby','austaSellerPageTitle');root.tabIndex=-1;
  root.innerHTML='<div class="austa-seller-page-inner"><button type="button" class="austa-seller-page-back" data-seller-close>← Geri</button><header data-seller-header><h1 id="austaSellerPageTitle">Biznes profili</h1></header><div data-seller-status role="status" aria-live="polite"></div><button type="button" data-seller-retry hidden>Yenidən cəhd et</button><div class="austa-seller-page-grid" data-seller-grid></div><button type="button" data-seller-more hidden>Daha çox elan göstər</button></div>';
  const state={root,id,listingType,session:++session,profile:null,cursor:null,hasMore:true,loading:false,seen:new Set(),returnFocus:document.activeElement,overflow:document.body.style.overflow};
  state.header=root.querySelector('[data-seller-header]');state.message=root.querySelector('[data-seller-status]');state.grid=root.querySelector('[data-seller-grid]');state.retry=root.querySelector('[data-seller-retry]');state.more=root.querySelector('[data-seller-more]');current=state;
  root.querySelector('[data-seller-close]').addEventListener('click',close);
  state.more.addEventListener('click',()=>void loadBatch(state));
  state.retry.addEventListener('click',()=>{if(!state.loading)void(state.profile?loadBatch(state):resolve(state));});
  root.addEventListener('keydown',event=>{
    if(document.getElementById('austaFinalListingPage'))return;
    if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close();}
    if(event.key==='Tab'){
      const buttons=[...root.querySelectorAll('button:not([disabled]),a[href]')].filter(node=>node.getClientRects().length);
      const first=buttons[0],last=buttons.at(-1);
      if(event.shiftKey&&(document.activeElement===first||document.activeElement===root)){event.preventDefault();last?.focus();}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
    }
  });
  document.body.appendChild(root);document.body.style.overflow='hidden';root.focus({preventScroll:true});
  // Existing listing detail sits above this view. Restore its scroll lock after detail closes.
  state.observer=new MutationObserver(()=>{
    if(!active(state))return;
    const detailOpen=Boolean(document.getElementById('austaFinalListingPage'));
    if(!detailOpen){document.body.style.overflow='hidden';if(state.detailOpen)root.focus({preventScroll:true});}
    state.detailOpen=detailOpen;
  });
  state.observer.observe(document.body,{childList:true});
  const auth=window.AUSTA_SUPABASE?.auth;let authUser;
  try{if(auth?.onAuthStateChange){state.subscription=auth.onAuthStateChange((_event,value)=>{const next=value?.user?.id||null;if(authUser!==undefined&&authUser!==next&&active(state))close();authUser=next;})?.data?.subscription;}}
  catch(error){console.warn('A-USTA seller session:',error?.message);}
  await resolve(state);
}
document.addEventListener('click',event=>{
  const control=event.target.closest?.('button[data-austa-seller-page]');if(!control)return;
  event.preventDefault();event.stopPropagation();void open(control.dataset.austaSellerPage,control.dataset.austaSellerListingType||'sale');
});
// V4.66: canonical public catalogue reader. Retain only bounded, short-lived
// cursor checkpoints. Every page is authorized by its RPC again; never cache
// settled listing DTOs, phone numbers or signed media URLs.
function installDealerCategory(){
 const api=window.AUSTA_V153;if(!api?.fetchCategory||api.fetchCategory.__v438)return;
 const names={cars:'Avtomobillər',rent:'Rent a Car',parts:'Ehtiyat hissələri və aksesuarlar',accessories:'Aksesuarlar',moto:'Moto / Moped',special:'Xüsusi texnika',bus:'Avtobuslar',water:'Su nəqliyyatı',caravan:'Karavanlar',trailer:'Qoşqu / Treyler',plate:'Qeydiyyat nömrələri',service:'Avtoservislər',usta:'Usta profilləri',dealer:'Avtosalon elanları',leasing:'Lizinq şirkətləri',insurance:'Avtomobil sığorta şirkətləri',sober_driver:'Ayıq sürücü şirkətləri'};
 const cache=new Map(),MAX_SESSIONS=8,MAX_CHECKPOINTS=12,MAX_PENDING=32,TTL=15000;
 let boundClient,subscription,generation=0,pendingCount=0;
 const invalidate=()=>{generation++;cache.clear();};
 window.addEventListener('austa:listings:changed',invalidate);
 window.addEventListener('austa:real-listing-created',invalidate);
 function bind(client){
  if(client===boundClient)return;
  subscription?.unsubscribe();boundClient=client;invalidate();let user;
  subscription=client?.auth?.onAuthStateChange?.((event,session)=>{
   if(client!==boundClient)return;
   const next=session?.user?.id||null;
   if((user!==undefined&&user!==next)||(event!=='INITIAL_SESSION'&&event!=='TOKEN_REFRESHED'))invalidate();
   user=next;
  })?.data?.subscription;
 }
 const fetch=async function(value,page=1,filters={}){
  let type=String(value||'').trim().toLowerCase();if(type==='mechanic')type='usta';
  if(!Object.hasOwn(names,type))throw new Error('Kateqoriya tapılmadı.');
  const normalized={...(window.AUSTA_CATEGORY_FILTERS?.normalize(type,filters)||{})};
  const special=type==='dealer'||type==='parts',priceField=type==='rent'?'daily_price':'price';
  let bounds={};
  if(!special){
   const min=normalized[priceField+'_min'],max=normalized[priceField+'_max'];
   delete normalized[priceField+'_min'];delete normalized[priceField+'_max'];
   if(min!=null||max!=null)bounds={AZN:{...(min!=null?{min:Number(min)}:{}),...(max!=null?{max:Number(max)}:{})}};
  }
  const rpc=type==='dealer'?'austa_public_dealer_listing_page':type==='parts'?'austa_public_parts_listing_page':'austa_public_listing_page';
  const key=JSON.stringify([type,Object.entries(normalized).sort(([a],[b])=>a.localeCompare(b)),bounds]);
  const client=window.AUSTA_SUPABASE;bind(client);const version=generation;
  if(!client?.rpc)throw new Error('Elanlar hazırda yüklənmir.');
  const check=()=>{if(version!==generation||window.AUSTA_SUPABASE!==client)throw new Error('Sessiya dəyişdi. Yenidən cəhd edin.');};
  const n=Number(page),target=Number.isSafeInteger(Math.trunc(n))?Math.max(1,Math.trunc(n)):1;
  let state=cache.get(key);
  if(!state||Date.now()-state.at>=TTL)state={at:Date.now(),checkpoints:new Map([[1,null]]),pending:new Map(),tail:Promise.resolve()};
  cache.delete(key);cache.set(key,state);while(cache.size>MAX_SESSIONS)cache.delete(cache.keys().next().value);
  let task=state.pending.get(target);
  if(!task){
   if(pendingCount>=MAX_PENDING)throw new Error('Elan xidməti məşğuldur. Yenidən cəhd edin.');
   pendingCount++;
   const advance=async()=>{
    check();
    let start=1;
    for(const i of state.checkpoints.keys())if(i<=target&&i>start)start=i;
    let c=state.checkpoints.get(start),result;
    for(let i=start;i<=target;i++){
     check();
     const r=await client.rpc(rpc,{p_category:type,p_after_bucket:c?.sort_bucket??null,p_after_at:c?.sort_at??null,p_after_source:c?.source??null,p_after_id:c?.id??null,p_page_size:BATCH_SIZE,p_search:null,p_filters:normalized,p_price_field:priceField,p_price_bounds:bounds,p_promotions_only:false});
     check();if(r.error)throw r.error;
     if(!Array.isArray(r.data))throw new Error('Elan məlumatının formatı düzgün deyil.');
     const rows=r.data.slice(0,BATCH_SIZE),more=r.data.length>BATCH_SIZE,last=rows.at(-1);
     let next=null;
     if(more){sellerAfter(last);next={sort_bucket:last.sort_bucket,sort_at:last.sort_at,source:last.source,id:last.id};if(JSON.stringify(c)===JSON.stringify(next))throw new Error('Public-feed cursor did not advance');}
     // A changed earlier page invalidates all dependent cursor checkpoints.
     if(JSON.stringify(state.checkpoints.get(i+1))!==JSON.stringify(next)){
      for(const j of state.checkpoints.keys())if(j>i)state.checkpoints.delete(j);
     }
     if(next){state.checkpoints.delete(i+1);state.checkpoints.set(i+1,next);}
     while(state.checkpoints.size>MAX_CHECKPOINTS){const victim=[...state.checkpoints.keys()].find(j=>j!==1);state.checkpoints.delete(victim);}
     if(i===target||!more){
      const items=rows.map(row=>({...row.payload,id:row.id,status:row.status,published_at:row.published_at,expires_at:row.expires_at,promotion_type:row.promotion_type,promotion_started_at:row.promotion_started_at,promotion_until:row.promotion_until,last_boosted_at:row.last_boosted_at,_category:special?row.category:type,_source:row.source,__feed_sort_bucket:row.sort_bucket,__feed_sort_at:row.sort_at}));
      result={category:type,categoryName:names[type],page:i,pageSize:BATCH_SIZE,total:(i-1)*BATCH_SIZE+items.length+(more?1:0),totalPages:i+(more?1:0),items};break;
     }
     c=next;
    }
    return result;
   };
   task=state.tail.then(advance).finally(()=>{pendingCount--;if(state.pending.get(target)===task)state.pending.delete(target);});
   state.pending.set(target,task);state.tail=task.then(()=>undefined,()=>undefined);
  }
  const result=JSON.parse(JSON.stringify(await task));check();
  // Callers own distinct row objects; authorized signatures are never retained.
  if(special)await hydrateCards(result.items);
  check();return result;
 };
 fetch.__v438=true;api.fetchCategory=fetch;
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',installDealerCategory,{once:true});else installDealerCategory();

let directory=null;
function closeDirectory(){if(!directory)return;const d=directory;directory=null;d.root.remove();document.body.style.overflow=d.overflow;d.focus?.focus({preventScroll:true});}
async function openDirectory(sector='dealer'){
 if(!Object.hasOwn(directoryLabels,sector))return;
 close();closeDirectory();
 const root=document.createElement('section');root.id='austaBusinessDirectory';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-labelledby','v447-directory-title');root.tabIndex=-1;
 root.innerHTML='<div class="v447-directory-inner"><button type="button" data-close>← Geri</button><div class="v447-directory-header"><div><h1 id="v447-directory-title">Avtosalonlar</h1><p>A-USTA-da təsdiqlənmiş avtomobil satış mərkəzləri</p></div><button type="button" data-listings>Bütün salon elanları</button></div><form class="v447-directory-filter"><label>Salonun adı<input name="name" maxlength="120" placeholder="Adla axtar"></label><label>Avtomobil markası<input name="brand" maxlength="80" placeholder="Məsələn, BMW"></label><label class="v447-official-filter"><input type="checkbox" name="official"> Yalnız rəsmi</label><button type="submit">Axtar</button></form><div class="v447-directory-grid"></div><p role="status"></p><button type="button" data-more hidden>Daha çox salon</button></div>';
 if(sector!=='dealer'){root.querySelector('h1').textContent=directoryLabels[sector];root.querySelector('.v447-directory-header p').remove();root.querySelector('[data-listings]').textContent='Bütün elanlar';root.querySelector('label').firstChild.textContent='Şirkətin adı';root.querySelector('[name=brand]').closest('label').hidden=true;}
 const state={root,overflow:document.body.style.overflow,focus:document.activeElement,cursor:null,busy:false,filters:{p_name:null,p_brand:null,p_official_only:false}};directory=state;
 const status=root.querySelector('[role=status]'),grid=root.querySelector('.v447-directory-grid'),more=root.querySelector('[data-more]'),form=root.querySelector('form'),search=form.querySelector('button');
 const load=async()=>{if(directory!==state||state.busy)return;state.busy=true;more.disabled=true;search.disabled=true;status.textContent=directoryLabels[sector]+' yüklənir…';
  try{const sb=window.AUSTA_SUPABASE,r=await sb.rpc(sector==='dealer'?'austa_public_salon_directory_v2':'austa_public_business_directory_v448',{p_after_id:state.cursor,p_page_size:24,...state.filters,...(sector==='dealer'?{}:{p_sector:sector})});if(r.error)throw r.error;if(directory!==state)return;const rows=(r.data||[]).slice(0,24);
   for(const row of rows){const card=document.createElement('article');card.className='v447-directory-card';card.innerHTML=`<button type="button" class="v447-directory-open"><span class="v447-directory-mark">${esc(String(row.display_name||'').slice(0,2).toUpperCase())}</span><span class="v447-directory-info"><strong>${esc(row.display_name)}</strong><small>${row.official_status==='approved'?'Rəsmi nümayəndə':sector==='dealer'?'Təsdiqlənmiş avtosalon':'Təsdiqlənmiş biznes'} · ${esc(row.listing_count)} aktiv elan</small>${row.description?'<span>'+esc(row.description)+'</span>':''}${row.address?'<span>'+esc(row.address)+'</span>':''}${row.working_hours?'<span>'+esc(row.working_hours)+'</span>':''}</span><span aria-hidden="true">›</span></button>`;card.querySelector('button').onclick=()=>{closeDirectory();void open(row.id,'all');};
    const phone=String(row.public_phone||'');if(/^\+?[\d ()-]{7,24}$/.test(phone)){const call=document.createElement('button');call.type='button';call.className='v447-call';call.textContent='Nömrəni göstər';call.onclick=()=>{call.textContent=phone;call.onclick=()=>{location.href='tel:'+phone.replace(/[^+\d]/g,'');};};card.append(call);}grid.append(card);
    void (async()=>{const a=await sb.rpc('austa_get_public_seller_avatar',{p_seller_profile_id:row.id});if(a.data?.[0]?.avatar_path){const signed=await sb.storage.from('seller-profile-avatars').createSignedUrl(a.data[0].avatar_path,600);if(card.isConnected&&signed.data?.signedUrl){const img=document.createElement('img');img.src=signed.data.signedUrl;img.alt='';card.querySelector('.v447-directory-mark').replaceChildren(img);}}})().catch(()=>{});
   }
   if(rows.length)state.cursor=rows.at(-1).id;more.hidden=(r.data||[]).length<=24;more.textContent='Daha çox göstər';status.textContent=grid.children.length?'':'Axtarışa uyğun biznes tapılmadı.';
  }catch{if(directory===state){status.textContent='Bizneslər yüklənmədi. Yenidən cəhd edin.';more.hidden=false;more.textContent='Yenidən yoxla';}}
  finally{state.busy=false;more.disabled=false;search.disabled=false;}
 };
 form.onsubmit=event=>{event.preventDefault();if(state.busy)return;state.filters={p_name:form.elements.name.value.trim()||null,p_brand:form.elements.brand.value.trim()||null,p_official_only:form.elements.official.checked};state.cursor=null;grid.replaceChildren();void load();};
 root.querySelector('[data-close]').onclick=closeDirectory;root.querySelector('[data-listings]').onclick=()=>{closeDirectory();window.AUSTA_V151_MARKETPLACE?.openCategory(sector==='store'?'parts':sector);};more.onclick=()=>void load();
 root.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeDirectory();}if(e.key==='Tab'){const buttons=[...root.querySelectorAll('button:not([disabled]),input:not([disabled])')].filter(b=>b.getClientRects().length);if(e.shiftKey&&(document.activeElement===buttons[0]||document.activeElement===root)){e.preventDefault();buttons.at(-1)?.focus();}else if(!e.shiftKey&&document.activeElement===buttons.at(-1)){e.preventDefault();buttons[0]?.focus();}}});
 document.body.append(root);document.body.style.overflow='hidden';root.focus({preventScroll:true});await load();
}
window.AUSTA_SELLER_PAGE=Object.freeze({open,close,hydrateCards,openDirectory});
})();
