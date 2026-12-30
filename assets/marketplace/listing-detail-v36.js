/* V3.6 universal detail enhancements. Existing RLS, listing, lifecycle, media,
 * favorites and promotion controllers remain authoritative. */
(function(){
'use strict';
const api=window.AUSTA_LISTING_DETAIL;
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const sourceSet=new Set(['vehicle','marketplace','service_provider','auto_dealer']);
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const activePages=new WeakSet();
function context(page){
 const u=new URL(location.href),h=new URLSearchParams(u.hash.replace(/^#/,''));
 const id=u.searchParams.get('listing')||h.get('listing');
 const source=u.searchParams.get('source')||h.get('source')||'vehicle';
 return id&&sourceSet.has(source)?{id,source,page,valid:()=>{const current=new URL(location.href),hash=new URLSearchParams(current.hash.replace(/^#/,''));return page.isConnected&&document.getElementById('austaFinalListingPage')===page&&(current.searchParams.get('listing')||hash.get('listing'))===id&&(current.searchParams.get('source')||hash.get('source')||'vehicle')===source;}}:null;
}
function date(value){const d=new Date(value);if(Number.isNaN(d.getTime()))return '';try{const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Baku',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(d);const get=type=>parts.find(part=>part.type===type)?.value||'';return get('day')+'.'+get('month')+'.'+get('year')+' '+get('hour')+':'+get('minute');}catch{return '';}}
function count(value){if(value===null||value===undefined||value==='')return '';const n=Number(value);return Number.isFinite(n)&&n>=0?Math.trunc(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g,' '):'';}
function visitorId(){
 const key='austa-listing-viewer-v1';
 try{let id=localStorage.getItem(key);if(!id){id=crypto.randomUUID();localStorage.setItem(key,id);}return id;}catch{return crypto.randomUUID();}
}
function actionButton(text,attrs){const b=document.createElement('button');b.type='button';b.textContent=text;Object.entries(attrs).forEach(([k,v])=>b.setAttribute(k,v));return b;}
function installTitleActions(page,c,item){
 const title=page.querySelector('.austa-final-title');if(!title||page.querySelector('.austa-v36-title-actions'))return;
 const group=document.createElement('div');group.className='austa-v36-title-actions';group.setAttribute('role','group');group.setAttribute('aria-label','Elan əməliyyatları');
 // Use the platform's existing authenticated listing_favorites controller.
 // Its delegated listener hydrates aria-pressed and applies per-item locking.
 const favorite=actionButton('♡',{'class':'austa-v36-favorite','data-favorite-source':c.source,'data-favorite-id':c.id,'aria-label':'Seçilmişlərdə saxla','aria-pressed':'false','aria-busy':'true'});
 group.append(favorite,actionButton('⚑ Şikayət et',{'data-v36-report':''}));
 const row=document.createElement('div');row.className='austa-v36-heading-row';title.parentNode.insertBefore(row,title);row.append(title,group);
 page.querySelector('.austa-final-id')?.remove();
}
function installMetadata(page,c){
 const gallery=page.querySelector('.austa-final-gallery');if(!gallery||page.querySelector('[data-v36-listing-metadata]'))return null;
 const box=document.createElement('div');box.className='austa-v36-metadata';box.dataset.v36ListingMetadata='';box.setAttribute('aria-live','polite');box.textContent='Elan statistikası yüklənir';gallery.insertAdjacentElement('afterend',box);return box;
}
function removeLegacyMetadata(page){
 for(const section of page.querySelectorAll('.austa-final-info-section')){
  if(!/elan məlumatı/i.test(section.querySelector('.austa-final-section-title')?.textContent||''))continue;
  for(const row of section.querySelectorAll('dl > div')){
   const label=row.querySelector('dt')?.textContent?.trim()||'';
   if(/^(elan №|yerləşdirildi)$/i.test(label))row.remove();
  }
  if(!section.querySelector('dl > div'))section.remove();
 }
}
function compactSpecs(page,item){
 const grids=[...page.querySelectorAll('.austa-compact-spec-columns,.austa-final-spec-grid')];
 for(const old of grids){
  const section=old.closest('.austa-final-info-section');if(!section)continue;
  const readColumn=column=>[...column.querySelectorAll('.austa-final-spec')].map(cell=>[cell.querySelector('dt,small')?.textContent?.trim(),cell.querySelector('dd,strong')?.textContent?.trim()]).filter(pair=>pair[0]&&pair[1]);
  const columns=old.classList.contains('austa-compact-spec-columns')?[...old.querySelectorAll('.austa-compact-spec-column')].map(readColumn):[readColumn(old)];
  if(!columns.some(column=>column.length))continue;
  // Credit and Barter are displayed only as verified badges in the side panel.
  for(const column of columns){
   for(let i=column.length-1;i>=0;i--)if(/^(Kredit|Barter)$/i.test(column[i][0]))column.splice(i,1);
  }
  const rows=[];
  if(columns.length===2){for(let i=0;i<Math.max(columns[0].length,columns[1].length);i++)rows.push([columns[0][i],columns[1][i]].filter(Boolean));}
  else for(let i=0;i<columns[0].length;i+=2)rows.push(columns[0].slice(i,i+2));
  const grid=document.createElement('div');grid.className='austa-v36-spec-table';grid.setAttribute('role','table');
  for(const values of rows){const row=document.createElement('div');row.className='austa-v36-spec-row';row.setAttribute('role','row');for(const [label,value] of values){const dl=document.createElement('dl');dl.className='austa-v36-spec';dl.setAttribute('role','cell');const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=value;if(/^VIN(?:[ -]?kod)?$/i.test(label)){dl.classList.add('austa-v4265-vin');}dl.append(dt,dd);row.append(dl);}grid.append(row);}
  old.replaceWith(grid);
  const vin=grid.querySelector('.austa-v4265-vin');
  if(vin&&page.classList.contains('austa-v426-fullpage')&&!page.querySelector('.austa-vin-detail')){
   const value=vin.querySelector('dd')?.textContent?.trim()||'';
   if(/^[A-HJ-NPR-Z0-9]{17}$/i.test(value)){
    const block=document.createElement('div');block.className='austa-v4267-vin';
    const link=document.createElement('a');link.href='https://www.google.com/search?q='+encodeURIComponent(value);link.target='_blank';link.rel='noopener noreferrer';link.textContent=value;
    vin.querySelector('dd').replaceChildren(link);
    const hint=document.createElement('p');hint.textContent='Avtomobili almadan öncə VIN-kodu yoxlayın';
    const search=link.cloneNode();search.textContent='İnternetdə axtar';search.className='austa-v4267-vin-search';
    block.append(vin,hint,search);grid.after(block);
    for(const row of grid.querySelectorAll('.austa-v36-spec-row'))if(!row.childElementCount)row.remove();
   }
  }
  const heading=section.querySelector('.austa-final-section-title');if(heading&&/elan haqqında məlumat/i.test(heading.textContent))heading.textContent='ELAN XÜSUSİYYƏTLƏRİ';
 }
}
// Reuse the visibility-checked VIN component from the listing renderer.
function polishExistingVin(page){
 if(!page.classList.contains('austa-v426-fullpage'))return;
 const block=page.querySelector('.austa-vin-detail');
 const code=block?.querySelector('a[aria-label="VIN üzrə Google-da axtar"]');
 if(!code||!(/^[A-HJ-NPR-Z0-9]{17}$/i.test(code.textContent.trim()))||block.dataset.v4267Vin)return;
 const spec=page.querySelector('.austa-v36-spec-table');
 const section=spec?.closest('.austa-final-info-section');
 if(!section)return;
 const search=[...block.querySelectorAll('a')].find(a=>a!==code&&a.href===code.href);
 if(!search)return;
 const label=block.querySelector('span');
 if(!label)return;
 const line=document.createElement('dl'),dt=document.createElement('dt'),dd=document.createElement('dd');
 dt.textContent=label.textContent.trim().replace(/:$/,'')+':';dd.append(code);line.append(dt,dd);
 const hint=document.createElement('p');hint.textContent='Avtomobili almadan öncə VIN-kodu yoxlayın.';
 const status=block.querySelector('[role="status"]');
 const extras=[...block.querySelectorAll('a,button')].filter(node=>node!==search&&node!==code&&!line.contains(node));
 search.textContent='İnternetdə axtar';search.classList.add('austa-v4267-vin-search');
 block.classList.add('austa-v4267-vin');block.dataset.v4267Vin='1';
 block.replaceChildren(line,hint,search);
 // Keep the existing copy handler and secondary lookup available without clutter.
 if(extras.length){const more=document.createElement('details'),summary=document.createElement('summary');summary.textContent='Digər VIN əməliyyatları';more.append(summary,...extras);if(status)more.append(status);block.append(more);}
 for(const redundant of section.querySelectorAll('.austa-v4265-vin')){
  if(redundant.querySelector('dd')?.textContent.trim()===code.textContent.trim()){const row=redundant.parentElement;redundant.remove();if(!row.childElementCount)row.remove();}
 }
 section.after(block);
}
async function installContactAndPromotions(page,item,c){
 const side=page.querySelector('.austa-final-side-card');if(!side)return;
 if(page.classList.contains('austa-v426-fullpage')){
  const actions=page.querySelector('.austa-v36-title-actions');
  if(actions&&actions.nextElementSibling!==side)side.before(actions);
 }
 const phone=side.querySelector('[data-austa-phone]');
 if(phone&&!phone.dataset.v426PhoneLayout){
  const number=String(phone.dataset.phone||'').trim();
  const hint=document.createElement('small');hint.dataset.v426PhoneHint='';
  hint.textContent='☎ '+(number.startsWith('+994')?'+994':'•••')+' •••';
  phone.textContent='Nömrəni göstər';phone.append(hint);phone.dataset.v426PhoneLayout='1';
  phone.setAttribute('aria-label','Satıcının telefon nömrəsini təhlükəsiz şəkildə göstər');
 }
 const price=side.querySelector('.austa-final-price');
 if(price){
  const match=price.textContent.trim().match(/^([\d\s\u00a0,.]+)\s*(AZN|₼)$/i);
  if(match){const value=Number(match[1].replace(/[\s\u00a0,]/g,''));
   if(Number.isFinite(value))price.textContent=value.toLocaleString('az-AZ').replace(/\u00a0/g,' ')+' ₼';
  }
 }
 if(price&&['vehicle','marketplace'].includes(c.source)){
  let history=side.querySelector('[data-v36-price-history]');if(!history)history=actionButton('Qiymət tarixçəsi',{'class':'austa-v36-price-history','data-v36-price-history':''});
  let line=side.querySelector('.austa-v36-price-line');if(!line){line=document.createElement('div');line.className='austa-v36-price-line';price.parentNode.insertBefore(line,price);}
  line.append(price,history);
 }
 if(!price&&!side.querySelector('.austa-v36-no-price')){const note=document.createElement('div');note.className='austa-v36-no-price';note.textContent='Qiymət məlumatı əlavə edilməyib';side.prepend(note);}
 const place=item.region||'';if(place&&!side.querySelector('.austa-v36-seller-place')){const p=document.createElement('div');p.className='austa-v36-seller-place';p.textContent=place;side.querySelector('[data-professional-seller]')?.insertAdjacentElement('afterend',p);}
 if(page.classList.contains('austa-v426-fullpage')&&!side.querySelector('.austa-v4264-statuses')){
  const active=[['credit_available','Kredit','credit'],['barter_available','Barter','barter']].filter(([field])=>item[field]===true);
  if(active.length){
   const badges=document.createElement('div');badges.className='austa-v4264-statuses';
   // Icons are reused from the existing homepage card renderer.
   const renderer=window.AUSTA_LISTING_CARDS;
   const rendered=typeof renderer?.attributes==='function'?renderer.attributes('cars',{...item,listing_type:'sale'}):'';
   const template=document.createElement('div');template.innerHTML=rendered;
   for(const [,label,type] of active){
    const original=template.querySelector('.austa-card-attribute.'+type+' svg');
    if(!original)continue;
    const tag=document.createElement('span');tag.className='austa-v4264-status austa-v4264-status-'+type;
    const glyph=document.createElement('span');glyph.className='austa-v4264-status-icon';
    glyph.append(original.cloneNode(true));glyph.setAttribute('aria-hidden','true');
    tag.append(glyph,document.createTextNode(label));badges.append(tag);
   }
   if(badges.childElementCount){
   const line=side.querySelector('.austa-v36-price-line');
   if(line)line.after(badges);else side.prepend(badges);
   }
  }
 }
 if(page.classList.contains('austa-v426-fullpage')){
  // Keep price, actual statuses, seller and functional contact actions grouped.
  const contact=side.querySelector('.austa-v4265-contact-content')||document.createElement('div');
  if(!contact.isConnected){contact.className='austa-v4265-contact-content';side.append(contact);}
  for(const selector of ['.austa-v36-price-line','.austa-v4264-statuses','.austa-v4264-seller','[data-austa-phone]','.austa-final-message']){
   const node=side.querySelector(selector);if(node&&!contact.contains(node))contact.append(node);
  }
  const seller=side.querySelector('.austa-final-seller');
  if(seller&&!seller.closest('.austa-v4264-seller')){
   const panel=document.createElement('div');panel.className='austa-v4264-seller';
   seller.before(panel);panel.append(seller);
   const place=side.querySelector('.austa-v36-seller-place');if(place)panel.append(place);
   const joined=side.querySelector('.austa-v38-seller-joined');if(joined)panel.append(joined);
   contact.insertBefore(panel,contact.querySelector('[data-austa-phone],.austa-final-message')||null);
  }
  for(const heading of side.querySelectorAll('.austa-final-section-title'))if(heading.textContent.trim()==='Satıcı və əlaqə')heading.remove();
  // Management belongs to the authenticated My Listings view, not detail.
  for(const control of side.querySelectorAll('[data-owner-manage],[data-owner-edit],[data-owner-delete],.austa-final-owner-manage')){
   control.remove();
  }
  for(const control of page.querySelectorAll('button,a')){
   if(/^Elanı idarə et$/i.test(control.textContent.trim()))control.remove();
  }
 }
 if(!page.querySelector('.austa-v36-promotion-card')){
  const card=document.createElement('section');
  card.className='austa-final-side-card austa-v36-promotion-card austa-v4265-promotions';
  const contact=side.querySelector('.austa-v4265-contact-content');
  const message=contact?.querySelector('.austa-final-message');
  if(message)message.after(card);else if(contact)contact.append(card);else side.insertAdjacentElement('afterend',card);
  const catalog=window.AUSTA_PROMOTION_V157?.catalog;
  if(!c.valid())return;
  for(const type of ['boost','vip','premium']){
   const pack=catalog?.[type],plans=Array.isArray(pack?.plans)?pack.plans:[];
   const prices=plans.map(p=>p.price).filter(n=>Number.isFinite(n)&&n>=0);
   const button=actionButton('',{'data-v36-promotion':type,'class':'austa-v4265-promotion'});
   button.setAttribute('aria-haspopup','dialog');
   // Refined A-USTA VIP gemstone and Premium crown; keep the green boost arrow.
   const icon=document.createElement('span');icon.className='austa-v4263-icon austa-v4263-'+type;icon.setAttribute('aria-hidden','true');
   if(type==='vip'||type==='premium'){
    icon.classList.add('austa-v4269-graphic');
    icon.innerHTML=type==='vip'?'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path class="austa-promo-face" d="M7 3h10l5 6.5L12 21 2 9.5 7 3Z" fill="currentColor" stroke="#a9192e" stroke-width=".7"/><path class="austa-promo-facet" d="M7 3h10l5 6.5H2Z" fill="#f66b73" stroke="none"/><path d="m7 3 2.5 6.5L12 21l2.5-11.5L17 3" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width=".8"/><path class="austa-vip-letter" d="M7.9 7.5h2.4L12 13.1l1.7-5.6h2.4L13 16.4h-2Z" fill="#fff" stroke="none"/></svg>':'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path class="austa-promo-face" d="M3 7.5 7.7 11 12 3l4.3 8L21 7.5 18.8 18H5.2Z" fill="currentColor" stroke="#ab7018" stroke-width=".7" stroke-linejoin="round"/><path class="austa-promo-facet" d="m3 7.5 4.7 3.5L12 3l4.3 8L21 7.5l-1 4.7H4Z" fill="#ffe08a" stroke="none"/><path class="austa-crown-cutout" d="m12 9 2.3 3.1-2.3 3.1-2.3-3.1Z" fill="#fff" stroke="none"/><path d="M5.5 20h13" fill="none" stroke="#ab7018" stroke-width="1.6" stroke-linecap="round"/></svg>';
   }
   const label=document.createElement('strong');label.textContent=pack?.name||({boost:'İrəli çək',vip:'VIP',premium:'Premium'})[type];
   const price=document.createElement('small');price.textContent=prices.length?Math.min(...prices).toLocaleString('az-AZ',{minimumFractionDigits:2,maximumFractionDigits:2})+' ₼-dan':'Tarif məlumatı yoxdur';
   label.append(icon);button.append(label,price);
   card.append(button);
  }
 }

}
// One delegated promotion handler owns both read-only previews and checkout.
const pendingPromotions=new WeakSet();
function showPromotionTariffs(page,type){
 const pack=window.AUSTA_PROMOTION_V157?.catalog?.[type];
 const plans=Array.isArray(pack?.plans)?pack.plans:[];
 const info=document.createElement('dialog');info.className='austa-v36-dialog austa-v4265-tariffs';
 const heading=document.createElement('h2');heading.textContent=pack?.name||({boost:'İrəli çək',vip:'VIP',premium:'Premium'})[type];
 const intro=document.createElement('p');intro.textContent='Elanı yalnız sahibi aktivləşdirə bilər.';
 info.append(heading,intro);
 if(pack?.description){const description=document.createElement('p');description.textContent=pack.description;info.append(description);}
 const list=document.createElement('ul');
 for(const plan of plans){
  const money=plan.price;
  if(!Number.isFinite(money)||money<0)continue;
  const line=document.createElement('li');
  const copy=document.createElement('span'),name=document.createElement('strong'),detail=document.createElement('small'),amount=document.createElement('b');
  name.textContent=plan.label;detail.textContent=plan.detail||'';amount.textContent=money.toLocaleString('az-AZ',{minimumFractionDigits:2,maximumFractionDigits:2})+' ₼';copy.append(name,detail);line.append(copy,amount);
  list.append(line);
 }
 if(list.childElementCount)info.append(list);
 else{const unavailable=document.createElement('p');unavailable.textContent='Tarif məlumatı yoxdur';info.append(unavailable);}
 const close=actionButton('Bağla',{});close.onclick=()=>{if(typeof info.close==='function')info.close();else info.remove();};
 info.addEventListener('keydown',event=>{if(event.key==='Escape')event.stopPropagation();});
 info.append(close);page.append(info);info.addEventListener('close',()=>info.remove(),{once:true});if(typeof info.showModal==='function')info.showModal();else info.setAttribute('open','');
}
async function handlePromotion(page,c,promotion){
 if(promotion.disabled)return;
 const type=promotion.dataset.v36Promotion;
 if(!['boost','vip','premium'].includes(type)||pendingPromotions.has(promotion))return;
 pendingPromotions.add(promotion);
 try{
  let owner=false;
  try{
   const session=await window.AUSTA_SUPABASE?.auth?.getSession?.();
   if(!c.valid()||!promotion.isConnected)return;
   const userId=session?.data?.session?.user?.id;
   if(!session?.error&&userId){
    const current=await api.lookup(c.id,c.source);
    if(!c.valid()||!promotion.isConnected)return;
    owner=Boolean(current?.listing?.owner_id&&String(current.listing.owner_id)===String(userId));
   }
  }catch{}
  if(!c.valid()||!promotion.isConnected)return;
  if(owner){
   // V157 independently authorizes ownership, lifecycle and payment.
   try{await api.promote(c.id,c.source,type);return;}
   finally{
    // The checkout may decline a stale/ineligible listing, or fail to mount.
    // Show read-only real prices rather than attempting a second payment path.
    if(window.AUSTA_PROMOTION_V157?.open&&c.valid()&&promotion.isConnected&&!document.getElementById('austaV157Overlay')&&!page.querySelector('dialog.austa-v4265-tariffs[open]'))showPromotionTariffs(page,type);
   }
  }
  // Missing/failed authentication and non-ownership never enter checkout.
  if(!page.querySelector('dialog.austa-v4265-tariffs[open]'))showPromotionTariffs(page,type);
 }finally{pendingPromotions.delete(promotion);}
}
// V4.26.2: the legacy document-level [data-phone] listener also matches this
// button and used to trigger a browser alert. Capture at window (before document)
// only in the standalone detail, then replace the button with a real tel link.
window.addEventListener('click',event=>{
 const button=event.target.closest?.('#austaFinalListingPage.austa-v426-fullpage [data-austa-phone]');
 if(!button)return;
 event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();
 const raw=String(button.dataset.phone||'').trim();
 const dial=raw.replace(/[^\d+]/g,'');
 if(!/^\+?\d{7,15}$/.test(dial)){button.setAttribute('aria-description','Telefon nömrəsi əlçatan deyil.');return;}
 const link=document.createElement('a');
 link.className=button.className;
 link.dataset.v426CallLink='1';
 link.href='tel:'+dial;
 link.setAttribute('aria-label','Satıcıya zəng et: '+raw);
 const title=document.createElement('span'),number=document.createElement('small');
 title.textContent='Zəng et';number.textContent='☎ '+raw;
 link.append(title,number);
 button.replaceWith(link);
},true);
async function installRentalBooking(page,item,c,result){
 if(c.source!=='vehicle'||item.listing_type!=='rent'||item.status!=='active'||result?.isOwner)return;
 const actor=await window.AUSTA_SUPABASE?.auth?.getSession?.();if(!c.valid()||actor?.data?.session?.user?.id===item.owner_id)return;
 const side=page.querySelector('.austa-final-side-card');if(!side||side.querySelector('[data-rental-booking]'))return;
 const button=actionButton('Sifariş et',{'class':'austa-v39-btn primary','data-rental-booking':''});
 button.style.cssText='width:100%;margin-top:10px;background:#d92d20;color:white;padding:13px;border:0;border-radius:8px;font-weight:700;cursor:pointer';
 button.onclick=()=>{const url=new URL(location.pathname,location.origin);url.searchParams.set('rental_listing',c.id);url.hash='account';location.assign(url.href);};
 const contact=side.querySelector('.austa-v4265-contact-content')||side;const promotion=contact.querySelector('.austa-v36-promotion-card'),message=contact.querySelector('.austa-final-message');if(message)message.after(button);else if(promotion)promotion.before(button);else contact.append(button);
}
function installSellerChat(page,item,c){
 const side=page.querySelector('.austa-final-side-card'),db=window.AUSTA_SUPABASE;
 const messages=[...page.querySelectorAll('.austa-final-message')];
 // The V3.8 seller enhancer can append a second CTA after V3.6 has mounted.
 // Keep exactly one actual action even when the later renderer re-runs.
 if(page.classList.contains('austa-v426-fullpage')){
  const dedupe=()=>{
   const buttons=[...page.querySelectorAll('.austa-final-message')];
   buttons.slice(1).forEach(node=>node.remove());
   const message=buttons[0],promotions=page.querySelector('.austa-v4265-promotions'),contact=side?.querySelector('.austa-v4265-contact-content');
   if(message&&contact){if(!contact.contains(message))contact.append(message);const rental=contact.querySelector('[data-rental-booking]');const company=item.listing_type==='rent'?contact.querySelector('.austa-v438-company'):null;let tail=message;for(const node of [rental,company,promotions])if(node){if(tail.nextElementSibling!==node)tail.after(node);tail=node;}}
  };
  dedupe();
  if(side&&!side.dataset.v426MessageDedup){
   side.dataset.v426MessageDedup='1';
   const observer=new MutationObserver(()=>{if(!page.isConnected){observer.disconnect();return;}dedupe();});
   observer.observe(side,{childList:true,subtree:true});
  }
 }
 const button=messages[0];
 if(!button||!side||button.dataset.v36Chat==='1')return;
 button.dataset.v36Chat='1';button.removeAttribute('data-austa-detail-share');button.classList.add('austa-v36-chat-button');button.textContent='Mesaj yaz';button.setAttribute('aria-label','Satıcıya mesaj yaz');
 if(page.classList.contains('austa-v426-fullpage')){
  // The standalone layout uses the shared participant-checked V3.8 message UI.
  button.removeAttribute('data-austa-detail-message');
  button.onclick=()=>{
   if(!c.valid()||button.disabled)return;
   const messaging=window.AUSTA_SELLER_MESSAGING;
   if(typeof messaging?.openThreadPage!=='function'){button.setAttribute('aria-description','Mesajlar hazırda əlçatan deyil.');return;}
   void messaging.openThreadPage({source:c.source,listingId:c.id,begin:true,
    title:page.querySelector('.austa-final-title')?.textContent?.trim()||'Elan',
    preview:{photo:page.querySelector('.austa-v147-main-image')?.src,price:page.querySelector('.austa-final-price')?.textContent?.trim()||'',seller:page.querySelector('.austa-final-seller')?.textContent?.trim()||'',barter:item.barter_available===true,credit:item.credit_available===true}
   }).catch(error=>button.setAttribute('aria-description',error?.message||'Söhbət açılmadı.'));
  };
  return;
 }
 button.onclick=async()=>{
  if(!c.valid()||!db?.auth||!db?.rpc)return;
  const auth=await db.auth.getUser();if(!c.valid())return;
  if(auth.error||!auth.data?.user?.id){document.getElementById('headerAccountLink')?.click();return;}
  if(auth.data.user.id===item.owner_id)return;
  button.disabled=true;
  try{
   const opened=await db.rpc('austa_open_listing_conversation',{p_source:c.source,p_listing_id:c.id});if(opened.error)throw opened.error;
   const conversationId=String(opened.data||'');if(!conversationId)throw new Error('Satıcı ilə söhbət açıla bilmədi.');
   const modal=document.createElement('section');modal.className='austa-v36-chat-dialog';modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');modal.setAttribute('aria-label','Satıcı ilə mesajlaşma');
   const header=document.createElement('header'),seller=document.createElement('strong'),close=actionButton('×',{'aria-label':'Mesajlaşmanı bağla'});seller.textContent=page.querySelector('.austa-final-seller')?.textContent?.trim()||'Satıcı';header.append(seller,close);
   const preview=document.createElement('div');preview.className='austa-v36-chat-listing';preview.setAttribute('aria-label','Söhbətin aid olduğu elan');
   const mainImage=page.querySelector('.austa-v147-main-image');if(mainImage?.src){const img=document.createElement('img');img.src=mainImage.src;img.alt='';preview.append(img);}
   const summary=document.createElement('span'),listingTitle=document.createElement('strong'),listingPrice=document.createElement('small');listingTitle.textContent=page.querySelector('.austa-final-title')?.textContent?.trim()||'Elan';listingPrice.textContent=page.querySelector('.austa-final-price')?.textContent?.trim()||'';summary.append(listingTitle,listingPrice);preview.append(summary);
   const messages=document.createElement('div');messages.className='austa-v36-chat-messages';messages.setAttribute('aria-live','polite');
   const form=document.createElement('form'),input=document.createElement('textarea'),status=document.createElement('p'),send=actionButton('Göndər',{});input.maxLength=4000;input.required=true;input.placeholder='Mesajınızı yazın';input.setAttribute('aria-label','Mesajınız');status.setAttribute('role','status');form.append(input,send,status);modal.append(header,preview,messages,form);document.body.append(modal);
   let closed=false,channel,timer;
   const cleanup=()=>{if(closed)return;closed=true;clearInterval(timer);if(channel)void db.removeChannel(channel);modal.remove();button.focus({preventScroll:true});};
   close.onclick=cleanup;modal.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();cleanup();}});
   async function load(){if(closed||!c.valid())return;const result=await db.rpc('austa_get_listing_messages',{p_conversation_id:conversationId});if(result.error)throw result.error;messages.replaceChildren();for(const row of Array.isArray(result.data)?result.data:[]){const bubble=document.createElement('article'),body=document.createElement('p'),time=document.createElement('time');bubble.className=String(row.sender_id)===String(auth.data.user.id)?'is-mine':'';body.textContent=String(row.body||'');time.dateTime=String(row.created_at||'');time.textContent=row.created_at?new Date(row.created_at).toLocaleString('az-AZ'):'';bubble.append(body,time);messages.append(bubble);}messages.scrollTop=messages.scrollHeight;await db.rpc('austa_mark_listing_messages_read',{p_conversation_id:conversationId});}
   form.onsubmit=async event=>{event.preventDefault();if(closed)return;const body=input.value.trim();if(!body)return;send.disabled=true;status.textContent='Göndərilir…';const clientId=crypto.randomUUID();try{const result=await db.rpc('austa_send_listing_message',{p_conversation_id:conversationId,p_client_message_id:clientId,p_body:body});if(result.error)throw result.error;if(!Array.isArray(result.data)||!result.data.length)throw new Error('Mesaj serverdə təsdiqlənmədi.');input.value='';status.textContent='';await load();}catch(error){status.textContent=error?.message||'Mesajı göndərmək mümkün olmadı.';}finally{send.disabled=false;}};
   channel=db.channel(`conversation-${conversationId}`,{config:{private:true}}).on('broadcast',{event:'messages'},()=>void load().catch(()=>{})).subscribe();timer=setInterval(()=>{if(!document.hidden)void load().catch(error=>{status.textContent=error?.message||'Mesajları yeniləmək mümkün olmadı.';});},7000);
   await load();input.focus();
  }catch(error){button.setAttribute('aria-description',error?.message||'Mesajlaşma açılmadı.');}
  finally{button.disabled=false;}
 };
}
function installFullscreen(page,c){
 const root=page.querySelector('[data-austa-final-main-media]'),gallery=root?.closest('.austa-final-gallery');
 if(!root||!gallery||gallery.dataset.v426Fullscreen==='1')return;
 gallery.dataset.v426Fullscreen='1';
 const close=actionButton('×',{'class':'austa-v425-gallery-close','aria-label':'Qalereyanı bağla'});close.hidden=true;
 const bar=document.createElement('div');bar.className='austa-v425-gallery-bar';bar.hidden=true;
 const title=document.createElement('strong');
 title.textContent=[page.querySelector('.austa-final-title')?.textContent?.trim(),page.querySelector('.austa-final-price')?.textContent?.trim()].filter(Boolean).join(' · ');
 const counter=document.createElement('span');counter.className='austa-v426-gallery-counter';counter.setAttribute('aria-live','polite');counter.setAttribute('aria-label','Media mövqeyi');
 const actions=document.createElement('div');actions.className='austa-v425-gallery-actions';
 const fit=actionButton('Tam şəkil',{'class':'austa-v434-photo-fit','aria-pressed':'false','aria-label':'Tam şəkli göstər'});
 const setFit=full=>{gallery.classList.toggle('austa-v434-photo-contain',full);fit.setAttribute('aria-pressed',String(full));fit.textContent=full?'Ekranı doldur':'Tam şəkil';};
 fit.onclick=()=>setFit(fit.getAttribute('aria-pressed')!=='true');actions.append(fit);
 const phone=page.querySelector('[data-austa-phone]');
 if(phone){const show=actionButton('Nömrəni göstər',{'class':'austa-v425-gallery-phone'});show.onclick=()=>{phone.click();show.textContent=phone.textContent;};actions.append(show);}
 actions.append(actionButton('♡',{'class':'austa-v36-favorite austa-v425-gallery-favorite','data-favorite-source':c.source,'data-favorite-id':c.id,'aria-label':'Seçilmişlərdə saxla','aria-pressed':'false'}),close);
 bar.append(title,counter,actions);gallery.prepend(bar);
 let previousFocus=null,scrollState=null,inlineAnchor=null;
 const thumbStrip=gallery.querySelector('.austa-final-thumbs');
 const thumbButtons=()=>[...gallery.querySelectorAll('.austa-final-thumbs [data-gallery-index]')];
 // A single, non-scrolling row. All photos remain reachable through the
 // canonical previous/next controls; the visible thumbnail window follows selection.
 const syncThumbStrip=()=>{
  if(!thumbStrip||!c.valid())return;
  const buttons=thumbButtons(),count=buttons.length,style=getComputedStyle(thumbStrip);
  const width=thumbStrip.clientWidth-(parseFloat(style.paddingLeft)||0)-(parseFloat(style.paddingRight)||0);
  if(!count||width<=0)return;
  const tile=parseFloat(style.getPropertyValue('--austa-v434-thumb-width'))||66,gap=parseFloat(style.columnGap)||0;
  const capacity=Math.min(count,Math.max(1,Math.floor((width+gap)/(tile+gap))));
  const active=Math.max(0,buttons.findIndex(button=>button.classList.contains('active')));
  const first=Math.max(0,Math.min(count-capacity,active-Math.floor(capacity/2)));
  buttons.forEach((button,index)=>button.toggleAttribute('data-v434-outside-strip',index<first||index>=first+capacity));
 };
 const syncCounter=()=>{
  const buttons=thumbButtons(),count=buttons.length;
  if(!count){counter.hidden=true;counter.textContent='';return;}
  const active=buttons.findIndex(button=>button.classList.contains('active'));
  const label=(Math.max(0,active)+1)+'/'+count;
  counter.hidden=false;if(counter.textContent!==label)counter.textContent=label;
  const inline=root.querySelector('[data-v426-inline-count]');
  if(inline&&inline.textContent!==label)inline.textContent=label;
  syncThumbStrip();
 };
 const lockDocumentScroll=()=>{
  if(!page.classList.contains('austa-v426-fullpage'))return;
  const body=document.body,y=window.scrollY||window.pageYOffset||0;
  scrollState={y,position:body.style.position,top:body.style.top,width:body.style.width,overflow:body.style.overflow};
  body.style.position='fixed';body.style.top='-'+y+'px';body.style.width='100%';body.style.overflow='hidden';
 };
 const restoreDocumentScroll=()=>{
  if(!scrollState)return;
  const state=scrollState;scrollState=null;const body=document.body;
  body.style.position=state.position;body.style.top=state.top;body.style.width=state.width;body.style.overflow=state.overflow;
  window.scrollTo(0,state.y);
 };
 const exit=()=>{
  if(!gallery.classList.contains('austa-v425-gallery-open'))return;
  gallery.classList.remove('austa-v425-gallery-open');setFit(false);close.hidden=true;bar.hidden=true;
  // Return the same gallery to its original document slot; never duplicate media.
  if(inlineAnchor?.parentNode)inlineAnchor.replaceWith(gallery);
  inlineAnchor=null;
  restoreDocumentScroll();syncThumbStrip();previousFocus?.isConnected&&previousFocus.focus?.({preventScroll:true});
 };
 const enter=()=>{
  if(gallery.classList.contains('austa-v425-gallery-open'))return;
  previousFocus=document.activeElement;syncCounter();lockDocumentScroll();
  // Mount the fixed viewport gallery directly under the detail root so the
  // centered/limited main column cannot constrain its dimensions.
  inlineAnchor=document.createComment('austa-inline-gallery');
  gallery.before(inlineAnchor);page.append(gallery);
  gallery.classList.add('austa-v425-gallery-open');close.hidden=false;bar.hidden=false;syncThumbStrip();close.focus();
 };
 close.onclick=exit;
 gallery.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&gallery.classList.contains('austa-v425-gallery-open')){event.preventDefault();event.stopPropagation();exit();}
  else if((event.key==='Enter'||event.key===' ')&&event.target.matches('.austa-v147-main-image')&&!gallery.classList.contains('austa-v425-gallery-open')){event.preventDefault();enter();}
 });
 root.addEventListener('click',event=>{
  if(event.target.matches('.austa-v147-main-image')&&!gallery.classList.contains('austa-v425-gallery-open')){event.preventDefault();enter();}
 });
 const add=()=>{
  const stage=root.querySelector('.austa-v147-main-stage'),image=stage?.querySelector('.austa-v147-main-image');
  if(stage){
   if(!stage.classList.contains('austa-v425-watermarked'))stage.classList.add('austa-v425-watermarked');
   // Image click remains the fullscreen entry point, without a corner icon.
   stage.querySelector('.austa-v426-fullscreen-trigger')?.remove();
   if(!stage.querySelector('[data-v426-inline-count]')&&thumbButtons().length){
    const indicator=document.createElement('span');
    indicator.className='austa-v426-inline-count';
    indicator.dataset.v426InlineCount='';
    indicator.setAttribute('aria-hidden','true');
    stage.append(indicator);
   }
  }
  fit.hidden=!image;
  if(image){image.tabIndex=0;image.setAttribute('role','button');image.setAttribute('aria-label','Şəkli böyüt');}
  gallery.querySelectorAll('.austa-final-thumbs button.austa-v425-watermarked').forEach(thumb=>thumb.classList.remove('austa-v425-watermarked'));
  syncCounter();
 };
 add();
 const observer=new MutationObserver(()=>{add();syncCounter();});
 observer.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
 if(thumbStrip){
  observer.observe(thumbStrip,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
  if(typeof ResizeObserver==='function'){
   const resize=new ResizeObserver(()=>{if(!c.valid()){resize.disconnect();return;}syncThumbStrip();});
   resize.observe(thumbStrip);
  }
 }
 gallery.addEventListener('click',event=>{
  if(event.target.closest('[data-gallery-index],[data-austa-media-prev],[data-austa-media-next]'))queueMicrotask(syncCounter);
 });
 gallery.addEventListener('keydown',event=>{
  if(!gallery.classList.contains('austa-v425-gallery-open'))return;
  if(event.key==='ArrowLeft'||event.key==='ArrowRight'){
   event.preventDefault();root.querySelector(event.key==='ArrowLeft'?'[data-austa-media-prev]':'[data-austa-media-next]')?.click();queueMicrotask(syncCounter);
  }
 });
}
async function loadMetadata(page,c,item){
 const box=page.querySelector('[data-v36-listing-metadata]'),db=window.AUSTA_SUPABASE;if(!box)return;
 if(!db?.rpc){box.textContent='Elan statistikası hazırda əlçatan deyil.';return;}
 try{
  await db.rpc('austa_record_listing_detail_view',{p_source:c.source,p_listing_id:c.id,p_visitor_id:visitorId()});if(!c.valid())return;
  const result=await db.rpc('austa_get_listing_detail_metadata',{p_source:c.source,p_listing_id:c.id});if(!c.valid())return;
  if(result.error){box.textContent='Elan statistikası hazırda əlçatan deyil.';return;}
  const row=Array.isArray(result.data)?result.data[0]:result.data;if(!row){box.textContent='Elan nömrəsi və baxış məlumatı mövcud deyil.';return;}
  const updated=row.updated_at||item?.updated_at,posted=item?.published_at||item?.created_at;
  const dateValue=updated||posted,dateLabel=updated?'Yeniləndi: ':'Yerləşdirildi: ';
  box.replaceChildren();for(const [label,value] of [['№ ',row.public_number],['Baxışların sayı: ',count(row.view_count)],[dateLabel,date(dateValue)]]){if(value===null||value===undefined||value==='')continue;const span=document.createElement('span');span.textContent=label+value;box.append(span);}if(!box.childElementCount)box.textContent='Elan statistikası mövcud deyil.';
 }catch{if(c.valid())box.textContent='Elan statistikası hazırda əlçatan deyil.';}
}
function dialog(page,title,body){const d=document.createElement('dialog');d.className='austa-v36-dialog';d.innerHTML=`<h2>${escape(title)}</h2>${body}`;page.append(d);d.addEventListener('close',()=>d.remove(),{once:true});d.showModal();return d;}
function report(page,c){
 const d=dialog(page,'Elan barədə şikayət','<form data-v36-report-form><p>Müraciət bu elan üzrə moderator baxışına göndəriləcək.</p><label>Səbəb<select name="reason" required><option value="">Seçin</option><option value="incorrect_information">Yanlış məlumat</option><option value="misleading_price">Qiymət barədə yanıltma</option><option value="inappropriate_content">Uyğunsuz məzmun</option><option value="suspected_fraud">Dələduzluq şübhəsi</option><option value="other">Digər</option></select></label><label>Əlavə məlumat (istəyə bağlı)<textarea name="details" maxlength="2000"></textarea></label><div class="austa-v36-dialog-actions"><button type="button" data-v36-close>Bağla</button><button type="submit">Şikayəti göndər</button></div><p data-v36-status role="status"></p></form>');
 const form=d.querySelector('form'),status=d.querySelector('[data-v36-status]');d.querySelector('[data-v36-close]').onclick=()=>d.close();
 form.onsubmit=async e=>{e.preventDefault();const db=window.AUSTA_SUPABASE;if(!db?.auth||!db?.rpc){status.textContent='Şikayət xidməti hazırda əlçatan deyil.';return;}const submit=form.querySelector('[type=submit]');submit.disabled=true;status.textContent='Göndərilir…';try{const s=await db.auth.getSession();if(!c.valid())return;if(!s.data?.session?.user?.id){d.close();document.getElementById('headerAccountLink')?.click();return;}const r=await db.rpc('austa_report_listing',{p_source:c.source,p_listing_id:c.id,p_reason:form.elements.reason.value,p_details:form.elements.details.value.trim()});if(!c.valid())return;submit.disabled=false;status.textContent=r.error?'Şikayəti göndərmək mümkün olmadı. Yenidən cəhd edin.':'Şikayət qəbul edildi.';if(!r.error)setTimeout(()=>d.close(),900);}catch{if(c.valid()){submit.disabled=false;status.textContent='Şikayəti göndərmək mümkün olmadı. Yenidən cəhd edin.';}}};
}
async function priceHistory(page,c){
 const db=window.AUSTA_SUPABASE;if(page.querySelector('[data-v36-history]')||document.querySelector('.austa-v36-history-page'))return;
 const previousOverflow=document.body.style.overflow,d=document.createElement('section');d.className='austa-v36-history-page';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');d.setAttribute('aria-labelledby','austaV36HistoryTitle');d.innerHTML='<header class="austa-v36-history-header"><button type="button" data-v36-close aria-label="Elan detalına qayıt">← Geri</button><h1 id="austaV36HistoryTitle">Qiymət tarixçəsi</h1></header><main class="austa-v36-history-content"><p class="austa-v36-history-intro">Elanın qeydə alınmış ilkin və sonrakı qiymət dəyişiklikləri.</p><div data-v36-history aria-live="polite">Yüklənir…</div></main>';
 document.body.append(d);document.body.style.overflow='hidden';const out=d.querySelector('[data-v36-history]'),close=()=>{if(!d.isConnected)return;d.remove();document.body.style.overflow=previousOverflow;};const watcher=new MutationObserver(()=>{if(!c.valid()){watcher.disconnect();close();}else if(!d.isConnected)watcher.disconnect();});watcher.observe(document.body,{childList:true,subtree:true});d.querySelector('[data-v36-close]').onclick=()=>{watcher.disconnect();close();};d.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();close();}});d.querySelector('[data-v36-close]').focus();
 try{if(!db?.rpc)throw new Error('Unavailable');const r=await db.rpc('austa_get_listing_price_history',{p_source:c.source,p_listing_id:c.id});if(!c.valid()||!d.isConnected)return;out.replaceChildren();const rows=Array.isArray(r.data)?r.data:[];if(r.error)throw r.error;if(!rows.length){const empty=document.createElement('p');empty.className='austa-v36-history-empty';empty.textContent='Bu elan üçün qiymət tarixçəsi mövcud deyil.';out.append(empty);return;}rows.forEach((row,i)=>{const previous=rows[i-1],currentPrice=Number(row.price),previousPrice=previous?Number(previous.price):null,el=document.createElement('article'),heading=document.createElement('h2'),time=document.createElement('time'),amount=document.createElement('strong'),context=document.createElement('p'),change=document.createElement('p');el.className='austa-v36-history-item';heading.textContent=i===0?(row.initial_known?'İlkin qiymət':'İlk qeydə alınan qiymət'):'Qiymət yeniləndi';time.dateTime=row.changed_at;time.textContent=date(row.changed_at)||'Tarix yoxdur';amount.textContent=`${currentPrice.toLocaleString('az-AZ')} ${row.currency||'AZN'}`;context.textContent=previous?`Əvvəlki qiymət: ${previousPrice.toLocaleString('az-AZ')} ${previous.currency||'AZN'}`:row.initial_known?'İlkin dərc edilmiş qiymət':'İlkin qiymət sistemdə qeydə alınmayıb.';if(!previous)change.textContent='İlk qiymət qeydi';else if(previous.currency!==row.currency)change.textContent='Valyuta dəyişib; qiymət fərqi müqayisə edilmir.';else{const delta=currentPrice-previousPrice,percent=previousPrice===0?null:delta/previousPrice*100;change.textContent=delta>0?'Qiymət artıb':delta<0?'Qiymət azalıb':'Qiymət dəyişməyib';if(percent!==null)change.textContent+=` · ${percent>0?'+':''}${percent.toLocaleString('az-AZ',{maximumFractionDigits:2})}%`;change.dataset.direction=delta>0?'up':delta<0?'down':'same';}el.append(heading,time,amount,context,change);out.append(el);});}catch{if(c.valid()&&d.isConnected){out.replaceChildren();const error=document.createElement('p');error.className='austa-v36-history-empty';error.textContent='Qiymət tarixçəsini yükləmək mümkün olmadı.';out.append(error);}}
}
// Company information comes only from the verified public projection, not from listing answers.
// Business identity belongs exclusively to the seller panel, never product specs.
const businessCategories=new Set(['dealer','service','leasing','insurance','sober_driver']);
const companySpecLabels=new Set(['şirkət','şirkətin adı','şirkət adı','hüquqi / ticarət adı','hüquqi ad','vöen','e-poçt','veb-sayt','telefon','əlaqələndirici şəxs','iş saatları','fəaliyyət ərazisi','rəsmi distribütor','şirkətin təqdim etdiyi icazə/reyestr məlumatı','markalar','avtomobillərin vəziyyəti','ünvan','hüquqi adı','şirkətin hüquqi adı','company_name','legal_name','tax_id','website','email','working_hours','service_area']);
function productOnlySpecs(page,item,c){
 const type=c.source==='auto_dealer'?'dealer':item._category||item.details?.service_category||item.category||(c.source==='service_provider'?'service':'');
 const rent=c.source==='vehicle'&&item.listing_type==='rent',hideCompanyFacts=type!=='usta'&&(Boolean(item.seller_profile_id)||businessCategories.has(type));
 if(!rent&&!hideCompanyFacts)return;
 for(const grid of page.querySelectorAll('.austa-v36-spec-table')){
  for(const cell of grid.querySelectorAll('.austa-v36-spec')){
   const label=cell.querySelector('dt')?.textContent.trim().toLocaleLowerCase('az-AZ');
   if((hideCompanyFacts&&companySpecLabels.has(label))||(rent&&label==='depozit'&&!(Number.isFinite(Number(item.deposit))&&Number(item.deposit)>0)))cell.remove();
  }
  for(const row of grid.querySelectorAll('.austa-v36-spec-row'))if(!row.childElementCount)row.remove();
  if(!grid.childElementCount){const section=grid.closest('.austa-final-info-section');if(section&&section.children.length===1) section.remove();else grid.remove();}
 }
 if(type==='dealer'&&c.source==='auto_dealer'){
  const d=item.details||{},title=page.querySelector('.austa-final-title');
  const product={...item,brand:item.brand||d.brand,model:item.model||d.model,year:item.year||d.year,engine_volume:item.engine_volume||d.engine_volume,mileage:item.mileage??d.mileage};
  const heading=[product.brand,product.model].filter(Boolean).join(' ')||'Avtomobil satış təklifi';
  if(title)title.textContent=heading;
  if(!product.brand&&!product.model){for(const desc of page.querySelectorAll('.austa-final-description'))desc.remove();}
  const specs=[['Marka',product.brand],['Model',product.model],['Buraxılış ili',product.year],['Mühərrik həcmi (L)',product.engine_volume],['Yürüş (km)',product.mileage]].filter(([,v])=>v!==undefined&&v!==null&&v!=='');
  if(specs.length){
   const grid=document.createElement('div');grid.className='austa-v36-spec-table';
   for(let i=0;i<specs.length;i+=2){const row=document.createElement('div');row.className='austa-v36-spec-row';for(const [label,value] of specs.slice(i,i+2)){const dl=document.createElement('dl');dl.className='austa-v36-spec';const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=String(value);dl.append(dt,dd);row.append(dl);}grid.append(row);}
   const section=document.createElement('section');section.className='austa-final-info-section';section.append(grid);const existing=page.querySelector('.austa-v36-spec-table')?.closest('section')||page.querySelector('.austa-final-gallery');existing?.after(section);
  }
 }else if(businessCategories.has(type)){
  const title=page.querySelector('.austa-final-title'),value=window.AUSTA_LISTING_CARDS?.content(type,item)?.title;if(title&&value)title.textContent=value;
 }
}
async function installBusinessPanel(page,item,c){
 const id=item.seller_profile_id,sb=window.AUSTA_SUPABASE;if(!id||!sb)return;
 const response=await sb.rpc('austa_get_public_business_cabinet',{p_seller_profile_id:id});
 const profile=response.data?.[0];if(!c.valid()||response.error||profile?.id!==id||profile.business_type==='usta')return;
 const side=page.querySelector('.austa-final-side-card'),main=page.querySelector('.austa-final-main');if(!side||!main)return;
 const name=side.querySelector('.austa-final-seller'),old=side.querySelector('[data-professional-seller]');
 if(name)name.textContent=profile.display_name;if(old)old.hidden=true;
 const redundant=side.querySelector('.austa-p16-business');if(redundant)redundant.hidden=true;
 const company=document.createElement('section');company.className='austa-v438-company';
 const title=document.createElement('strong');title.textContent=profile.display_name;const logo=document.createElement('img');logo.alt='Şirkət loqosu';logo.hidden=true;
 const header=document.createElement('div');header.className='austa-v438-company-head';header.append(logo,title);
 const rent=profile.sector==='rent'||(c.source==='vehicle'&&item.listing_type==='rent');
 const anchor=side.querySelector('.austa-v4264-seller')||name;
 if(anchor){if(!rent)anchor.after(header);anchor.hidden=true;anchor.style.display='none';}else if(!rent)side.prepend(header);
 if(rent)company.append(header);
 const contact=side.querySelector('[data-rental-booking]')||side.querySelector('.austa-final-message')||side.querySelector('[data-austa-phone]')||(!rent?header:null);if(contact)contact.after(company);else side.append(company);
 const add=(label,value)=>{if(value){const p=document.createElement('p');p.textContent=label+value;company.append(p);}};
 add('',profile.description);
 const count=document.createElement('p');count.hidden=true;company.append(count);
 add('İş saatları: ',profile.working_hours||(rent?'Göstərilməyib':''));add('Ünvan: ',profile.address||(rent?'Göstərilməyib':''));
 if(profile.created_at&&!Number.isNaN(Date.parse(profile.created_at)))add('A-USTA-da ',new Date(profile.created_at).toLocaleDateString('az-AZ',{month:'2-digit',year:'numeric'})+' tarixindən');
 const salon=profile.sector==='dealer'||(!profile.sector&&profile.business_type==='dealer'),store=profile.sector==='store'||(!profile.sector&&profile.business_type==='store'&&['parts','accessories'].includes(item._category||item.category));
 const link=actionButton(rent?'Şirkətə keç':salon?'Salona keç':store?'Mağazaya keç':'Şirkətə keç',{'class':'austa-v438-company-link'});link.addEventListener('click',()=>{if(c.valid()){window.AUSTA_LISTING_DETAIL.close();void window.AUSTA_SELLER_PAGE?.open(id,rent?'rent':'all');}});if(rent)company.prepend(link);else company.append(link);
 void (async()=>{const a=await sb.rpc('austa_get_public_seller_avatar',{p_seller_profile_id:id});if(!a.data?.[0]?.avatar_path)return;const signed=await sb.storage.from('seller-profile-avatars').createSignedUrl(a.data[0].avatar_path,600);if(c.valid()&&signed.data?.signedUrl){logo.src=signed.data.signedUrl;logo.hidden=false;}})().catch(()=>{});
 const section=document.createElement('section');section.className='austa-v438-company-other';const h=document.createElement('h3');h.textContent=rent?'Şirkətin digər icarə avtomobilləri':salon?'Salonun digər elanları':store?'Mağazanın digər elanları':'Şirkətin digər elanları';section.append(h);
 const state=document.createElement('p');state.textContent='Elanlar yüklənir…';state.setAttribute('role','status');section.append(state);
 const similar=main.querySelector('.austa-final-similar');if(similar)similar.replaceWith(section);else main.append(section);
 try{
  let query=sb.from('austa_public_listing_feed').select('*',{count:'exact'}).eq('payload->>seller_profile_id',id).eq('status','active');if(rent)query=query.eq('category','rent');const r=await query.order('sort_bucket',{ascending:true}).order('sort_at',{ascending:false}).order('source',{ascending:true}).order('id',{ascending:false}).limit(5);
  if(!c.valid())return;if(r.error)throw r.error;
  if(typeof r.count==='number'){count.textContent=r.count+' aktiv elan';count.hidden=false;}
  const rows=(r.data||[]).filter(row=>row.payload?.seller_profile_id===id&&row.status==='active'&&(!rent||row.category==='rent')&&!(row.id===item.id&&row.source===c.source)).slice(0,4).map(row=>({...row.payload,id:row.id,status:row.status,created_at:row.created_at,published_at:row.published_at,promotion_type:row.promotion_type,promotion_started_at:row.promotion_started_at,promotion_until:row.promotion_until,_category:row.category,_source:row.source}));
  if(!rows.length){state.textContent='Başqa aktiv elan yoxdur.';return;}
  try{await window.AUSTA_SELLER_PAGE?.hydrateCards(rows);}catch{}
  if(!c.valid())return;
  const grid=document.createElement('div');grid.className='austa-v438-company-grid';grid.innerHTML=rows.map(row=>window.AUSTA_LISTING_CARDS.render(row._category,row,{promotion:row.promotion_type})).join('');state.replaceWith(grid);
 }catch{if(c.valid())state.textContent='Digər elanlar hazırda yüklənmədi.';}
}
async function enhance(page){
 if(activePages.has(page))return;const c=context(page);if(!c)return;activePages.add(page);
 const result=typeof api.presentation==='function'?api.presentation(page,c.id,c.source):await api.lookup(c.id,c.source);if(!c.valid())return;if(!result?.listing)return;const item=result.listing;
 if(new URL(location.href).searchParams.get('austa_detail')==='1')page.classList.add('austa-v425-independent');installTitleActions(page,c,item);const metadata=installMetadata(page,c);removeLegacyMetadata(page);compactSpecs(page,item);window.AUSTA_LISTING_ATTRIBUTES?.present(page,item);productOnlySpecs(page,item,c);polishExistingVin(page);await installContactAndPromotions(page,item,c);if(!c.valid())return;installSellerChat(page,item,c);void installRentalBooking(page,item,c,result).catch(()=>{});void installBusinessPanel(page,item,c).catch(()=>{});installFullscreen(page,c);if(metadata)void loadMetadata(page,c,item);
}
// Run promotion interception before any legacy document-capture router.
window.addEventListener('click',event=>{
 const page=event.target.closest?.('#austaFinalListingPage');if(!page)return;const c=context(page);if(!c)return;
 const promotion=event.target.closest('[data-v36-promotion]');if(promotion){event.preventDefault();event.stopImmediatePropagation();return handlePromotion(page,c,promotion);}
},true);
document.addEventListener('click',async event=>{
 const page=event.target.closest?.('#austaFinalListingPage');if(!page)return;const c=context(page);if(!c)return;
 const share=event.target.closest('[data-v36-share]');if(share){event.preventDefault();event.stopImmediatePropagation();return api.share(c.id,c.source,page.querySelector('.austa-final-title')?.textContent||'A-USTA elan');}
 const complaint=event.target.closest('[data-v36-report]');if(complaint){event.preventDefault();event.stopImmediatePropagation();return report(page,c);}
 const history=event.target.closest('[data-v36-price-history]');if(history){event.preventDefault();event.stopImmediatePropagation();return priceHistory(page,c);}
},true);
new MutationObserver(records=>{for(const r of records)for(const n of r.addedNodes)if(n.nodeType===1){if(n.id==='austaFinalListingPage')void enhance(n);n.querySelectorAll?.('#austaFinalListingPage').forEach(page=>void enhance(page));}}).observe(document.body,{childList:true,subtree:true});
})();


