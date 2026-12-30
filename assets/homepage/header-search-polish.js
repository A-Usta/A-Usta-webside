/* V3.5.2 presentation adapter. Existing search, category, Auth and listing contracts stay authoritative. */
(function(){
'use strict';
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
function mount(){
 const header=document.getElementById('austaMainHeader');if(!header?.dataset.v351||header.dataset.v352)return;header.dataset.v352='1';
 const account=document.getElementById('headerAccountLink');let avatar;
 function accountLabel(){if(!account)return;const label=account.querySelector('.v352-account-label')?.textContent||account.textContent.trim()||'Hesab';if(!account.querySelector('.v352-avatar')){avatar=el('span','v352-avatar');avatar.setAttribute('aria-hidden','true');account.replaceChildren(avatar,el('span','v352-account-label',label));}else avatar=account.querySelector('.v352-avatar');}
 function fallback(){accountLabel();if(!avatar)return;avatar.replaceChildren();const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 48 48');const circle=document.createElementNS(svg.namespaceURI,'circle');circle.setAttribute('cx','24');circle.setAttribute('cy','16');circle.setAttribute('r','9');const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d','M6 46a18 18 0 0 1 36 0');svg.append(circle,path);avatar.append(svg);}
 let client=null,subscription=null,epoch=0,photo='';
 function paintPhoto(){accountLabel();if(!avatar)return;fallback();if(photo){const img=el('img');img.alt='';img.referrerPolicy='no-referrer';img.addEventListener('error',()=>{if(img.parentNode===avatar)fallback();},{once:true});img.src=photo;avatar.replaceChildren(img);}}
 async function syncAvatar(){const current=client,revision=++epoch;photo='';paintPhoto();account.dataset.profileState='loading';try{const result=await current.auth.getUser();if(current!==client||revision!==epoch)return;const user=result.error?null:result.data?.user;if(!user){account.dataset.profileState='signed-out';return;}account.dataset.profileState='signed-in';const resultProfile=await current.from('profiles').select('avatar_url').eq('id',user.id).maybeSingle();if(current!==client||revision!==epoch)return;const raw=resultProfile.error?null:resultProfile.data?.avatar_url;try{const url=new URL(raw);if(url.protocol==='https:'&&!url.username&&!url.password)photo=url.href;}catch{}paintPhoto();}catch{if(current===client&&revision===epoch){photo='';account.dataset.profileState='unavailable';paintPhoto();}}}
 function bindAvatar(){const next=window.AUSTA_SUPABASE;if(!account||!next?.auth||next===client)return;subscription?.unsubscribe();client=next;subscription=client.auth.onAuthStateChange(event=>{++epoch;photo='';paintPhoto();account.dataset.profileState=event==='SIGNED_OUT'?'signed-out':'loading';if(event!=='SIGNED_OUT')setTimeout(syncAvatar,0);})?.data?.subscription;void syncAvatar();}
 if(account){accountLabel();fallback();account.dataset.profileState='loading';new MutationObserver(()=>{if(!account.querySelector('.v352-avatar'))paintPhoto();}).observe(account,{childList:true});}
 bindAvatar();window.addEventListener('austa:language-change',()=>{paintPhoto();arrange();});
 const primary=header.querySelector('.v351-primary'),menu=header.querySelector('.v351-category-menu'),more=header.querySelector('.v351-more'),nav=header.querySelector('.v351-category-nav');
 // V3.9: keep the homepage navigation text-only, like the existing categories.
 const serviceCategories=[['insurance','Sığorta şirkətləri'],['sober_driver','Ayıq sürücü'],['leasing','Lizinq şirkətləri']];
 for(const [key,label] of serviceCategories){
  if(header.querySelector('[data-v351-category="'+key+'"]'))continue;
  if(!primary||!menu)return;
  const sample=header.querySelector('[data-v351-category]');
  const button=el('button',sample?.className||'',label);
  button.type='button';button.dataset.v351Category=key;
  button.addEventListener('click',()=>{more.open=false;window.AUSTA_V151_MARKETPLACE?.openCategory(key);});
  menu.append(button);
 }
 const entries=[...document.querySelectorAll('#austaV107ListingCategories [data-austa-v107-category]')].map(original=>header.querySelector('[data-v351-category="'+original.dataset.austaV107Category+'"]')).filter(Boolean);
 for(const [key] of serviceCategories){const b=header.querySelector('[data-v351-category="'+key+'"]');if(b&&!entries.includes(b))entries.push(b);}
 document.getElementById('austaV107ListingCategories')?.remove();
 const accessoryButton=entries.find(b=>b.dataset.v351Category==='accessories');
 if(accessoryButton){entries.splice(entries.indexOf(accessoryButton),1);accessoryButton.remove();}
 const partsButton=entries.find(b=>b.dataset.v351Category==='parts');if(partsButton)partsButton.textContent='Ehtiyat hissələri və aksesuarlar';
 const go=(key,filters={})=>{hideDropdown();more.open=false;window.AUSTA_V151_MARKETPLACE?.openCategory(key,filters);};
 const dropdown=el('div','v447-category-dropdown');dropdown.hidden=true;document.body.append(dropdown);let anchor=null,timer=0;
 function hideDropdown(){clearTimeout(timer);dropdown.hidden=true;anchor?.setAttribute('aria-expanded','false');anchor=null;}
 function delayedClose(){clearTimeout(timer);timer=setTimeout(hideDropdown,180);}
 function showDropdown(button){
  clearTimeout(timer);anchor?.setAttribute('aria-expanded','false');anchor=button;const key=button.dataset.v351Category;
  const items=[
   ['Hamısı','parts',{}],['Ehtiyat hissələri','parts',{catalog_scope:'parts'}],['Aksesuarlar','parts',{catalog_scope:'accessories'}],
   ...['Audio və video texnika','Avtokosmetika və avtokimya','GPS naviqatorlar','Siqnalizasiyalar','Videoqeydiyyatçılar','Şinlər, disklər və təkərlər','Digər'].map(v=>[v,'parts',{catalog_scope:'accessories',accessory_type:v}])
  ];
  dropdown.replaceChildren();for(const [label,target,filters] of items){const item=el('button','',label);item.type='button';item.onclick=()=>{if(target)go(target,filters);else{hideDropdown();more.open=false;void window.AUSTA_SELLER_PAGE?.openDirectory();}};dropdown.append(item);}
  dropdown.hidden=false;button.setAttribute('aria-expanded','true');const r=button.getBoundingClientRect();dropdown.style.left=Math.max(8,Math.min(r.left,innerWidth-dropdown.offsetWidth-8))+'px';dropdown.style.top=Math.min(r.bottom,innerHeight-80)+'px';dropdown.style.top=Math.max(8,Math.min(r.bottom,innerHeight-dropdown.offsetHeight-8))+'px';
 }
 dropdown.addEventListener('pointerenter',()=>clearTimeout(timer));dropdown.addEventListener('pointerleave',delayedClose);
 const directoryCategories=new Set(['dealer','service','leasing','insurance']);
 for(const b of entries){
  const key=b.dataset.v351Category;
  if(key==='parts'){
   b.setAttribute('aria-haspopup','true');b.setAttribute('aria-expanded','false');
   b.addEventListener('pointerenter',()=>{if(matchMedia('(hover:hover)').matches)showDropdown(b);});
   b.addEventListener('pointerleave',delayedClose);
   b.addEventListener('keydown',e=>{if(e.key==='ArrowDown'){e.preventDefault();showDropdown(b);dropdown.querySelector('button')?.focus();}});
  }else b.addEventListener('pointerenter',hideDropdown);
  b.addEventListener('click',e=>{
   if(key==='parts'||directoryCategories.has(key)){
    e.preventDefault();e.stopImmediatePropagation();
    if(directoryCategories.has(key)){hideDropdown();more.open=false;void window.AUSTA_SELLER_PAGE?.openDirectory(key);}
    else if(matchMedia('(hover:hover)').matches)go('parts');else showDropdown(b);
   }
  },true);
 }
 more.querySelector('summary')?.addEventListener('click',e=>{if(matchMedia('(hover:hover)').matches){e.preventDefault();more.open=true;}});
 more.addEventListener('pointerenter',()=>{if(matchMedia('(hover:hover)').matches)more.open=true;});
 more.addEventListener('pointerleave',()=>{if(matchMedia('(hover:hover)').matches&&!dropdown.matches(':hover'))setTimeout(()=>{if(!more.matches(':hover')&&dropdown.hidden)more.open=false;},250);});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!dropdown.hidden){e.preventDefault();const b=anchor;hideDropdown();b?.focus();}});
 document.addEventListener('click',e=>{if(!dropdown.contains(e.target)&&!anchor?.contains(e.target))hideDropdown();});
 window.addEventListener('resize',hideDropdown);

 const categoryOrder=['cars','dealer','service','rent'],categoryRank=new Map(categoryOrder.map((key,index)=>[key,index]));entries.sort((a,b)=>(categoryRank.get(a.dataset.v351Category)??categoryOrder.length)-(categoryRank.get(b.dataset.v351Category)??categoryOrder.length));
 let frame=0;
 function arrange(){const place=document.getElementById('locationPicker'),support=header.querySelector('.v351-support'),tools=header.querySelector('.v351-tools');if(place){const parent=innerWidth<=650?support:tools;if(place.parentNode!==parent){if(parent===tools)parent.prepend(place);else parent.append(place);}}if(!nav)return;const focused=document.activeElement;more.open=false;primary.hidden=false;for(const b of entries)primary.append(b);more.hidden=false;more.querySelector('summary').textContent=innerWidth<=720?'Kateqoriyalar':'Digər kateqoriyalar';const prioritized=entries.filter(b=>!['water','bus'].includes(b.dataset.v351Category)),waterAndBus=entries.filter(b=>['water','bus'].includes(b.dataset.v351Category));const available=nav.clientWidth,gap=parseFloat(getComputedStyle(primary).gap)||0;const widths=prioritized.map(b=>b.getBoundingClientRect().width);let count=0,total=0;const reserved=more.getBoundingClientRect().width+10;if(innerWidth>720){for(const width of widths){const next=total+width+(count?gap:0);if(next>available-reserved)break;total=next;count++;}}prioritized.forEach((b,i)=>(i<count?primary:menu).append(b));waterAndBus.forEach(b=>menu.append(b));primary.hidden=count===0;more.hidden=count===entries.length;more.querySelector('summary').textContent=count?'Digər kateqoriyalar':'Kateqoriyalar';if(entries.includes(focused)&&menu.contains(focused))more.querySelector('summary').focus({preventScroll:true});}
 const queue=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(arrange);};const navObserver=new ResizeObserver(queue);if(nav)navObserver.observe(nav);window.addEventListener('resize',queue);document.fonts?.ready.then(queue);queue();
 // The approved TOP campaign uses the preserved source MP4.
 const campaigns=window.AUSTA_CATEGORY_CAMPAIGNS;
 if(campaigns){
  // Use the approved static WEBP as the TOP creative; campaign rotation remains managed by category-campaigns.js.
  campaigns.setCampaigns('marketplace_top',[
   {id:'austa-usa-order',active:true,headline:'A-USTA',accessibilityLabel:'A-USTA: ABŞ-dən avtomobil sifarişi. Tezliklə A-USTA-da!',mediaType:'image',mediaUrl:'assets/homepage/austa-top-static-banner.webp',priority:10}
  ]);
  for(const slot of ['marketplace_left','marketplace_right'])campaigns.setCampaigns(slot,[{id:'v352-reserved-'+slot,active:true,headline:'Reklam sahəsi',description:'Təsdiqlənmiş reklam bannerləri burada göstəriləcək.'}]);
 }
 function ads(){
  for(const host of document.querySelectorAll('.v351-ad-host')){
   for(const b of host.querySelectorAll('[data-ad-control="previous"],[data-ad-control="next"]'))b.remove();
   if(host.id!=='austaV351TopAd')continue;
   const image=host.querySelector('.aca-slot[data-campaign-id="austa-usa-order"] .aca-media > img');
   if(!image)continue;
   const desired='assets/homepage/austa-top-static-banner.webp';
   if(image.getAttribute('src')!==desired)image.src=desired;
   image.alt='A-USTA — ABŞ-dən avtomobil sifarişi. Tezliklə A-USTA-da!';
  }
 }
 const adObserver=new MutationObserver(ads);for(const host of document.querySelectorAll('.v351-ad-host'))adObserver.observe(host,{subtree:true,childList:true});ads();
 const box=document.getElementById('austaHomeSearch'),form=box?.querySelector('form');
 if(form&&!box.querySelector('.austa-v460-filter-toggle')){
  const toggle=el('button','austa-v460-filter-toggle','Filtrləri aç');toggle.type='button';toggle.setAttribute('aria-expanded','false');form.id=form.id||'austa-v460-home-search-form';toggle.setAttribute('aria-controls',form.id);box.insertBefore(toggle,form);
  toggle.addEventListener('click',()=>{const open=toggle.getAttribute('aria-expanded')!=='true';toggle.setAttribute('aria-expanded',String(open));toggle.textContent=open?'Filtrləri bağla':'Filtrləri aç';box.classList.toggle('austa-v460-filter-open',open);});
 }
 if(form&&!form.querySelector('.v352-advanced')){
  const details=el('details','v352-advanced'),summary=el('summary','','Əlavə texniki filtrlər'),grid=el('div','v352-filter-grid');details.append(summary,grid);details.hidden=true;
  const quickGrid=form.querySelector('.v34-search-grid'),actions=form.querySelector('.v34-search-actions');
  // Keep one More filters control in the action row; the older technical fields share its open/closed state.
  quickGrid.after(actions,details);
  const more=actions.querySelector('.v494-more-filters');more?.addEventListener('click',()=>{details.hidden=!details.hidden;details.open=!details.hidden;});
  const technical=key=>window.AUSTA_VEHICLE_TECHNICAL?.fields.find(f=>f[0]===key)?.[3]||[];
  const fields=[['district','Rayon'],['fuel_type','Yanacaq növü',technical('fuel_type')],['transmission','Sürətlər qutusu',technical('transmission')],['engine_volume','Mühərrik həcmi (L)','range'],['mileage','Yürüş (km)','integer'],['color','Rəng']];
  for(const [key,title,kind]of fields){const group=el('div','v352-filter');if(kind==='range'||kind==='integer'){const fieldset=el('fieldset');fieldset.append(el('legend','',title));for(const [side,label]of [['min','Minimum'],['max','Maksimum']]){const wrap=el('label','',label),input=el('input');input.setAttribute('aria-label',title+' '+label);input.type='number';input.name=key+'_'+side;input.min='0';input.step=kind==='integer'?'1':'any';input.placeholder=label;wrap.append(input);fieldset.append(wrap);}group.append(fieldset);}else{const label=el('label','',title),input=el(Array.isArray(kind)?'select':'input');input.name=key;if(Array.isArray(kind)){input.append(new Option('Hamısı',''));for(const value of kind){const [v,t]=Array.isArray(value)?value:[value,value];input.append(new Option(t,v));}}else{input.type='text';input.maxLength=150;input.placeholder=title;}label.append(input);group.append(label);}grid.append(group);}
  form.addEventListener('reset',()=>{details.open=false;details.hidden=true;});form.querySelector('.v34-search-actions p')?.remove();
 }
 function listingEntry(){const overlay=document.getElementById('austaV153COverlay'),select=overlay?.querySelector('#austaV153CCategory');if(!select||select.disabled)return;const dealers=[...select.querySelectorAll('option[value="dealer"]')];for(const duplicate of dealers.slice(1))duplicate.remove();if(overlay.dataset.v352)return;overlay.dataset.v352='1';const productOptions=[...select.options].filter(o=>['parts','accessories'].includes(o.value));if(productOptions.length===2){const group=el('optgroup');group.label='Ehtiyat hissələri və aksesuarlar';productOptions[0].before(group);group.append(...productOptions);}const note=el('p','v352-listing-help','Elanınıza uyğun kateqoriyanı seçin. Seçiminizə aid mövcud forma aşağıda açılacaq.');note.id='v352ListingHelp';select.before(note);select.setAttribute('aria-describedby',note.id);}
 const observer=new MutationObserver(()=>{bindAvatar();listingEntry();});observer.observe(document.body,{childList:true,subtree:true});listingEntry();
 window.addEventListener('pagehide',()=>{++epoch;subscription?.unsubscribe();subscription=null;client=null;photo='';paintPhoto();adObserver.disconnect();observer.disconnect();navObserver.disconnect();cancelAnimationFrame(frame);});
 window.addEventListener('pageshow',event=>{if(event.persisted){if(nav)navObserver.observe(nav);for(const host of document.querySelectorAll('.v351-ad-host'))adObserver.observe(host,{subtree:true,childList:true});observer.observe(document.body,{childList:true,subtree:true});bindAvatar();queue();}});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();

