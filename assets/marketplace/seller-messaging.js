/* V3.8 listing conversations use participant-checked Supabase RPCs only. */
(function(){
'use strict';
const db=()=>window.AUSTA_SUPABASE;
if(!document.querySelector('link[data-austa-v38-css]')&&document.currentScript?.src){const link=document.createElement('link');link.rel='stylesheet';link.href=new URL('listing-detail-v38.css',document.currentScript.src).href;link.dataset.austaV38Css='';document.head.append(link);}
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function asText(value){if(value===null||value===undefined||value==='')return '';if(Array.isArray(value))return value.map(asText).filter(Boolean).join(', ');if(typeof value==='boolean')return value?'Bəli':'Xeyr';if(typeof value==='object')return '';return String(value).trim();}
function formatTitleEngine(value){
 const engine=asText(value);
 const match=engine.match(/^(\d+(?:[.,]\d+)?)\s*L?$/i);
 if(match){
  const volume=Number(match[1].replace(',','.'));
  if(Number.isFinite(volume)&&volume>0)return (Number.isInteger(volume)?volume.toFixed(1):String(volume))+' L';
 }
 return engine?(/\bL\b/i.test(engine)?engine:`${engine} L`):'';
}
function installFacts(page,item){
 const category=item?.category||(item?.listing_type==='rent'?'rent':item?.listing_type==='sale'?'cars':item?.details?.service_category||item?.provider_type)||'',d=item?.details&&typeof item.details==='object'&&!Array.isArray(item.details)?item.details:{};let values=[];
 if(['cars','rent'].includes(category)){const engine=asText(item.engine_volume||item.engine),year=asText(item.year),raw=asText(item.mileage),mileage=/^\d+$/.test(raw)?Number(raw).toLocaleString('en-US').replace(/,/g,' '):raw;values=[formatTitleEngine(engine),year,mileage?(/km\b/i.test(mileage)?mileage:`${mileage} km`):''].filter(Boolean);}
 else{const fields={parts:[['condition','Vəziyyət'],['brand','Marka'],['part_category','Ehtiyat hissəsi']],accessories:[['condition','Vəziyyət'],['brand','Marka'],['accessory_type','Aksesuar']],moto:[['brand','Marka'],['model','Model'],['year','İl']],special:[['brand','Marka'],['model','Model'],['year','İl']],bus:[['brand','Marka'],['model','Model'],['year','İl']],water:[['vessel_type','Növ'],['year','İl'],['length','Uzunluq']],caravan:[['caravan_type','Növ'],['year','İl'],['beds','Yataq sayı']],trailer:[['trailer_type','Növ'],['load_capacity','Yük tutumu'],['year','İl']],plate:[['plate_number','Nişan'],['plate_series','Seriya']],service:[['specialty','İxtisas'],['services','Xidmətlər'],['working_hours','İş saatları']],usta:[['specialty','İxtisas'],['experience','Təcrübə'],['working_hours','İş saatları']],dealer:[['brands','Markalar'],['vehicle_condition','Avtomobillərin vəziyyəti'],['working_hours','İş saatları']],leasing:[['vehicle_categories','Avtomobil növləri'],['customer_types','Müştəri növü'],['minimum_term','Minimum müddət']],insurance:[['insurance_types','Sığorta növü'],['coverage','Təminat'],['contract_months','Müddət']],sober_driver:[['service_24_7','24/7 xidmət'],['service_area','Xidmət ərazisi'],['rate_per_km','Km tarifi']]};
 values=(fields[category]||[]).map(([key,label])=>[label,asText(Object.hasOwn(d,key)?d[key]:item?.[key])]).filter(([,v])=>v).slice(0,3).map(([label,value])=>`${label}: ${value}`);}
 let host=page.querySelector('[data-v38-title-facts]');if(!host){const title=page.querySelector('.austa-final-title');if(!title)return;host=document.createElement('div');host.className='austa-v38-title-facts';host.dataset.v38TitleFacts='';host.setAttribute('aria-label','Əsas göstəricilər');(page.querySelector('.austa-v36-heading-row')||title).insertAdjacentElement('afterend',host);}
 host.replaceChildren();if(!values.length){host.hidden=true;return;}values.forEach(value=>{const span=document.createElement('span');span.textContent=value;host.append(span);});host.hidden=false;
}
async function enhanceDetailPage(page){
 if(!page||page.dataset.v38Enhanced)return;page.dataset.v38Enhanced='pending';const url=new URL(location.href),hash=new URLSearchParams(url.hash.replace(/^#/,'')),id=url.searchParams.get('listing')||hash.get('listing'),source=url.searchParams.get('source')||hash.get('source')||'vehicle';if(!id){delete page.dataset.v38Enhanced;return;}
 try{const found=await window.AUSTA_LISTING_DETAIL?.lookup?.(id,source);if(!page.isConnected||document.getElementById('austaFinalListingPage')!==page)return;const item=found?.listing;if(!item){delete page.dataset.v38Enhanced;return;}page.dataset.v38Enhanced='1';installFacts(page,item);page.querySelectorAll('.austa-final-info-section').forEach(section=>{if(section.querySelector('.austa-final-section-title')?.textContent.trim().toLocaleUpperCase('az')==='ELAN MƏLUMATI')section.remove();});
  const side=page.querySelector('.austa-final-side-card'),share=side?.querySelector('[data-austa-detail-share]');if(share){share.removeAttribute('data-austa-detail-share');share.dataset.austaDetailMessage='';share.textContent='Mesaj yaz';}else if(side&&!side.querySelector('.austa-final-message')){const button=document.createElement('button');button.type='button';button.className='austa-final-message';button.dataset.austaDetailMessage='';button.textContent='Mesaj yaz';side.append(button);}
  const identity=side?.querySelector('.austa-p16-business,.austa-final-seller'),place=side?.querySelector('.austa-v36-seller-place');if(place&&identity)identity.insertAdjacentElement('afterend',place);else if(side){const values=[item.city||item.region].filter(Boolean);if(values.length){const p=document.createElement('div');p.className='austa-v36-seller-place';p.textContent=values.join(' / ');(identity||side.querySelector('[data-professional-seller]'))?.insertAdjacentElement('afterend',p);}}
  void installRegistrationDate(page,source,id,item.seller_profile_id);
 }catch{delete page.dataset.v38Enhanced;}
}
async function installRegistrationDate(page,source,id,sellerProfileId){
 const side=page.querySelector('.austa-final-side-card');if(!side||side.querySelector('[data-v38-seller-joined]'))return;
 let registeredAt=null;try{const result=await db()?.rpc?.('austa_get_listing_seller_registered_at',{p_source:source,p_listing_id:id});if(!page.isConnected)return;if(!result?.error){const row=Array.isArray(result.data)?result.data[0]:result.data;registeredAt=row?.registered_at||null;}}catch{}
 if(!page.isConnected)return;const container=document.createElement('div');container.className='austa-v38-seller-joined';container.dataset.v38SellerJoined='';
 if(registeredAt){const date=new Date(registeredAt);if(!Number.isNaN(date.getTime()))container.append(document.createTextNode(`Satıcı ${String(date.getUTCMonth()+1).padStart(2,'0')}.${date.getUTCFullYear()} tarixindən A-Usta.az-da`));}
 const avatar=document.createElement('span');avatar.className='austa-v425-avatar';avatar.setAttribute('aria-hidden','true');avatar.textContent='';container.prepend(avatar);
 const after=side.querySelector('.austa-v36-seller-place')||side.querySelector('.austa-final-seller,.austa-p16-business')||side.querySelector('[data-professional-seller]');if(after)after.insertAdjacentElement('afterend',container);else side.prepend(container);
 void loadConsentedSellerAvatar(container,avatar,sellerProfileId);
}
async function loadConsentedSellerAvatar(host,avatar,sellerProfileId){if(typeof sellerProfileId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sellerProfileId))return;let objectUrl;try{const client=db();if(!client?.rpc||!client?.storage)return;const result=await client.rpc('austa_get_public_seller_avatar',{p_seller_profile_id:sellerProfileId});if(result.error)return;const row=Array.isArray(result.data)?result.data[0]:result.data,path=row?.avatar_path;if(typeof path!=='string'||!new RegExp(`^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/${sellerProfileId}/avatar\\.jpg$`,'i').test(path))return;const download=await client.storage.from('seller-profile-avatars').download(path);if(download.error||!(download.data instanceof Blob)||!download.data.type.startsWith('image/'))return;objectUrl=URL.createObjectURL(download.data);const image=new Image();image.alt='';image.setAttribute('aria-hidden','true');image.onload=()=>{if(!host.isConnected){URL.revokeObjectURL(objectUrl);return;}avatar.replaceChildren(image);};image.onerror=()=>URL.revokeObjectURL(objectUrl);image.src=objectUrl;}catch{if(objectUrl)URL.revokeObjectURL(objectUrl);}}
function bindDetails(){document.querySelectorAll('#austaFinalListingPage').forEach(page=>void enhanceDetailPage(page));}
const detailObserver=new MutationObserver(bindDetails);if(document.body)detailObserver.observe(document.body,{childList:true,subtree:true});bindDetails();
const label=source=>({vehicle:'Avtomobil',marketplace:'Elan',service_provider:'Xidmət elanı',auto_dealer:'Avtosalon'})[source]||'Elan';
let badgeTimer=null,authSubscription=null,threadTimer=null,threadChannel=null,userChannel=null,userChannelId=null,activeDialog=null;
function login(){document.getElementById('headerAccountLink')?.click();}
function status(box,text,error=false){if(box){box.textContent=text;box.dataset.kind=error?'error':'info';}}
function routeNotice(text){
 const d=openInboxDialog(true);
 const target=d.querySelector('.austa-v4263-chat-center');
 if(target){target.setAttribute('role','alert');target.textContent=text;}
}
function messageNotice(text,error=true){if(activeDialog?.isConnected){status(activeDialog.querySelector('[data-chat-status]'),text,error);return;}const d=installDialog();activeDialog=d;d.querySelector('[data-chat-title]').textContent='Mesajlaşma';status(d.querySelector('[data-chat-status]'),text,error);d.showModal();}
function installDialog(pageMode=false){
 const d=document.createElement(pageMode?'section':'dialog');d.className='austa-v38-chat'+(pageMode?' austa-v426-messages-page austa-v4263-messages-route':'');d.setAttribute('aria-label','Elan üzrə mesajlaşma');
 if(pageMode){d.setAttribute('role','main');d.setAttribute('aria-label','Mesajlar səhifəsi');}
 d.innerHTML='<header><div><h2 data-chat-title>Elan üzrə söhbət</h2><p data-chat-subtitle></p></div><button type="button" data-chat-close aria-label="Bağla">×</button></header><div class="austa-v38-chat-messages" data-chat-messages aria-live="polite"></div><p data-chat-status role="status"></p><form data-chat-form><label class="austa-v38-chat-compose"><span class="austa-v38-sr">Mesajınız</span><textarea name="body" maxlength="4000" required placeholder="Mesajınızı yazın"></textarea><button type="submit">Göndər</button></label></form>';
 if(pageMode){
  const layout=document.createElement('div');layout.className='austa-v4263-chat-layout';
  const list=document.createElement('aside');list.className='austa-v4263-chat-sidebar';list.innerHTML='<h3>Mesajlar</h3><div data-austa-message-inbox></div>';
  const center=document.createElement('div');center.className='austa-v4263-chat-center';
  const listing=document.createElement('aside');listing.className='austa-v4263-chat-listing';listing.setAttribute('aria-label','Elan haqqında');
  for(const selector of ['[data-chat-messages]','[data-chat-status]','[data-chat-form]']){const node=d.querySelector(selector);if(node)center.append(node);}
  layout.append(list,center,listing);d.append(layout);
  d.show=()=>{
   d.open=true;d.hidden=false;const url=new URL(location.href);url.searchParams.set('austa_messages','1');
   history.pushState({austaMessages:true},'',url);document.body.classList.add('austa-v4263-messages-visible');
  };
  d.close=()=>{
   if(!d.isConnected)return;d.open=false;d.dispatchEvent(new Event('close'));document.body.classList.remove('austa-v4263-messages-visible');
  };
  const onBack=()=>{if(d.isConnected)d.close();};
  window.addEventListener('popstate',onBack);
  d.addEventListener('close',()=>window.removeEventListener('popstate',onBack),{once:true});
  mountInbox(list.querySelector('[data-austa-message-inbox]'));
 }
 document.body.append(d);
 d.querySelector('[data-chat-close]').onclick=()=>{
  if(pageMode&&history.state?.austaMessages)history.back();else d.close();
 };
 d.addEventListener('close',()=>{clearInterval(threadTimer);threadTimer=null;if(threadChannel){void db()?.removeChannel?.(threadChannel);threadChannel=null;}if(activeDialog===d)activeDialog=null;clearInterval(d.querySelector('[data-austa-message-inbox]')?.__austaRefresh);d.remove();},{once:true});return d;
}
function paintMessages(d,rows,userId){
 const host=d.querySelector('[data-chat-messages]'),wasBottom=host.scrollHeight-host.scrollTop-host.clientHeight<80;
 host.replaceChildren();if(!rows.length){const p=document.createElement('p');p.className='austa-v38-chat-empty';p.textContent='Söhbətə başlamaq üçün mesaj yazın.';host.append(p);return;}
 rows.forEach(row=>{const article=document.createElement('article');article.className='austa-v38-chat-bubble'+(row.sender_id===userId?' mine':'');const body=document.createElement('p'),time=document.createElement('time');body.textContent=row.body;time.textContent=new Date(row.created_at).toLocaleString('az-AZ',{dateStyle:'short',timeStyle:'short'});article.append(body,time);host.append(article);});if(wasBottom)host.scrollTop=host.scrollHeight;
}
async function loadThread(d,conversationId,client){
 const user=await client.auth.getUser();if(user.error||!user.data?.user?.id)throw new Error('Sessiya təsdiqlənmədi. Yenidən daxil olun.');
 const result=await client.rpc('austa_get_listing_messages',{p_conversation_id:conversationId});if(result.error)throw new Error('Mesajları yükləmək mümkün olmadı.');
 paintMessages(d,Array.isArray(result.data)?result.data:[],user.data.user.id);
 await client.rpc('austa_mark_listing_messages_read',{p_conversation_id:conversationId});void refreshBadge();
}
async function openThread({conversationId,source,listingId,title,begin=false,preview=null,pageMode=false}){
 const client=db();if(!client?.auth||!client?.rpc){(pageMode?routeNotice:messageNotice)('Mesaj xidməti hazırda əlçatan deyil. TEST bağlantısını yoxlayıb yenidən cəhd edin.');return;}
 const session=await client.auth.getSession();if(session.error)throw new Error('Sessiyanı yoxlamaq mümkün olmadı.');
 if(!session.data?.session?.user?.id){if(pageMode){login();return;}const d=installDialog();d.querySelector('[data-chat-title]').textContent='Mesaj yazmaq üçün giriş';d.querySelector('[data-chat-subtitle]').textContent='Elan sahibinə mesaj göndərmək üçün A-USTA hesabınıza daxil olun.';d.querySelector('[data-chat-messages]').innerHTML='<button type="button" class="austa-v38-login" data-chat-login>Giriş / qeydiyyat</button>';d.querySelector('[data-chat-form]').remove();d.querySelector('[data-chat-login]').onclick=()=>{d.close();login();};d.showModal();activeDialog=d;return;}
 let id=conversationId;
 if(begin){const opened=await client.rpc('austa_open_listing_conversation',{p_source:source,p_listing_id:listingId});if(opened.error){(pageMode?routeNotice:messageNotice)(opened.error.code==='42501'?'Öz elanınıza mesaj göndərə bilməzsiniz.':'Söhbəti açmaq mümkün olmadı. Yenidən cəhd edin.');return;}id=opened.data;}
 if(!id)throw new Error('Söhbət identifikatoru yoxdur.');
 if(activeDialog?.isConnected)activeDialog.close();
 const d=installDialog(pageMode);activeDialog=d;d.dataset.conversationId=id;d.querySelector('[data-chat-title]').textContent=pageMode&&preview?.seller?preview.seller:(title||'Elan üzrə söhbət');d.querySelector('[data-chat-subtitle]').textContent=`${label(source)}${listingId?' · Elan '+listingId.slice(0,8):''}`;status(d.querySelector('[data-chat-status]'),'Yüklənir…');
 if(preview){const panel=document.createElement('aside');panel.className='austa-v425-chat-listing';if(preview.photo){const img=document.createElement('img');img.src=preview.photo;img.alt='Elanın şəkli';panel.append(img);}const info=document.createElement('div');const name=document.createElement('strong');name.textContent=title||'Elan';const price=document.createElement('p');price.textContent=preview.price||'';info.append(name,price);
  if(preview.barter===true||preview.credit===true){
   const badges=document.createElement('div');badges.className='austa-v4263-chat-statuses';
   if(preview.barter===true){const tag=document.createElement('span');tag.textContent='Barter';badges.append(tag);}
   if(preview.credit===true){const tag=document.createElement('span');tag.textContent='Kredit';badges.append(tag);}
   info.append(badges);
  }
  panel.append(info);const messages=d.querySelector('[data-chat-messages]');if(pageMode){
   const aside=d.querySelector('.austa-v4263-chat-listing');
   if(aside){
    aside.append(panel);
    if(listingId&&['vehicle','marketplace','service_provider','auto_dealer'].includes(source)){
     const go=document.createElement('a');go.className='austa-v4263-listing-link';go.textContent='Elana keç';
     const url=new URL(location.href);url.searchParams.set('listing',listingId);
     url.searchParams.set('source',source);url.searchParams.set('austa_detail','1');
     url.searchParams.delete('austa_messages');url.hash='';
     go.href=url.toString();aside.append(go);
    }
   }
  }else messages.before(panel);
  d.classList.add('austa-v425-chat-with-listing');}
 d.querySelector('[data-chat-form]').onsubmit=async event=>{event.preventDefault();const form=event.currentTarget,button=form.querySelector('button'),body=form.elements.body.value.trim();if(!body)return;button.disabled=true;status(d.querySelector('[data-chat-status]'),'Mesaj göndərilir…');if(!form.dataset.requestId)form.dataset.requestId=crypto.randomUUID();try{const sent=await client.rpc('austa_send_listing_message',{p_conversation_id:id,p_client_message_id:form.dataset.requestId,p_body:body});if(sent.error)throw new Error('Mesaj saxlanmadı. Yenidən cəhd edin.');form.reset();delete form.dataset.requestId;status(d.querySelector('[data-chat-status]'),'Mesaj göndərildi.');await loadThread(d,id,client);}catch(error){status(d.querySelector('[data-chat-status]'),error.message||'Mesaj göndərilmədi.',true);}finally{button.disabled=false;}};
 if(pageMode){
  d.querySelector('[data-chat-title]').textContent=preview?.seller||title||'Elan üzrə söhbət';
  d.show();
 }else d.showModal();
 try{await loadThread(d,id,client);status(d.querySelector('[data-chat-status]'),'');}catch(error){status(d.querySelector('[data-chat-status]'),error.message,true);}
 if(threadChannel&&typeof client.removeChannel==='function')void client.removeChannel(threadChannel);threadChannel=null;
 if(typeof client.channel==='function')threadChannel=client.channel(`conversation-${id}`,{config:{private:true}}).on('broadcast',{event:'messages'},()=>{if(d.open)void loadThread(d,id,client).catch(()=>{});}).subscribe();
 clearInterval(threadTimer);threadTimer=setInterval(()=>{if(d.open&&document.visibilityState!=='hidden')void loadThread(d,id,client).catch(()=>{});},8000);
}
async function refreshInbox(host){
 const client=db();if(!client?.auth||!client?.rpc)return;
 const session=await client.auth.getSession();if(session.error)return;
 if(!session.data?.session?.user?.id){host.innerHTML='<p class="austa-v38-inbox-note">Mesajlarınıza baxmaq üçün hesabınıza daxil olun.</p><button type="button" class="austa-v39-btn primary" data-message-login>Daxil ol</button>';host.querySelector('[data-message-login]').onclick=login;return;}
 const result=await client.rpc('austa_list_listing_conversations');if(result.error){host.innerHTML='<p class="austa-v38-inbox-note" role="alert">Söhbətləri yükləmək mümkün olmadı.</p><button type="button" class="austa-v39-btn" data-message-refresh>Yenilə</button>';host.querySelector('[data-message-refresh]').onclick=()=>void refreshInbox(host);return;}
 const rows=Array.isArray(result.data)?result.data:[];if(!rows.length){host.innerHTML='<p class="austa-v38-inbox-note">Hələ mesajlaşmanız yoxdur. Elan səhifəsində “Mesaj yaz” düyməsi ilə söhbət başlada bilərsiniz.</p>';return;}
 const section=document.createElement('div');section.className='austa-v38-inbox-list';rows.forEach(row=>{const button=document.createElement('button');button.type='button';button.className='austa-v38-inbox-row';const title=document.createElement('strong'),preview=document.createElement('span'),meta=document.createElement('small');title.textContent=`${label(row.listing_source)}${row.public_number?` · Elan № ${row.public_number}`:''}`;preview.textContent=row.last_message||'Söhbət açılıb';meta.textContent=`${new Date(row.last_message_at).toLocaleString('az-AZ',{dateStyle:'short',timeStyle:'short'})}${Number(row.unread_count)>0?` · ${row.unread_count} oxunmamış`:''}`;button.append(title,preview,meta);button.onclick=async()=>{
   let context=null;
   if(host.closest('.austa-v4263-chat-layout')&&window.AUSTA_LISTING_DETAIL?.lookup){
    try{
     const details=await window.AUSTA_LISTING_DETAIL.lookup(row.listing_id,row.listing_source);
     const item=details?.listing;
     if(item){
      const rawPrice=Number(item.price);
      context={seller:item.seller_name||item.contact_name||'',barter:item.barter_available===true,credit:item.credit_available===true,
       price:item.price!==null&&item.price!==undefined&&item.price!==''&&Number.isFinite(rawPrice)&&rawPrice>=0?rawPrice.toLocaleString('az-AZ')+' ₼':'',
       photo:item.image_url||item.cover_url||''};
     }
    }catch{} // Non-public or unavailable listing metadata is not fabricated.
   }
   void openThread({conversationId:row.conversation_id,source:row.listing_source,listingId:row.listing_id,title:title.textContent,preview:context||{},pageMode:Boolean(host.closest('.austa-v4263-chat-layout'))}).catch(error=>messageNotice(error?.message||'Söhbəti açmaq mümkün olmadı.'));
  };section.append(button);});host.replaceChildren(section);
}
async function refreshBadge(){
 const client=db();const host=document.querySelector('[data-austa-unread-badge]');if(!client?.auth||!client?.rpc||!host)return;
 try{const session=await client.auth.getSession();if(!session.data?.session?.user?.id){host.hidden=true;return;}const result=await client.rpc('austa_unread_listing_message_count');if(result.error)return;const n=Number(result.data)||0;host.textContent=n>99?'99+':String(n);host.hidden=n<1;}catch{}
}
async function subscribeUserChannel(){const client=db();if(!client?.auth||!client?.channel)return;try{const result=await client.auth.getUser(),uid=result.data?.user?.id;if(!uid){if(userChannel)void client.removeChannel(userChannel);userChannel=null;userChannelId=null;return;}if(userChannelId===uid)return;if(userChannel)void client.removeChannel(userChannel);userChannelId=uid;userChannel=client.channel(`user-${uid}`,{config:{private:true}}).on('broadcast',{event:'notifications'},()=>{void refreshBadge();void window.AUSTA_PERSONAL_ACCOUNT?.refreshNotificationCount?.();document.querySelectorAll('[data-austa-message-inbox]').forEach(host=>void refreshInbox(host));if(activeDialog?.open&&activeDialog.dataset.conversationId)void loadThread(activeDialog,activeDialog.dataset.conversationId,client).catch(()=>{});}).subscribe();}catch{}}
function startBadge(){if(badgeTimer)return;const client=db();authSubscription=client?.auth?.onAuthStateChange?.(()=>{void refreshBadge();void subscribeUserChannel();})?.data?.subscription;badgeTimer=setInterval(()=>{if(document.visibilityState!=='hidden')void refreshBadge();},20000);setTimeout(()=>{void refreshBadge();void window.AUSTA_PERSONAL_ACCOUNT?.refreshNotificationCount?.();void subscribeUserChannel();},0);}
function mountInbox(host){if(!host)return;startBadge();void refreshInbox(host);clearInterval(host.__austaRefresh);host.__austaRefresh=setInterval(()=>{if(host.isConnected&&document.visibilityState!=='hidden')void refreshInbox(host);},30000);}
function openInboxDialog(pageMode=false){
 startBadge();const d=document.createElement(pageMode?'section':'dialog');
 d.className='austa-v38-chat austa-v38-inbox-dialog'+(pageMode?' austa-v426-messages-page austa-v4263-messages-route':'');
 d.dataset.austaInboxDialog='';
 d.innerHTML='<header><div><h2>Mesajlar</h2><p>Elanlarla bağlı söhbətləriniz və cavablarınız.</p></div><button type="button" data-inbox-close aria-label="Bağla">×</button></header><div class="austa-v38-inbox-host" data-austa-message-inbox></div>';
 if(pageMode){
  d.setAttribute('role','main');
  const host=d.querySelector('[data-austa-message-inbox]'),layout=document.createElement('div');
  layout.className='austa-v4263-chat-layout';
  const sidebar=document.createElement('aside');sidebar.className='austa-v4263-chat-sidebar';
  sidebar.append(host);
  const middle=document.createElement('div');middle.className='austa-v4263-chat-center austa-v4263-empty-conversation';
  middle.textContent='Söhbəti seçin və ya elandan yeni mesaj göndərin.';
  const preview=document.createElement('aside');preview.className='austa-v4263-chat-listing';
  preview.textContent='Elan məlumatları söhbət seçildikdə göstəriləcək.';
  layout.append(sidebar,middle,preview);d.append(layout);
  d.show=()=>{d.open=true;document.body.classList.add('austa-v4263-messages-visible');const url=new URL(location.href);url.searchParams.set('austa_messages','1');history.pushState({austaMessages:true},'',url);};
  d.close=()=>{if(!d.isConnected)return;d.open=false;document.body.classList.remove('austa-v4263-messages-visible');d.dispatchEvent(new Event('close'));};
  const onBack=()=>{if(d.isConnected)d.close();};
  window.addEventListener('popstate',onBack);
  d.addEventListener('close',()=>window.removeEventListener('popstate',onBack),{once:true});
 }
 if(activeDialog?.isConnected)activeDialog.close();
 activeDialog=d;
 document.body.append(d);const host=d.querySelector('[data-austa-message-inbox]');
 d.querySelector('[data-inbox-close]').onclick=()=>{if(pageMode&&history.state?.austaMessages)history.back();else d.close();};
 d.addEventListener('close',()=>{clearInterval(host.__austaRefresh);if(activeDialog===d)activeDialog=null;d.remove();},{once:true});
 if(pageMode)d.show();else d.showModal();mountInbox(host);return d;
}
function ensureAccountEntry(){
 const nav=document.querySelector('#austaV39Nav #austaPersonalNavigation');if(!nav||nav.querySelector('[data-austa-messaging-nav]'))return;
 const accountMessages=nav.querySelector('[data-page="messages"]');if(accountMessages){accountMessages.dataset.austaMessagingNav='';if(!accountMessages.querySelector('[data-austa-unread-badge]')){const badge=document.createElement('b');badge.className='austa-v38-unread';badge.dataset.austaUnreadBadge='';badge.hidden=true;badge.setAttribute('aria-label','Oxunmamış mesajlar');accountMessages.append(badge);}return;}
 const button=document.createElement('button');button.type='button';button.dataset.austaMessagingNav='';button.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8A8.5 8.5 0 0 1 8.7 4a8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.4z"/></svg><span>Mesajlar</span><b class="austa-v38-unread" data-austa-unread-badge hidden aria-label="Oxunmamış mesajlar"></b>';nav.append(button);
}
const accountObserver=new MutationObserver(ensureAccountEntry);if(document.body)accountObserver.observe(document.body,{childList:true,subtree:true});ensureAccountEntry();startBadge();
document.addEventListener('click',event=>{const header=event.target.closest?.('#austaHeaderMessages');if(header&&document.body.classList.contains('austa-v426-document')){event.preventDefault();event.stopImmediatePropagation();openInboxDialog(true);return;}const nav=event.target.closest?.('[data-austa-messaging-nav]');if(nav){event.preventDefault();event.stopImmediatePropagation();openInboxDialog();return;}const button=event.target.closest?.('[data-austa-detail-message]');if(!button)return;const page=button.closest('#austaFinalListingPage'),url=new URL(location.href),hash=new URLSearchParams(url.hash.replace(/^#/,''));const listingId=url.searchParams.get('listing')||hash.get('listing'),source=url.searchParams.get('source')||hash.get('source')||'vehicle';if(!listingId)return;event.preventDefault();event.stopImmediatePropagation();void openThread({source,listingId,title:page?.querySelector('.austa-final-title')?.textContent,begin:true,preview:{photo:page?.querySelector('.austa-v147-main-image')?.src,price:page?.querySelector('.austa-final-price')?.textContent}}).catch(error=>messageNotice(error.message||'Söhbəti açmaq mümkün olmadı.'));},true);
window.AUSTA_SELLER_MESSAGING=Object.freeze({mountInbox,refreshBadge,openThread,openThreadPage:args=>openThread({...args,pageMode:true}),openInboxDialog,openInboxPage:()=>openInboxDialog(true),startBadge});
})();