/* Category-specific optional equipment for V3.6 listing create/edit forms. */
(function () {
  'use strict';
  const options = Object.freeze({
    cars: ['Yüngül lehimli disklər','ABS','ESP','Kondisioner','Klimat-kontrol','Yağış sensoru','İşıq sensoru','Mərkəzi qapanma','Park radarı','Arxa görüntü kamerası','360° kamera','Ksenon / LED faralar','Yan pərdələr','Oturacaqların isidilməsi','Oturacaqların ventilyasiyası','Dəri salon','Kruiz-kontrol','Adaptiv kruiz-kontrol','Start-stop','Açarsız giriş','Elektrik oturacaqlar','Panoramik dam','Lyuk','Bluetooth / multimedia','Naviqasiya'],
    rent: ['Kondisioner','Uşaq oturacağı','GPS / naviqasiya','Tam sığorta','Çatdırılma xidməti','Bluetooth / multimedia','Avtomat ötürücü','Wi-Fi'],
    parts: ['Orijinal ehtiyat hissəsi','Alternativ ehtiyat hissəsi','Yeni','İşlənmiş','Zəmanət verilir','Quraşdırma mümkündür'],
    accessories: ['Orijinal','Yeni','İşlənmiş','Zəmanət verilir','Quraşdırma mümkündür'],
    moto: ['ABS','Dartmaya nəzarət','Baqaj qutusu','Külək qoruyucusu','Qızdırılan tutacaqlar','Mərkəzi ayaqaltı','LED faralar','Sürüşmə əleyhinə sistem'],
    special: ['Kondisioner','Kabin qızdırıcısı','GPS izləmə','Kran avadanlığı','Ön yükləyici','Arxa ekskavator','Dayaq ayaqları','Əlavə hidravlik çıxış'],
    bus: ['Kondisioner','İsitmə sistemi','Təhlükəsizlik kəmərləri','Video müşahidə','Əlçatanlıq lifti','Bağaj bölməsi','GPS izləmə'],
    water: ['GPS / kartplotter','Ekolot','VHF rabitə','Xilasedici jiletlər','Bimini / günəşlik','Kabina','Tualet','Yuxu yeri'],
    caravan: ['Mətbəx','Soyuducu','Duş','Tualet','Kondisioner','İsitmə sistemi','Günəş paneli','Su çəni','Markiz','Yuxu yeri'],
    trailer: ['Əyləc sistemi','Dayaq ayaqları','Ehtiyat təkər','Yük bərkitmə relsləri','Hidravlik qaldırıcı','Soyuducu qurğu','Kran avadanlığı'],
    plate: ['Rəsmi sənədlər mövcuddur','Qeydiyyat üçün hazırdır'],
    service: ['Kompüter diaqnostikası','Yağ dəyişimi','Mühərrik təmiri','Sürətlər qutusu təmiri','Avtoelektrik','Kondisioner xidməti','Təkər təmiri','Səyyar xidmət','Evakuator xidməti'],
    usta: ['Səyyar xidmət','Yerində təmir','Kompüter diaqnostikası','Avtoelektrik','Mühərrik təmiri','Təcili çağırış'],
    dealer: ['Texniki yoxlama mümkündür','Zəmanət təklif olunur','Trade-in qəbul edilir','Çatdırılma xidməti']
  });
  const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function mount(container, type) {
    const list = options[type];
    if (!container || !list || container.querySelector('[data-v36-equipment]')) return;
    const fieldset = document.createElement('fieldset');
    fieldset.className = 'austa-v36-equipment-field';
    fieldset.dataset.v36Equipment = '';
    fieldset.innerHTML = `<legend>Avadanlıq və təchizat</legend><p>Elanınıza uyğun olanları seçin.</p><div class="austa-v36-equipment-options">${list.map((label, index) => `<label><input type="checkbox" value="${esc(label)}" data-v36-equipment-choice=""><span>${esc(label)}</span></label>`).join('')}</div><input type="hidden" data-v153c-key="equipment" data-v153c-label="equipment" value="">`;
    container.append(fieldset);
    const sync = () => { fieldset.querySelector('[data-v153c-key="equipment"]').value = JSON.stringify(selected(fieldset)); };
    fieldset.addEventListener('change', sync);
    sync();
  }
  function selected(container) { return [...(container?.querySelectorAll('[data-v36-equipment-choice]:checked') || [])].map(input => input.value); }
  function restore(container, raw) {
    const fieldset = container?.querySelector('[data-v36-equipment]');
    if (!fieldset) return;
    let values = [];
    if (Array.isArray(raw)) values = raw;
    else if (typeof raw === 'string') { try { const parsed = JSON.parse(raw); if (Array.isArray(parsed)) values = parsed; } catch {} }
    const allowed = new Set(options[document.getElementById('austaV153CCategory')?.value] || []);
    const chosen = new Set(values.filter(value => allowed.has(value)));
    fieldset.querySelectorAll('[data-v36-equipment-choice]').forEach(input => { input.checked = chosen.has(input.value); });
    const hidden = fieldset.querySelector('[data-v153c-key="equipment"]');
    if (hidden) hidden.value = JSON.stringify(selected(fieldset));
  }
  window.AUSTA_LISTING_EQUIPMENT_V36 = Object.freeze({mount, restore, selected, categories: Object.freeze(Object.keys(options)), catalog: options});
})();