/* V4.21: one global search, using the current service routes and public listing RPC. */
(function(){
'use strict';
const norm=value=>String(value||'').normalize('NFKC').toLocaleLowerCase('az-AZ').replace(/[ə]/g,'e').replace(/[ı]/g,'i').replace(/[ö]/g,'o').replace(/[ü]/g,'u').replace(/[ş]/g,'s').replace(/[ç]/g,'c').replace(/[ğ]/g,'g').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
let generation=0;
function openVehicleSearch(brand,model){
 const form=document.getElementById('austaHomeSearch');
 const brandField=form?.querySelector('[name="brand"]'),modelField=form?.querySelector('[name="model"]');
 if(!form||!brandField){window.AUSTA_V151_MARKETPLACE?.openCategory('cars');return;}
 const choose=(field,value)=>{if(!field||!value)return false;const option=[...field.options].find(item=>norm(item.value)===norm(value)||norm(item.textContent)===norm(value));if(!option)return false;field.value=option.value;field.dispatchEvent(new Event('input',{bubbles:true}));field.dispatchEvent(new Event('change',{bubbles:true}));return true;};
 if(!choose(brandField,brand)){window.AUSTA_V151_MARKETPLACE?.openCategory('cars');return;}
 if(model&&!choose(modelField,model)){window.AUSTA_V151_MARKETPLACE?.openCategory('cars');return;}
 form.scrollIntoView({behavior:'smooth',block:'center'});form.requestSubmit?.();
}
function run(remote){
 const input=document.getElementById('globalSearch'),panel=document.getElementById('austaSearchPanel');
 if(!input||!panel)return;
 const query=input.value.trim(),key=norm(query),revision=++generation;panel.replaceChildren();
 if(!key){panel.classList.remove('open');return;}
 panel.classList.add('open');
 const add=(title,subtitle,action)=>{const button=document.createElement('button'),small=document.createElement('small');button.type='button';button.className='austa-search-result';button.textContent=title;small.textContent=subtitle;button.append(small);button.onclick=()=>{++generation;panel.classList.remove('open');action();};panel.append(button);};
 const services=[
  ['Usta çağır','usta mexanik servis təmir',()=>document.getElementById('v34MechanicEntry')?.click()],
  ['Evakuator','evakuator daşıma',()=>document.querySelector('#austaTopUrgentV24 [data-v22-top-title*="Evakuator"]')?.click()],
  ['Yükdaşıma','yük daşıma logistika',()=>document.querySelector('#austaTopUrgentV24 [data-v22-top-title*="Yük"]')?.click()],
  ['Yaxın xidmətlər','yaxın məntəqələr xəritə stansiyalar şirkətlər',()=>document.getElementById('austaMapEntry')?.click()],
  ['Elektrik doldurma','elektrik şarj stansiya rezervasiya ev',()=>document.querySelector('#austaTopUrgentV24 [data-austa-charging-open]')?.click()],
  ['Avtomobilinizdəki problemi axtarın','diaqnostika problem carcarekiosk',()=>document.querySelector('.austa-carcarekiosk-link')?.click()]
 ];
 const protectedApi=window.AUSTA_V55_PROTECTED,legacyApi=window.AUSTA_V54;
 for(const name of new Set([...(protectedApi?.categories||[]),...(legacyApi?.categories||[])])){
  if(services.some(([label])=>norm(label)===norm(name)))continue;
  services.push([name,name,()=>protectedApi?.categories.includes(name)?protectedApi.openProtected(name):legacyApi?.openService(name)]);
 }
 for(const [title,aliases,action] of services.filter(([title,aliases])=>norm(title+' '+aliases).includes(key)))add(title,'Xidmət',action);
 for(const button of document.querySelectorAll('[data-v351-category]'))if(norm(button.textContent).includes(key))add(button.textContent.trim(),'Elan kateqoriyası',()=>window.AUSTA_V151_MARKETPLACE?.openCategory(button.dataset.v351Category));
 const catalog=window.AUSTA_VEHICLE_CATALOG;
 if(catalog){
  const matches=[];
  for(const brand of catalog.brands||[]){
   if(norm(brand).includes(key))matches.push({brand,model:''});
   for(const model of catalog.models?.[brand]||[])if(norm(model).includes(key))matches.push({brand,model});
  }
  for(const match of matches.slice(0,8))add(match.model?`${match.brand} ${match.model}`:match.brand,match.model?'Avtomobil markası və modeli':'Avtomobil markası',()=>openVehicleSearch(match.brand,match.model));
 }
 if(!remote){if(!panel.children.length){const hint=document.createElement('div');hint.className='austa-search-result';hint.setAttribute('role','status');hint.textContent='Nəticələri görmək üçün Enter düyməsini basın.';panel.append(hint);}return;}
 const status=document.createElement('div');status.className='austa-search-result';status.setAttribute('role','status');status.textContent='Elanlar axtarılır…';panel.append(status);
 (async()=>{try{
  const client=window.AUSTA_SUPABASE;if(!client?.rpc)throw Error('Bağlantı yoxdur');
  const {data,error}=await client.rpc('austa_public_listing_page',{p_category:null,p_after_bucket:null,p_after_at:null,p_after_source:null,p_after_id:null,p_page_size:20,p_search:query,p_filters:{},p_price_field:'price',p_price_bounds:{},p_promotions_only:false});
  if(revision!==generation)return;if(error)throw error;status.remove();
  for(const row of (data||[]).slice(0,20)){const item=row.payload||{},title=item.title||item.dealer_name||item.name||[item.brand,item.model,item.year].filter(Boolean).join(' ')||'Elan',kind=['service_provider','service_provider_listings','auto_dealer','auto_dealer_listings'].includes(row.source)||['service','usta','dealer','leasing','insurance','sober_driver'].includes(row.category)?'Xidmət və ya şirkət':'Elan';add(title,kind,()=>window.AUSTA_LISTING_DETAIL?.open(row.id,row.source,row.category));}
  if(!panel.children.length){status.textContent='Nəticə tapılmadı.';panel.append(status);}
 }catch{if(revision===generation)status.textContent='Elan axtarışı hazırda əlçatan deyil. Yenidən cəhd edin.';}})();
}
function intercept(event){
 const input=document.getElementById('globalSearch');
 if((event.type==='click'&&event.target.closest?.('#globalSearchBtn'))||(event.type==='keydown'&&event.target===input&&event.key==='Enter')||(event.type==='input'&&event.target===input)||(event.type==='focus'&&event.target===input)){
  event.preventDefault();event.stopImmediatePropagation();run(event.type==='click'||event.type==='keydown');
 }else if(event.type==='click'&&!event.target.closest?.('.austa-header-search')){++generation;document.getElementById('austaSearchPanel')?.classList.remove('open');}
}
for(const name of ['click','keydown','input','focus'])window.addEventListener(name,intercept,true);
})();
