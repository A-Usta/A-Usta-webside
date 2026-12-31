/* V4.8 uses the existing, RLS-protected video engagement RPCs shared with MOBILE. */
(function(){
'use strict';
const rpcNames={get:'austa_get_video_engagement',view:'austa_record_video_view',like:'austa_toggle_video_like',comments:'austa_list_video_comments',add:'austa_add_video_comment'};
const rpc=(name,args)=>{const client=window.AUSTA_SUPABASE;if(!client?.rpc)throw new Error('Video xidməti hazırda əlçatan deyil.');return client.rpc(rpcNames[name],args);};
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dealerCards=[];
const cardSelector='#austaV22VideoGrid .austa-v155-real-video-card,#austaV159RealViewer .austa-v159-viewer-card';
function cards(){return [...document.querySelectorAll(cardSelector)];}
function sortHomeCards(){const grid=document.getElementById('austaV22VideoGrid');if(!grid)return;const current=[...grid.querySelectorAll('.austa-v155-real-video-card')],rows=[...current];rows.sort((a,b)=>(Date.parse(b.dataset.v48CreatedAt||'')||0)-(Date.parse(a.dataset.v48CreatedAt||'')||0)||`${a.dataset.v48Source||'vehicle'}:${a.dataset.listingId}`.localeCompare(`${b.dataset.v48Source||'vehicle'}:${b.dataset.listingId}`));if(rows.some((card,index)=>card!==current[index]))rows.forEach(card=>grid.append(card));}
// Preload only the previews that can become visible. A playing video is never
// reset and an already-loaded poster is not discarded. Signed sources remain
// attached for the existing full-screen viewer; no additional cache is created.
function nearHomeViewport(bounds){
 return !document.hidden&&bounds.width>0&&bounds.height>0&&bounds.bottom>=-200&&bounds.top<=innerHeight+200&&bounds.right>0&&bounds.left<innerWidth;
}
const readyHomePreviews=new WeakSet();
function prioritizePreview(card,near){
 const video=card.querySelector('video');if(!video)return;
 const eligible=near&&!card.inert;
 if(eligible){
  if(video.dataset.v468Poster&&!video.poster)video.poster=video.dataset.v468Poster;
  if(video.preload!=='metadata'&&video.paused)video.preload='metadata';
  if(!readyHomePreviews.has(card)){readyHomePreviews.add(card);scheduleRefresh(card);}
 }else{
  readyHomePreviews.delete(card);
  if(video.paused&&video.preload!=='none')video.preload='none';
 }
}
// Legacy layout scripts still write inline overflow rules. Own the final Home-only
// layout before paint, without dropping any source card from the vertical viewer.
function fitHomePreviews(grid){
 const rules={'flex-wrap':'nowrap','overflow-x':'clip','overflow-y':'clip','scrollbar-width':'none','scroll-snap-type':'none','touch-action':'pan-y'};
 for(const [property,value] of Object.entries(rules))if(grid.style.getPropertyValue(property)!==value||grid.style.getPropertyPriority(property)!=='important')grid.style.setProperty(property,value,'important');
 const bounds=grid.getBoundingClientRect(),style=getComputedStyle(grid);
 const width=bounds.width-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight)-parseFloat(style.borderLeftWidth)-parseFloat(style.borderRightWidth),gap=parseFloat(style.columnGap)||0;
 const previews=[...grid.querySelectorAll('.austa-v159-real-video-card')];
 if(width<=0||!previews.length)return;
 const slots=Math.max(1,Math.ceil((width+gap)/(215+gap)));
 const size=Math.floor((width-gap*(slots-1))/slots*100)/100+'px';
 if(grid.style.getPropertyValue('--v4258-preview-width')!==size)grid.style.setProperty('--v4258-preview-width',size);
 for(const [index,card] of previews.entries()){
  // The original video loader sets inline !important widths; override only Home preview sizing.
  const widthValue='var(--v4258-preview-width)';
  for(const [property,value] of [['width',widthValue],['min-width',widthValue],['max-width',widthValue],['flex','0 0 '+widthValue]])if(card.style.getPropertyValue(property)!==value||card.style.getPropertyPriority(property)!=='important')card.style.setProperty(property,value,'important');
  const clipped=index>=slots;
  if(card.inert!==clipped)card.inert=clipped;
  card.classList.toggle('v4255-preview-clipped',clipped);
  prioritizePreview(card,nearHomeViewport(bounds));
 }
}
function statusNode(card){let node=card.querySelector('.v48-video-status');if(!node){node=document.createElement('small');node.className='v48-video-status';node.setAttribute('role','status');card.append(node);}return node;}
function args(card){return {p_source:card.dataset.v48Source||'vehicle',p_listing_id:card.dataset.listingId};}
const likeRevisions=new Map(),pendingLikes=new Set();
const engagementKey=card=>JSON.stringify(args(card));
async function refresh(card,confirmedLiked){const key=engagementKey(card),revision=likeRevisions.get(key)||0;const {data,error}=await rpc('get',args(card));if(error)throw error;if(revision!==(likeRevisions.get(key)||0))return;const row=Array.isArray(data)?data[0]:data;if(!row)throw new Error('Video statistikası əlçatan deyil.');const like=card.querySelector('[data-v164-action="like"] .austa-v164-count');const comments=card.querySelector('[data-v164-action="comment"] small');if(like)like.textContent=String(Number(row.like_count)||0);if(comments)comments.textContent=`${Number(row.comment_count)||0} şərh`;const button=card.querySelector('[data-v164-action="like"]');if(button){const liked=typeof confirmedLiked==='boolean'?confirmedLiked:Boolean(row.viewer_liked);button.setAttribute('aria-pressed',String(liked));button.classList.toggle('is-active',liked);}statusNode(card).textContent=`${Number(row.view_count)||0} baxış`;}
// Background engagement reads share four slots per tab. Drop stale queued
// work (it will be refreshed when visible) instead of building a polling backlog.
const backgroundCards=new WeakSet(),backgroundQueue=[];
let backgroundActive=0;
function pumpBackground(){
 while(backgroundActive<4&&backgroundQueue.length){
  const {card,deadline}=backgroundQueue.shift();
  if(!card.isConnected||document.hidden||Date.now()>=deadline||pendingLikes.has(engagementKey(card))){backgroundCards.delete(card);continue;}
  backgroundActive++;
  void refresh(card).catch(()=>{if(card.isConnected&&!pendingLikes.has(engagementKey(card)))statusNode(card).textContent='Statistika hazırda əlçatan deyil.';}).finally(()=>{backgroundActive--;backgroundCards.delete(card);pumpBackground();});
 }
}
function scheduleRefresh(card){
 if(document.hidden||backgroundCards.has(card)||backgroundQueue.length>=32)return;
 backgroundCards.add(card);backgroundQueue.push({card,deadline:Date.now()+3000});pumpBackground();
}
const viewed=new WeakSet();
async function recordView(card){if(viewed.has(card))return;viewed.add(card);const {data,error}=await rpc('view',args(card));if(!error)statusNode(card).textContent=`${Number(data)||0} baxış`;}
function bindCard(card){if(card.dataset.v48Engagement==='1')return;card.dataset.v48Engagement='1';const count=card.querySelector('[data-v164-action="like"] .austa-v164-count');if(count)count.textContent='…';const icon=card.querySelector('[data-v164-action="like"] span');if(icon)icon.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78Z"/></svg>';if(!card.closest('#austaV22VideoGrid'))scheduleRefresh(card);const video=card.querySelector('video');video?.addEventListener('play',()=>{void recordView(card);},{once:true});if(video&&!video.paused)void recordView(card);}
function videoAfter(row){
 const t=row?.created_at,id=row?.id;
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/.test(t)||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id))throw new Error('Invalid video cursor');
 return `created_at.lt.${t},and(created_at.eq.${t},id.lt.${id})`;
}
async function loadDealerVideos(){
 const client=window.AUSTA_SUPABASE,grid=document.getElementById('austaV22VideoGrid');if(!client?.from||!client?.storage||!grid)return;
 const known=new Set(cards().filter(card=>card.dataset.v48Source==='auto_dealer').map(card=>card.dataset.listingId));let cursor=null,added=0;
 try{
  while(true){let query=client.from('auto_dealer_media').select('id,listing_id,storage_path,poster_path,media_type,sort_order,created_at').eq('media_type','video').order('created_at',{ascending:false}).order('id',{ascending:false}).limit(80);if(cursor)query=query.or(cursor);const {data:mediaRows,error:mediaError}=await query;if(mediaError)throw mediaError;const rows=mediaRows||[];if(!rows.length)break;const next=rows.length===80?videoAfter(rows.at(-1)):null;if(next&&next===cursor)throw new Error('Video cursor did not advance');cursor=next;
   const ids=[...new Set(rows.filter(row=>typeof row.listing_id==='string'&&typeof row.storage_path==='string'&&!known.has(row.listing_id)).map(row=>row.listing_id))];if(!ids.length){if(rows.length<80)break;continue;}
   const {data:parents,error:parentError}=await client.from('austa_public_listing_feed').select('*').eq('source','auto_dealer').in('id',ids);if(parentError)throw parentError;const publicRows=new Map((parents||[]).map(row=>[String(row.id),row]));
   const eligible=rows.filter(media=>publicRows.has(String(media.listing_id||''))&&!known.has(String(media.listing_id||'')));if(!eligible.length){if(rows.length<80)break;continue;}
   const paths=[...new Set(eligible.map(media=>media.storage_path))],posterPaths=[...new Set(eligible.map(media=>media.poster_path).filter(Boolean))];const [videoResult,posterResult]=await Promise.all([client.storage.from('auto-dealer-media').createSignedUrls(paths,3600),posterPaths.length?client.storage.from('auto-dealer-media').createSignedUrls(posterPaths,3600):Promise.resolve({data:[],error:null})]);if(videoResult.error)throw videoResult.error;const videoUrls=new Map((videoResult.data||[]).filter(row=>row.signedUrl).map(row=>[row.path,row.signedUrl]));const posterUrls=new Map((posterResult.data||[]).filter(row=>row.signedUrl).map(row=>[row.path,row.signedUrl]));
   for(const media of eligible){const id=String(media.listing_id||'');if(known.has(id))continue;const parent=publicRows.get(id);const videoUrl=videoUrls.get(media.storage_path);if(!parent||!videoUrl)continue;const payload=parent.payload||{};const poster=posterUrls.get(media.poster_path)||'';
    const title=[payload.dealer_name,payload.region].filter(Boolean).join(' · ')||'Avtosalon elanı';const card=document.createElement('article');card.className='austa-v22-video-card austa-v155-real-video-card austa-v159-real-video-card v48-dealer-video';card.dataset.austaRealVideo='1';card.dataset.listingId=id;card.dataset.austaListingId=id;card.dataset.v48Source='auto_dealer';card.dataset.v48CreatedAt=media.created_at||'';card.dataset.austaV136Type='dealer';
    const thumb=document.createElement('div');thumb.className='austa-v22-video-thumb';const player=document.createElement('video');player.preload='none';if(poster)player.dataset.v468Poster=poster;player.src=videoUrl;player.playsInline=true;player.muted=true;player.controls=true;player.setAttribute('aria-label',title+' videosu');thumb.append(player);
    const info=document.createElement('div');info.className='austa-v159-info';info.innerHTML='<span class="austa-v159-kind">AVTOSALON</span><b title="'+esc(title)+'">'+esc(title)+'</b><span class="austa-v159-meta">'+esc(payload.about||'Aktiv elan')+'</span>';
    const actions=document.createElement('div');actions.className='austa-v164-video-actions';actions.innerHTML='<button type="button" data-v164-action="like" aria-label="Bəyən" aria-pressed="false"><span aria-hidden="true">♥</span><small class="austa-v164-count">0</small></button><button type="button" data-v164-action="comment" aria-label="Şərhlər"><span aria-hidden="true">💬</span><small>0 şərh</small></button><button type="button" data-v48-open-listing>Elana bax →</button>';
    card.append(thumb,info,actions);grid.append(card);window.AUSTA_REAL_HOME_VIDEOS_V159?.register(card,{listingId:id,type:'dealer',headline:title,title,city:payload.city||payload.region||'',year:payload.year||payload.model_year||'',mileage:payload.mileage??payload.odometer??'',price:payload.price!=null?String(payload.price)+' '+String(payload.currency||'AZN'):'',sellerProfileId:payload.seller_profile_id||null});dealerCards.push(card);known.add(id);added++;
   }
   if(rows.length<80)break;
  }
  sortHomeCards();
 }catch(error){console.warn('[A-USTA V4.8] Avtosalon video lentini yükləmək mümkün olmadı.');}
}
function showComments(card){
 const prior=document.getElementById('v48VideoComments');prior?.remove();
 const opener=card.querySelector('[data-v164-action="comment"]'),root=document.createElement('div');root.id='v48VideoComments';root.className='v48-comments-backdrop';
 root.innerHTML='<section role="dialog" aria-modal="true" aria-labelledby="v48CommentsTitle"><header><h3 id="v48CommentsTitle">Şərhlər</h3><button type="button" data-close aria-label="Bağla">×</button></header><div class="v48-comment-list" aria-live="polite">Yüklənir…</div><form><textarea id="v48CommentText" aria-label="Şərhiniz" placeholder="Şərh yazın…" rows="1" maxlength="1000" required></textarea><button type="submit" aria-label="Şərhi göndər" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13"/></svg></button><p class="v48-comment-error" role="alert"></p></form></section>';
 document.body.append(root);
 const list=root.querySelector('.v48-comment-list'),error=root.querySelector('.v48-comment-error'),input=root.querySelector('textarea'),submit=root.querySelector('button[type=submit]'),title=root.querySelector('h3');
 let sending=false,loadRevision=0;
 const close=()=>{clearInterval(timer);root.remove();opener?.focus();};
 root.querySelector('[data-close]').addEventListener('click',close);root.addEventListener('click',e=>{if(e.target===root)close();});root.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}});
 const syncInput=()=>{submit.disabled=sending||!input.value.trim();};input.addEventListener('input',syncInput);
 async function load(){
  const revision=++loadRevision;const statsRead=Promise.resolve().then(()=>rpc('get',args(card))).catch(()=>null);const {data,error:failure}=await rpc('comments',args(card));if(revision!==loadRevision||!root.isConnected)return;
  if(failure){list.textContent=failure.message||'Şərhləri yükləmək mümkün olmadı.';return;}
  const rows=Array.isArray(data)?data:[];const scrollTop=list.scrollTop;list.replaceChildren();
  if(!rows.length)list.textContent='Hələ şərh yoxdur.';
  for(const row of rows){
   const entry=document.createElement('div');entry.className='v48-comment-row';
   const avatar=document.createElement('span');avatar.className='v48-comment-avatar';avatar.setAttribute('aria-hidden','true');avatar.innerHTML='<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></svg>';
   // The existing shared RPC intentionally exposes no author identity or avatar.
   const content=document.createElement('div');content.className='v48-comment-body';const name=document.createElement('strong');name.textContent=row.is_mine?'Siz':'İstifadəçi';
   const body=document.createElement('span');body.textContent=row.body;const time=document.createElement('time');time.dateTime=row.created_at;time.textContent=Number.isFinite(Date.parse(row.created_at))?new Date(row.created_at).toLocaleString('az-AZ',{timeZone:'Asia/Baku'}):'';content.append(name,body,time);entry.append(avatar,content);list.append(entry);
  }
  list.scrollTop=scrollTop;
  try{const stats=await statsRead;if(!stats||revision!==loadRevision||!root.isConnected)return;const summary=Array.isArray(stats.data)?stats.data[0]:stats.data;if(!stats.error&&summary){title.textContent='Şərhlər ('+Number(summary.comment_count)+')';const counter=card.querySelector('[data-v164-action="comment"] small');if(counter)counter.textContent=Number(summary.comment_count)+' şərh';}}catch{}
 }
 root.querySelector('form').addEventListener('submit',async e=>{e.preventDefault();const body=input.value.trim();if(sending||!body)return;error.textContent='';sending=true;syncInput();try{const {data,error:failure}=await rpc('add',{...args(card),p_body:body});if(failure)throw failure;const saved=Array.isArray(data)?data[0]:data;if(!saved?.comment_id)throw new Error('Şərh göndərilmədi. Yenidən cəhd edin.');input.value='';await load();await refresh(card);}catch(failure){error.textContent=failure?.message||'Şərhi göndərmək mümkün olmadı.';}finally{sending=false;syncInput();}});
 let refreshing=false;const tick=async()=>{if(!root.isConnected){clearInterval(timer);return;}if(document.hidden||refreshing||sending)return;refreshing=true;try{await load();}catch{}finally{refreshing=false;}};
 const timer=setInterval(tick,8000);void load().catch(()=>{list.textContent='Şərhləri yükləmək mümkün olmadı.';});root.querySelector('[data-close]').focus();
}
// The actual viewer owns the active-card click; do not compete with legacy
// capture listeners or depend on the asynchronously loaded adapter's order.
async function handleAction(card,actionButton){
 if(!card.matches('#austaV159RealViewer .austa-v159-viewer-card')||card.inert||!actionButton||!card.contains(actionButton))return;
 const action=actionButton.dataset.v164Action;
 if(action==='comment'){showComments(card);return;}
 if(action!=='like')return;
 const key=engagementKey(card);if(pendingLikes.has(key))return;pendingLikes.add(key);likeRevisions.set(key,(likeRevisions.get(key)||0)+1);actionButton.disabled=true;const status=statusNode(card);status.textContent='Yenilənir…';try{const {data,error}=await rpc('like',args(card));if(error)throw error;likeRevisions.set(key,(likeRevisions.get(key)||0)+1);if(typeof data!=='boolean')throw new Error('Bəyənmə təsdiqlənmədi.');actionButton.setAttribute('aria-pressed',String(data));actionButton.classList.toggle('is-active',data);await refresh(card,data);void Promise.all(cards().filter(other=>other!==card&&other.dataset.listingId===card.dataset.listingId&&(other.dataset.v48Source||'vehicle')===(card.dataset.v48Source||'vehicle')).map(other=>refresh(other).catch(()=>{})));}catch(failure){status.textContent=failure?.message||'Bəyənmə qeydə alınmadı.';}finally{pendingLikes.delete(key);actionButton.disabled=false;}
}
window.addEventListener('click',async event=>{
 const card=event.target.closest(cardSelector);if(!card||card.inert||card.closest('#austaV22VideoGrid'))return;
 const openButton=event.target.closest('[data-v48-open-listing]');
 if(!card.classList.contains('v48-dealer-video')||!openButton)return;
 event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();
 try{const url=new URL(window.AUSTA_LISTING_DETAIL.url(card.dataset.listingId,'auto_dealer'));url.searchParams.set('austa_detail','1');window.open(url.href,'_blank','noopener');}catch(error){statusNode(card).textContent='Elan detalını açmaq mümkün olmadı.';}
},true);
function refreshVisible(){if(document.hidden)return;cards().filter(card=>{const r=card.getBoundingClientRect();return !card.inert&&r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth;}).filter(card=>!pendingLikes.has(engagementKey(card))&&!card.querySelector('[data-v164-action="like"]:disabled')).forEach(scheduleRefresh);}
function mount(){cards().forEach(bindCard);const root=document.getElementById('austaV22VideoGrid');if(root){const fit=()=>fitHomePreviews(root);new MutationObserver(()=>{cards().forEach(bindCard);const missing=dealerCards.filter(card=>!card.isConnected);if(missing.length)root.append(...missing);sortHomeCards();fit();}).observe(root,{childList:true,subtree:true});new MutationObserver(records=>{if(records.some(record=>record.target===root||record.target.matches?.('.austa-v159-real-video-card')))fit();}).observe(root,{attributes:true,attributeFilter:['style'],subtree:true});new ResizeObserver(fit).observe(root);window.addEventListener('resize',fit,{passive:true});
 if(typeof IntersectionObserver==='function')new IntersectionObserver(fit,{rootMargin:'200px 0px'}).observe(root);
 else{let frame=0;window.addEventListener('scroll',()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=0;fit();});},{passive:true});}
 document.addEventListener('visibilitychange',fit);fit();}const title=document.querySelector('#austaSectorShowcases .austa-v22-video-head h3');if(title)title.textContent='Sizin üçün videolar';void loadDealerVideos();new MutationObserver(records=>{if(records.some(r=>[...r.addedNodes].some(n=>n.nodeType===1&&(n.id==='austaV159RealViewer'||n.querySelector?.('#austaV159RealViewer'))))){cards().forEach(bindCard);}}).observe(document.body,{childList:true,subtree:true});document.addEventListener('visibilitychange',refreshVisible);window.addEventListener('focus',refreshVisible);window.setInterval(refreshVisible,8000);}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
window.AUSTA_V48_VIDEO={refresh,recordView,handleAction};
})();