/* V4.26 integration start */
/* V4.26 WEB detail presentation layer.
 * The V3.6/V3.8 renderers remain the sole owners of listing data and actions.
 * This module only composes the existing header/ad in the detail shell and
 * applies detail-scoped presentation. */
(function () {
  'use strict';

  // This presentation-only tail is also evaluated by a browserless catalog contract VM.
  // Do not require browser globals when the existing V3.6 catalog is inspected in isolation.
  if (typeof document === 'undefined' || typeof MutationObserver !== 'function') return;

  const ROOT = '#austaFinalListingPage';
  const active = new WeakMap();
  let suspended = false;

  const enabled = () => {
    try {
      return new URL(window.location.href).searchParams.get('austa_detail') === '1';
    } catch {
      return false;
    }
  };

  function savePosition(node) {
    return node && node.parentNode
      ? { node, parent: node.parentNode, next: node.nextSibling }
      : null;
  }

  function restore(state, page) {
    if (!state) return;
    state.resizeObserver?.disconnect();
    state.contactObserver?.disconnect();
    for(const property of ['--austa-v4266-height','--austa-v4266-gallery-offset','--austa-v4266-side-offset'])page?.style.removeProperty(property);
    state.stage?.removeEventListener('load', state.refreshBackdrop, true);
    if(state.homeLinkHandler)state.header?.node?.removeEventListener('click',state.homeLinkHandler,true);
    if (state.header?.parent && state.header.node.parentNode !== state.header.parent) {
      state.header.parent.insertBefore(
        state.header.node,
        state.header.next?.parentNode === state.header.parent ? state.header.next : null
      );
    }
    if (state.ad?.parent && state.ad.node.parentNode !== state.ad.parent) {
      const anchor = state.header?.node?.parentNode === state.ad.parent
        ? state.header.node
        : state.ad.next?.parentNode === state.ad.parent ? state.ad.next : null;
      state.ad.parent.insertBefore(state.ad.node, anchor);
    }
    // Restore the original shared homepage components instead of duplicating them.
    for(const saved of [state.footer,state.app]){
      if(saved?.parent&&saved.node.parentNode!==saved.parent){
        saved.parent.insertBefore(saved.node,saved.next?.parentNode===saved.parent?saved.next:null);
      }
    }
    page?.classList.remove('austa-v426-detail');
    if (state.fullPage && !state.bodyWasStandalone) document.body.classList.remove('austa-v426-document');
  }

  function updateHeaderHeight(page, state) {
    const top = page.querySelector('.austa-final-top');
    if (!top) return;
    page.style.setProperty(
      '--austa-v426-header',
      (top.getBoundingClientRect().height || 108) + 'px'
    );
  }

  // Align the main media and contact surface in their normal desktop flow.
  // Measure intrinsic contact content, not the stretched card, so resizing can
  // shrink the layout again. Fullscreen and narrow viewports keep their own CSS.
  function alignContact(page,state) {
    if(!state.fullPage||window.innerWidth<=900)return;
    const main=page.querySelector('.austa-final-main');
    const gallery=main?.querySelector('.austa-final-gallery');
    const media=gallery?.querySelector('.austa-final-main-media');
    const sticky=page.querySelector('.austa-final-side-sticky');
    const card=sticky?.querySelector('.austa-final-side-card:has(.austa-v4265-contact-content)');
    if(!main||!gallery||!media||!sticky||!card||gallery.classList.contains('austa-v425-gallery-open'))return;
    if(typeof ResizeObserver==='function'){
      if(!state.contactObserver)state.contactObserver=new ResizeObserver(()=>alignContact(page,state));
      for(const node of [main,media,sticky,card,...card.children])state.contactObserver.observe(node);
    }
    const pixels=value=>parseFloat(value)||0;
    const cardStyle=getComputedStyle(card);
    const children=[...card.children].filter(node=>getComputedStyle(node).display!=='none');
    const naturalHeight=children.reduce((sum,node)=>{
      const style=getComputedStyle(node);
      return sum+node.getBoundingClientRect().height+pixels(style.marginTop)+pixels(style.marginBottom);
    },0)+Math.max(0,children.length-1)*pixels(cardStyle.rowGap)+pixels(cardStyle.paddingTop)+pixels(cardStyle.paddingBottom)+pixels(cardStyle.borderTopWidth)+pixels(cardStyle.borderBottomWidth);
    const width=media.getBoundingClientRect().width;
    if(!width||!naturalHeight)return;
    const height=Math.ceil(Math.max(naturalHeight,Math.min(520,Math.max(260,width*9/16))));
    const galleryTop=media.getBoundingClientRect().top-main.getBoundingClientRect().top-pixels(getComputedStyle(gallery).marginTop);
    const sideTop=card.getBoundingClientRect().top-sticky.getBoundingClientRect().top;
    const values={
      '--austa-v4266-height':height,
      '--austa-v4266-gallery-offset':Math.max(0,sideTop-galleryTop),
      '--austa-v4266-side-offset':Math.max(0,galleryTop-sideTop)
    };
    for(const [property,value] of Object.entries(values)){
      const next=Math.round(value*100)/100+'px';
      if(page.style.getPropertyValue(property)!==next)page.style.setProperty(property,next);
    }
  }

  function moveShell(page) {
    const top = page.querySelector('.austa-final-top');
    const wrap = page.querySelector('.austa-final-wrap');
    const body = page.querySelector('.austa-final-page');
    const header = document.getElementById('austaMainHeader');
    if (!top || !wrap || !body || !header) return null;

    const state = {
      page,
      fullPage: page.classList.contains('austa-v426-fullpage'),
      bodyWasStandalone: document.body.classList.contains('austa-v426-document'),
      header: savePosition(header),
      ad: null,
      app: null,
      footer: null,
      resizeObserver: null,
      stage: null,
      refreshBackdrop: null
    };

    page.classList.add('austa-v426-detail');
    if (state.fullPage) document.body.classList.add('austa-v426-document');
    // The standalone detail uses the shared main header only; no duplicate back control.
    top.replaceChildren(header);
    if(state.fullPage){
      const navigateHome=(event,target)=>{
        event.preventDefault();
        window.AUSTA_LISTING_DETAIL?.close?.();
        document.getElementById(target)?.scrollIntoView({block:'start'});
      };
      state.homeLinkHandler=event=>{
        if(event.target.closest?.('.austa-header-logo'))navigateHome(event,'home');
        else if(event.target.closest?.('.v351-category-nav button,#headerAccountLink,#austaHeaderAddListing,#austaHeaderCart,#austaHeaderMessages,#austaHeaderNotifications,#austaHeaderHelp,.austa-header-search'))window.AUSTA_LISTING_DETAIL?.close?.();
      };
      header.addEventListener('click',state.homeLinkHandler,true);
      const nav=document.createElement('nav');
      nav.className='austa-v456-detail-nav';
      nav.setAttribute('aria-label','A-USTA keçidləri');
      for(const [label,target] of [['Ana səhifə','home'],['Elan kateqoriyaları','austaV107ListingCategories'],['Bütün funksiyalar','austaV107FunctionsToggleWrap']]){
        const link=document.createElement('a');link.href='#'+target;link.textContent=label;
        link.addEventListener('click',event=>navigateHome(event,target));nav.append(link);
      }
      top.append(nav);
    }

    if (typeof ResizeObserver === 'function') {
      state.resizeObserver = new ResizeObserver(() => updateHeaderHeight(page, state));
      state.resizeObserver.observe(top);
    }
    updateHeaderHeight(page, state);
    moveAdIntoPage(page, state);
    if(state.fullPage){
      // Reuse the *actual* shared homepage promotion and footer. The legacy
      // #mobileApp placeholder is hidden by the homepage and is not the app art.
      const footer=document.getElementById('austaProfessionalFooter');
      const app=document.getElementById('austaMobilePromotion');
      if(footer){
        state.footer=savePosition(footer);
        body.append(footer);
        if(app&&app.parentElement!==footer){
          state.app=savePosition(app);
          footer.prepend(app);
        }
      }
    }
    return state;
  }

  function moveAdIntoPage(page, state) {
    if (state.ad) return;
    const body = page.querySelector('.austa-final-page');
    const top = page.querySelector('.austa-final-top');
    const wrap = page.querySelector('.austa-final-wrap');
    const ad = document.getElementById('austaV351TopAd');
    if (!body || !top || !wrap || !ad) return;
    state.ad = savePosition(ad);
    // Preserve the original restoration slot if the TOP ad mounts late.
    if (state.ad && state.header && state.ad.parent === top) {
      state.ad = { node: ad, parent: state.header.parent, next: state.header.node };
    }
    // V4.26.2: TOP advertisement precedes the shared header and listing content.
    body.insertBefore(ad, top);
  }

  function breadcrumb(page) {
    if (page.dataset.v426Breadcrumb) return;
    const url = new URL(window.location.href);
    const hash = new URLSearchParams(url.hash.replace(/^#/, ''));
    const id = url.searchParams.get('listing') || hash.get('listing');
    const source = url.searchParams.get('source') || hash.get('source') || 'vehicle';
    if (!id || !window.AUSTA_LISTING_DETAIL?.lookup) return;
    page.dataset.v426Breadcrumb = 'pending';

    Promise.resolve(window.AUSTA_LISTING_DETAIL.lookup(id, source)).then(result => {
      if (!page.isConnected || !enabled() || !page.querySelector('.austa-v36-heading-row')) return;
      const item = result?.listing;
      if (!item) {
        page.dataset.v426Breadcrumb = 'empty';
        return;
      }
      const details = item.details && typeof item.details === 'object' && !Array.isArray(item.details) ? item.details : {};
      const brandValue = typeof item.brand === 'string' ? item.brand : details.brand;
      const modelValue = typeof item.model === 'string' ? item.model : details.model;
      const brand = typeof brandValue === 'string' ? brandValue.trim() : '';
      const model = typeof modelValue === 'string' ? modelValue.trim() : '';
      if (!brand && !model) {
        page.dataset.v426Breadcrumb = 'empty';
        return;
      }

      const type = source === 'vehicle' ? (item.listing_type === 'rent' ? 'rent' : 'cars') : source === 'marketplace' ? item.category : source === 'service_provider' ? item.provider_type : source === 'auto_dealer' ? 'dealer' : '';
      if (typeof type !== 'string' || !type.trim()) {
        page.dataset.v426Breadcrumb = 'unavailable';
        return;
      }
      const nav = document.createElement('nav');
      nav.className = 'austa-v426-breadcrumb';
      nav.setAttribute('aria-label', 'Marka və model');
      const parts = [];
      const makeLink = (label, filters) => {
        const link = document.createElement('a');
        link.href = '#austaV151Marketplace';
        link.textContent = label;
        link.addEventListener('click', event => {
          event.preventDefault();
          const marketplace = window.AUSTA_V151_MARKETPLACE;
          if (typeof marketplace?.openCategory !== 'function') return;
          // Close the detail overlay first, then use the existing category filter route.
          window.AUSTA_LISTING_DETAIL?.close?.();
          marketplace.openCategory(type, filters);
        });
        return link;
      };
      if (brand) parts.push(makeLink(brand, { brand }));
      if (model) parts.push(makeLink(model, brand ? { brand, model } : { model }));
      parts.forEach((link, index) => {
        if (index) {
          const separator = document.createElement('span');
          separator.textContent = '·';
          separator.setAttribute('aria-hidden', 'true');
          nav.append(separator);
        }
        nav.append(link);
      });
      page.querySelector('.austa-v36-heading-row')?.before(nav);
      page.dataset.v426Breadcrumb = 'ready';
    }).catch(() => {
      if (page.isConnected) page.dataset.v426Breadcrumb = 'unavailable';
    });
  }

  function facts(page) {
    if (page.dataset.v426Facts) return;
    const title = page.querySelector('.austa-final-title');
    const host = page.querySelector('.austa-v38-title-facts');
    if (!title || !host) return;
    if(page.dataset.v429Title==='1'){host.classList.remove('austa-v426-facts');host.hidden=true;page.dataset.v426Facts='1';return;}
    const values = [...host.querySelectorAll('span')]
      .map(node => node.textContent.trim())
      .filter(Boolean);
    if (values.length) {
      const normalizedValues = values.map(value => {
        const pair=value.match(/^([^:]+):\s*(.+)$/),label=pair?.[1].trim(),text=pair?pair[2].trim():value;
        if(label&&/^Yürüş(?: \(km\))?$/i.test(label))return /^[\d\s.,]+$/.test(text)?text+' km':text;
        // Four digits in an OEM code, power or capacity are not a model year.
        if(label&&!/^(İl|Buraxılış ili)$/i.test(label))return text;
        return /^\d{4}$/.test(text)?text+' il':text;
      });
      const currentTitle = title.textContent.trim();
      const foldedTitle = currentTitle.toLocaleLowerCase('az');
      const missing = normalizedValues.filter(value => !foldedTitle.includes(value.toLocaleLowerCase('az')));
      if (missing.length) title.textContent = currentTitle + ', ' + missing.join(', ');
      host.classList.remove('austa-v426-facts');
      host.hidden = true;
    } else {
      host.classList.add('austa-v426-facts');
      host.hidden = values.length === 0;
    }
    page.dataset.v426Facts = '1';
  }

  function gallery(page) {
    const stage = page.querySelector('[data-austa-final-main-media] .austa-v147-main-stage');
    if (!stage) return;

    let backdrop = stage.querySelector('.austa-v426-backdrop');
    if (!backdrop) {
      backdrop = document.createElement('i');
      backdrop.className = 'austa-v426-backdrop';
      backdrop.setAttribute('aria-hidden', 'true');
      stage.prepend(backdrop);
    }

    const refresh = () => {
      const image = stage.querySelector('.austa-v147-main-image');
      const src = image && (image.currentSrc || image.src);
      backdrop.style.backgroundImage = src
        ? 'url("' + src.replace(/["\\]/g, '\\$&') + '")'
        : 'none';
    };

    if (!stage.dataset.v426BackdropBound) {
      stage.dataset.v426BackdropBound = '1';
      stage.addEventListener('load', refresh, true);
    }
    refresh();
  }

  function more(page) {
    for (const node of page.querySelectorAll('.austa-compact-description,.austa-final-description-text')) {
      if (node.dataset.v426 || node.textContent.trim().length < 360) continue;
      node.dataset.v426 = '1';
      node.classList.add('austa-v426-clamp');

      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'austa-v426-more';
      button.textContent = 'Davamını oxu';
      button.setAttribute('aria-expanded', 'false');
      button.addEventListener('click', () => {
        const open = node.classList.toggle('expanded');
        button.textContent = open ? 'Daha az göstər' : 'Davamını oxu';
        button.setAttribute('aria-expanded', String(open));
      });
      node.after(button);
    }
  }

  function restoreRemovedPages(records) {
    for (const record of records) {
      for (const removed of record.removedNodes) {
        if (removed.nodeType !== 1) continue;
        const pages = [];
        if (removed.matches?.(ROOT)) pages.push(removed);
        removed.querySelectorAll?.(ROOT).forEach(page => pages.push(page));
        for (const page of pages) {
          restore(active.get(page), page);
          active.delete(page);
        }
      }
    }
  }

  function scan() {
    if (suspended) return;
    for (const page of document.querySelectorAll(ROOT)) {
      if (!enabled()) {
        restore(active.get(page), page);
        active.delete(page);
        page.classList.remove('austa-v426-detail', 'austa-v426-fullpage');
        continue;
      }

      let state = active.get(page);
      if (!state) {
        state = moveShell(page);
        if (!state) continue;
        active.set(page, state);
      } else {
        // The header/ad/footer scripts can finish after the detail shell mounts.
        moveAdIntoPage(page, state);
        updateHeaderHeight(page, state);
        if(state.fullPage){
          const body=page.querySelector('.austa-final-page');
          const footer=document.getElementById('austaProfessionalFooter');
          if(body&&footer&&footer.parentNode!==body){
            if(!state.footer)state.footer=savePosition(footer);
            body.append(footer);
          }
          const app=document.getElementById('austaMobilePromotion');
          if(app&&footer&&app.parentNode!==footer){
            if(!state.app)state.app=savePosition(app);
            footer.prepend(app);
          }
        }
      }

      page.classList.add('austa-v426-detail');
      facts(page);
      breadcrumb(page);
      gallery(page);
      more(page);
      alignContact(page,state);
    }
  }

  const observer = new MutationObserver(records => {
    restoreRemovedPages(records);
    scan();
  });
  if (document.body) {
    observer.observe(document.body, { childList: true, subtree: true });
    scan();
  }

  window.addEventListener('pagehide', () => {
    suspended = true;
    for (const page of document.querySelectorAll(ROOT)) {
      restore(active.get(page), page);
      active.delete(page);
      page.classList.remove('austa-v426-detail');
    }
  });
  window.addEventListener('pageshow', () => {
    suspended = false;
    scan();
  });
})();

/* V4.26 integration end */