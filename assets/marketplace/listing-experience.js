/* V3.5.4: presentation only. Existing selects, field nodes, media and Save own all data. */
/* V3.5.4: presentation only. Existing selects, field nodes, media and Save own all data. */
(function(){
'use strict';
if(window.AUSTA_LISTING_EXPERIENCE)return;
const categoryLabels={cars:'Avtomobillər',dealer:'Avtosalon',service:'Avtoservislər',rent:'Rent a Car',parts:'Ehtiyat hissələri',accessories:'Aksesuarlar',moto:'Moto',special:'Xüsusi texnika',bus:'Avtobuslar',water:'Su nəqliyyatı',caravan:'Karavan',trailer:'Qoşqular',plate:'Avtomobil nömrələri',usta:'Ustalar',leasing:'Lizinq',insurance:'Sığorta',sober_driver:'Ayıq sürücü'};
const titles={basic:'Əsas məlumatlar',technical:'Kateqoriyaya uyğun xüsusiyyətlər',price:'Qiymət və satış şərtləri',media:'Şəkillər və video',contact:'Əlaqə məlumatları',description:'Elanın təsviri',publication:'Elanın yerləşdirilməsi'};
const sectionTitles={basic:'Əsas məlumatlar',technical:'Texniki xüsusiyyətlər',price:'Qiymət və satış şərtləri',media:'Şəkillər və video',contact:'Əlaqə və yerləşmə',description:'Elanın təsviri'};
const basic=new Set(['brand','model','year','part_name','accessory_name','service_name','company_name','tax_id','legal_name','website','dealer_name','plate_number','special_type','water_type','trailer_type','moto_type','caravan_type']);
const pricing=new Set(['price','daily_price','deposit','currency','barter_available','credit_available','has_credit','sale_rent','rental_type']);
const description=new Set(['description','about']);
// Presentation hints mirror the existing controller; no new validation gate.
const required={cars:['phone','brand','model','year','price'],rent:['phone','brand','model','year','daily_price'],parts:['phone','part_name','price'],accessories:['phone','accessory_name','price'],moto:['phone','price'],special:['phone','special_type','price'],bus:['phone','price'],water:['phone','water_type','price'],caravan:['phone','price'],trailer:['phone','trailer_type','price'],plate:['phone','plate_number','price'],service:['phone','service_name','specialty'],usta:['phone','name','specialty'],dealer:['dealer_name','phone','region','address'],leasing:['phone','company_name','city','service_area'],insurance:['phone','company_name','city','service_area'],sober_driver:['phone','company_name','city','service_area']};
const contact=new Set(['name','phone','email','city','service_area','region_address','message_contact','region','district','address','contact_name','working_hours']);
let active=null,scheduled=false,pendingAccess=null,authClient=null,authSubscription=null,gate=null,gateLaunchRevision=0;
function node(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
function button(text,run,cls){const b=node('button',text,cls);b.type='button';b.addEventListener('click',run);return b;}
function categoryButton(run){const b=node('div',undefined,'v354-category');b.setAttribute('role','button');b.tabIndex=0;b.addEventListener('click',run);b.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();b.click();}});return b;}
function label(text){return text.replace(/^[^\p{L}\p{N}]+/u,'').trim();}
function prepareVisualShell(overlay){
 if(!overlay)return false;
 const modal=overlay.querySelector('#austaV153CModal'),body=overlay.querySelector('.austa-v153c-body'),select=overlay.querySelector('#austaV153CCategory');
 if(!modal||!body||!select)return false;
 if(overlay.dataset.v354Shell==='1')return true;
 overlay.dataset.v354='';overlay.dataset.v354Shell='1';
 modal.setAttribute('aria-labelledby','v354Title');
 const title=modal.querySelector('h2');title.id='v354Title';title.textContent='Yeni elan';
 const intro=node('p','Kateqoriyanı seçin, məlumatları əlavə edin və elanı ön baxışda yoxlayın.','v354-intro');
 const grid=node('div',undefined,'v354-categories');grid.setAttribute('aria-label','Elan kateqoriyasını seçin');
 const registry=window.AUSTA_V153C?.categories;
 const options=[...select.options].filter(option=>registry?Object.hasOwn(registry,option.value):option.value).filter((option,index,all)=>option.value&& (option.value!=='dealer'||all.findIndex(candidate=>candidate.value==='dealer')===index)).sort((a,b)=>Object.keys(categoryLabels).indexOf(a.value)-Object.keys(categoryLabels).indexOf(b.value));
 for(const option of options){const card=node('div',undefined,'v354-category');card.dataset.v354Category=option.value;card.setAttribute('role','button');card.setAttribute('aria-disabled','true');card.tabIndex=-1;card.append(node('strong',categoryLabels[option.value]||label(option.textContent)));grid.append(card);}
 body.prepend(intro,grid);
 select.hidden=true;body.querySelector('.austa-v153c-category-label')?.setAttribute('hidden','');
 overlay.querySelector('#austaV153CFields').hidden=true;overlay.querySelector('.austa-v153c-note').hidden=true;overlay.querySelector('#austaV153CStatus').hidden=true;overlay.querySelector('.austa-v153c-actions').hidden=true;
 return true;
}
window.AUSTA_LISTING_EXPERIENCE=Object.freeze({version:'3.5.4',prepare:prepareVisualShell});
function topLayer(){return document.querySelector('dialog[open]');}
function queue(){if(!scheduled){scheduled=true;queueMicrotask(()=>{scheduled=false;sync();});}}
function closeGate(){if(gate){if(gate.open)gate.close();gate.remove();gate=null;}}
function safeMessage(value){const text=String(value||'').trim();if(!text)return 'Elan yerləşdirilmədi. Məlumatları yoxlayıb yenidən cəhd edin.';return /SQLSTATE|PGRST\d|JWT|Bearer\s|service.?role|secret|stack trace|permission denied|\.from\(|\.rpc\(/i.test(text)?'Elan yerləşdirilmədi. Məlumatlarınız saxlanılıb. Sahələri və bağlantını yoxlayıb yenidən cəhd edin.':text;}
function showGate(overlay){
 if(!overlay?.isConnected)return;
 pendingAccess=overlay;overlay.hidden=true;
 if(gate?.isConnected)return;
 gate=node('dialog');gate.className='austa-listing-auth-gate';gate.setAttribute('aria-labelledby','austa-listing-auth-title');gate.setAttribute('aria-describedby','austa-listing-auth-copy');
 const card=node('section');card.className='austa-listing-auth-card';
 const brand=node('img');brand.className='austa-listing-auth-mark';brand.src='mobile/assets/icon.png';brand.alt='A-USTA loqosu';card.append(brand,node('h2','Elan yerləşdirmək üçün hesabınıza daxil olun','austa-listing-auth-title'),node('p','Elan məlumatlarınızı təhlükəsiz saxlamaq və idarə etmək üçün giriş edin və ya hesab yaradın.','austa-listing-auth-copy'));
 const actions=node('div');actions.className='austa-listing-auth-actions';
 const login=button('Daxil ol',()=>launchAuth('login'),'austa-listing-auth-primary');
 const register=button('Qeydiyyatdan keç',()=>launchAuth('register'));
 const cancel=button('Geri qayıt',()=>{const held=pendingAccess;pendingAccess=null;closeGate();held?.remove();});
 actions.append(login,register,cancel);card.append(actions);gate.append(card);document.body.append(gate);
 gate.addEventListener('cancel',event=>{event.preventDefault();const held=pendingAccess;pendingAccess=null;closeGate();held?.remove();});
 gate.showModal?.();if(!gate.open)gate.setAttribute('open','');login.focus?.();
}
function launchAuth(mode){
 const revision=++gateLaunchRevision,header=document.getElementById('headerAccountLink');
 closeGate();header?.click();
 let attempts=0;
 const open=()=>{
  if(revision!==gateLaunchRevision||!pendingAccess)return;
  const account=document.getElementById('austaAccountModal');
  const login=[...(account?.querySelectorAll('[data-action="login"]')||[])].find(item=>!item.closest('[hidden]')&&item.getClientRects().length);
  if(login&&window.AUSTA_ACCOUNT_FEEDBACK?.openAuth){window.AUSTA_ACCOUNT_FEEDBACK.openAuth({mode});return;}
  if(attempts++<40)setTimeout(open,50);
  else if(pendingAccess){showGate(pendingAccess);const status=pendingAccess.querySelector('#austaV153CStatus');if(status){status.textContent='Giriş pəncərəsi açıla bilmədi. Hesab düyməsindən yenidən cəhd edin.';status.classList.add('error');}}
 };
 setTimeout(open,0);
}
async function verifiedUser(client){try{if(!client?.auth?.getUser)return null;const result=await client.auth.getUser();return result.error?null:result.data?.user?.id?result.data.user:null;}catch{return null;}}
async function resumePending(){const overlay=pendingAccess;if(!overlay?.isConnected)return;const client=window.AUSTA_SUPABASE,user=await verifiedUser(client);if(overlay!==pendingAccess||!user)return;pendingAccess=null;closeGate();overlay.hidden=false;overlay.dataset.austaAuthPassed='true';document.querySelector('#austaAccountModal .austa-v39-close')?.click();queue();}
function bindAuth(){const next=window.AUSTA_SUPABASE;if(next===authClient)return;authSubscription?.unsubscribe?.();authClient=next;authSubscription=next?.auth?.onAuthStateChange?.((event,session)=>{if(event==='SIGNED_IN'&&session?.user)void resumePending();else if(event==='SIGNED_OUT'&&active){const overlay=active.overlay;cleanup(active);active=null;delete overlay.dataset.austaAuthPassed;showGate(overlay);}})?.data?.subscription;}
function protectErrorStatus(status){const value=status.textContent||'';if(!value.trim())return;const safe=safeMessage(value);if(safe!==value){status.textContent=safe;status.setAttribute('role','alert');status.classList.add('error');}}
function focusInvalidField(s){const field=[...s.fields.querySelectorAll('input,select,textarea')].find(input=>!input.disabled&&(input.getAttribute('aria-invalid')==='true'||!input.checkValidity()));if(!field)return;field.setAttribute('aria-invalid','true');field.focus({preventScroll:true});field.scrollIntoView?.({block:'center'}); }
function cleanup(s){s.observer.disconnect();s.statusObserver?.disconnect();s.selectObserver?.disconnect();s.previewObserver?.disconnect();document.removeEventListener('keydown',s.keys,true);document.removeEventListener('change',s.fileChange,true);s.mediaBox?.removeEventListener('dragover',s.dragOver);s.mediaBox?.removeEventListener('dragleave',s.dragLeave);s.mediaBox?.removeEventListener('drop',s.dropFiles);s.confirmBox?.remove();if(window.alert===s.alertProxy)window.alert=s.originalAlert;for(const [n,inert]of s.background)if(n.isConnected)n.inert=inert;document.body.style.overflow=s.overflow;if(!topLayer())s.focus?.focus?.();}
function applyCategory(s,option){if(option.value==='dealer')option=[...s.select.options].find(o=>o.value==='cars')||option;const changing=s.select.value!==option.value;s.confirmBox?.remove();s.confirmBox=null;s.picker=false;s.step='basic';if(changing)s.dirty=false;if(changing){s.select.value=option.value;s.select.dispatchEvent(new Event('change',{bubbles:true}));}decorate(s);paint(s);s.heading.focus();}
function resetNewListing(s){if(s.select.disabled)return;if(!window.confirm('Yeni elan formasındakı daxil edilmiş məlumatlar silinəcək. Davam edilsin?'))return;for(const field of s.fields.querySelectorAll('input,select,textarea')){if(field.type==='file'){s.setFiles?.(field,[]);continue;}if(field.type==='checkbox'||field.type==='radio')field.checked=field.defaultChecked;else if(field.tagName==='SELECT'){field.selectedIndex=[...field.options].findIndex(option=>option.defaultSelected);if(field.selectedIndex<0)field.selectedIndex=0;}else field.value=field.defaultValue;field.removeAttribute('aria-invalid');const hint=field.parentElement?.querySelector('.v354-field-error');if(hint){hint.hidden=true;hint.textContent='';}field.dispatchEvent(new Event('input',{bubbles:true}));field.dispatchEvent(new Event('change',{bubbles:true}));}s.dirty=false;s.completedQuestions=new WeakSet();s.step='basic';s.picker=true;s.confirmBox?.remove();s.confirmBox=null;const status=s.overlay.querySelector('#austaV153CStatus');status.replaceChildren();status.classList.remove('error');status.setAttribute('role','status');status.setAttribute('aria-live','polite');delete s.overlay.dataset.v354Error;paint(s);s.grid.querySelector('[role=button]')?.focus();}
function confirmCategoryReset(s,option){
 s.confirmBox?.remove();const box=node('section');box.className='v354-category-confirm';box.setAttribute('role','alertdialog');box.setAttribute('aria-label','Kateqoriyanı dəyişmək');
 box.append(node('strong','Formadakı məlumatlar silinə bilər.'));box.append(node('p','Kateqoriyanı dəyişdikdə hazırkı formanın daxil edilmiş məlumatları sıfırlanacaq. Davam edilsin?'));
 const actions=node('div');actions.className='v354-category-confirm-actions';const cancel=button('Qaldığım kateqoriyada qal',()=>{box.remove();s.confirmBox=null;s.grid.querySelector('[data-v354-category="'+option.value+'"]')?.focus();});const proceed=button('Kateqoriyanı dəyiş',()=>applyCategory(s,option),'v354-primary');actions.append(cancel,proceed);box.append(actions);s.confirmBox=box;s.body.insertBefore(box,s.nav);cancel.focus();
}
function mediaInputs(s){
 const images=s.overlay.querySelector('#austaV153DImages'),videos=s.overlay.querySelector('#austaV153DVideo');
 if(!images||s.fileChange)return;
 s.fileLists=new WeakMap();s.replaceFileList=new WeakSet();s.fileLists.set(images,[]);if(videos)s.fileLists.set(videos,[]);
 images.multiple=true;
 let count=s.overlay.querySelector('#austaV153DImagesCount');
 if(!count){count=node('p','0 şəkil seçilib','v354-image-count');count.id='austaV153DImagesCount';count.setAttribute('aria-live','polite');images.closest('.austa-v153d-media-field')?.append(count);}
 let hint=s.overlay.querySelector('#austaV153DImagesHint');
 if(!hint){hint=node('small','Bir dəfəyə bir neçə şəkil seçin; növbəti seçimlər əvvəlkiləri saxlayır.','v354-image-hint');hint.id='austaV153DImagesHint';images.closest('.austa-v153d-media-field')?.append(hint);}
 const updateCount=()=>{const total=images.files?.length||0;count.textContent=`${total} şəkil seçilib`;count.dataset.count=String(total);};
 images.dataset.v354SelectionBound='true';const signature=file=>[file.name,file.size,file.lastModified,file.type].join('\u0000');
 const setFiles=(input,list)=>{try{const transfer=new DataTransfer();list.forEach(file=>transfer.items.add(file));input.files=transfer.files;s.fileLists.set(input,[...list]);s.replaceFileList.add(input);input.dispatchEvent(new Event('change',{bubbles:true}));return true;}catch{return false;}};
 s.fileChange=event=>{
  const input=event.target;if(input!==images&&input!==videos||s.select.disabled)return;
  const incoming=[...(input.files||[])];if(s.replaceFileList.has(input)){s.replaceFileList.delete(input);s.fileLists.set(input,incoming);if(input===images)updateCount();return;}
  if(input===videos){s.fileLists.set(input,incoming);return;}
  const old=s.fileLists.get(input)||[],seen=new Set(old.map(signature)),merged=[...old];for(const file of incoming)if(!seen.has(signature(file))){seen.add(signature(file));merged.push(file);}
  if(merged.length!==incoming.length||merged.some((file,index)=>file!==incoming[index])){
   if(!setFiles(input,merged))safelySetStatus(s.overlay.querySelector('#austaV153CStatus'),'Bu brauzer fayl seçimini birləşdirə bilmədi. Şəkilləri yenidən seçin.');
  }else s.fileLists.set(input,merged);
  updateCount();
 };
 s.setFiles=setFiles;s.fileLists.set(images,[...(images.files||[])]);if(videos)s.fileLists.set(videos,[...(videos.files||[])]);updateCount();
 document.addEventListener('change',s.fileChange,true);
 s.preview=s.overlay.querySelector('#austaV153DPreview');if(s.preview){s.previewObserver=new MutationObserver(()=>decoratePreview(s));s.previewObserver.observe(s.preview,{childList:true});decoratePreview(s);}
 s.mediaBox=s.overlay.querySelector('#austaV153CMediaBox');if(!s.mediaBox)return;
 s.dragOver=event=>{if(s.select.disabled)return;event.preventDefault();s.mediaBox.dataset.dragover='true';};
 s.dragLeave=event=>{if(!s.mediaBox.contains(event.relatedTarget))delete s.mediaBox.dataset.dragover;};
 s.dropFiles=event=>{if(s.select.disabled)return;event.preventDefault();delete s.mediaBox.dataset.dragover;const dropped=[...(event.dataTransfer?.files||[])],imageFiles=dropped.filter(file=>file.type.startsWith('image/')),videoFiles=dropped.filter(file=>file.type.startsWith('video/'));
  if(dropped.length!==imageFiles.length+videoFiles.length){safelySetStatus(s.overlay.querySelector('#austaV153CStatus'),'Yalnız uyğun şəkil və video fayllarını əlavə edin.');return;}
  if(videoFiles.length>1||videoFiles.length&&videos?.files?.length){safelySetStatus(s.overlay.querySelector('#austaV153CStatus'),'Bu kateqoriyada bir video seçin; mövcud videonu əvvəl silin.');return;}
  const combined=new Map([...(s.fileLists.get(images)||[]),...imageFiles].map(file=>[signature(file),file]));
  if(imageFiles.length&&!setFiles(images,[...combined.values()])){safelySetStatus(s.overlay.querySelector('#austaV153CStatus'),'Şəkilləri əlavə etmək mümkün olmadı. Faylları yenidən seçin.');return;}
  if(videoFiles.length&&videos&&!setFiles(videos,videoFiles))safelySetStatus(s.overlay.querySelector('#austaV153CStatus'),'Videonu əlavə etmək mümkün olmadı. Faylı yenidən seçin.');
 };
 s.mediaBox.addEventListener('dragover',s.dragOver);s.mediaBox.addEventListener('dragleave',s.dragLeave);s.mediaBox.addEventListener('drop',s.dropFiles);

}
function decoratePreview(s){
 if(!s.preview||s.select.disabled)return;
 const images=s.overlay.querySelector('#austaV153DImages'),videos=s.overlay.querySelector('#austaV153DVideo');if(!images)return;
 const nodes=[...s.preview.querySelectorAll('.austa-v153d-preview-item')],imageFiles=[...(images.files||[])],videoFiles=[...(videos?.files||[])];
 nodes.forEach((card,index)=>{
  if(card.dataset.v354Controls)return;card.dataset.v354Controls='true';const isImage=index<imageFiles.length,mediaIndex=isImage?index:index-imageFiles.length,file=isImage?imageFiles[mediaIndex]:videoFiles[mediaIndex];
  const caption=node('span',file?.name|| (isImage?'Şəkil':'Video'),'v354-media-file-name');card.append(caption);
  const controls=node('div');controls.className='v354-media-actions';
  const remove=button('Sil',()=>{const input=isImage?images:videos,list=[...(input.files||[])];list.splice(mediaIndex,1);s.setFiles(input,list);},'v354-media-action');controls.append(remove);
  if(isImage){const primary=button(mediaIndex===0?'Əsas şəkil':'Əsas et',()=>{const list=[...(images.files||[])];const [fileToMove]=list.splice(mediaIndex,1);list.unshift(fileToMove);s.setFiles(images,list);},'v354-media-action');primary.disabled=mediaIndex===0;controls.append(primary);
   for(const [delta,labelText] of [[-1,'←'],[1,'→']]){const target=mediaIndex+delta,move=button(labelText,()=>{const list=[...(images.files||[])];[list[mediaIndex],list[target]]=[list[target],list[mediaIndex]];s.setFiles(images,list);},'v354-media-action');move.setAttribute('aria-label',delta<0?'Şəkli əvvəl çək':'Şəkli sonraya çək');move.disabled=target<0||target>=imageFiles.length;controls.append(move);}}
  card.append(controls);
 });
}
function sync(){
 bindAuth();
 const overlay=document.getElementById('austaV153COverlay');
 if(active&&active.overlay!==overlay){if(topLayer())return;cleanup(active);active=null;}
 if(!overlay||active)return;
 prepareVisualShell(overlay);
 if(overlay.dataset.austaAuthPassed!=='true'){
  if(overlay.dataset.austaAuthCheck==='pending')return;
  overlay.hidden=true;
  overlay.dataset.austaAuthCheck='pending';
  void verifiedUser(window.AUSTA_SUPABASE).then(user=>{
   if(document.getElementById('austaV153COverlay')!==overlay)return;
   delete overlay.dataset.austaAuthCheck;
   if(user){overlay.hidden=false;overlay.dataset.austaAuthPassed='true';queue();}
   else showGate(overlay);
  });return;
 }
 const select=overlay.querySelector('#austaV153CCategory'),fields=overlay.querySelector('#austaV153CFields');
 if(!select||!fields)return;
 const s={overlay,select,fields,modal:overlay.querySelector('#austaV153CModal'),body:overlay.querySelector('.austa-v153c-body'),picker:true,step:'basic',background:new Map(),focus:document.activeElement,overflow:document.body.style.overflow,originalAlert:window.alert};active=s;
 s.alertProxy=message=>{const status=overlay.querySelector('#austaV153CStatus');if(!status)return;safelySetStatus(status,message);};window.alert=s.alertProxy;
 overlay.dataset.v354='';s.modal.setAttribute('aria-labelledby','v354Title');const title=s.modal.querySelector('h2');title.id='v354Title';title.textContent='Yeni elan';
 const header=s.modal.querySelector('.austa-v153c-head'),close=overlay.querySelector('#austaV153CClose'),headerActions=node('div',undefined,'v354-head-actions'),reset=button('Sıfırla',()=>resetNewListing(s));reset.id='austaV153CReset';headerActions.append(reset,close);header.append(headerActions);
 s.intro=s.body.querySelector('.v354-intro');s.grid=s.body.querySelector('.v354-categories');
 s.nav=node('nav',undefined,'v354-steps');s.nav.setAttribute('aria-label','Elan məlumatları');fields.before(s.nav);
 s.heading=node('h3',undefined,'v354-section-title');fields.before(s.heading);
 s.back=button('← Kateqoriyalar',()=>{s.picker=true;paint(s);s.grid.querySelector('[role=button]')?.focus();},'v354-back');s.intro.before(s.back);
 fields.addEventListener('input',event=>{s.dirty=true;invalidateAnswered(s,event);});fields.addEventListener('change',()=>{s.dirty=true;});
 fields.addEventListener('change',event=>advanceAnswered(s,event));
 s.controls=node('div',undefined,'v354-step-controls');s.prev=button('← Əvvəlki',()=>move(s,-1));s.next=button('Davam et →',()=>move(s,1),'v354-primary');s.controls.append(s.prev,s.next);fields.after(s.controls);
 select.addEventListener('change',()=>{s.picker=false;s.step='basic';s.completedQuestions=new WeakSet();queueMicrotask(()=>{decorate(s);paint(s);});});
 s.selectObserver=new MutationObserver(()=>{if(select.disabled){s.picker=false;paint(s);}});s.selectObserver.observe(select,{attributes:true,attributeFilter:['disabled']});
 s.observer=new MutationObserver(()=>{decorate(s);});s.observer.observe(fields,{childList:true,subtree:true});
 const status=overlay.querySelector('#austaV153CStatus');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 // The original controller owns validation; reveal every field when it reports an error.
 s.statusObserver=new MutationObserver(()=>{protectErrorStatus(status);if(status.textContent.trim().startsWith('✕')||status.classList.contains('error')||/doldurun|xəta|olmadı|seçin|düzgün/i.test(status.textContent)){s.step='all';s.overlay.dataset.v354Error='true';paint(s);focusInvalidField(s);}else delete s.overlay.dataset.v354Error;});s.statusObserver.observe(status,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
 s.keys=e=>{
  if(!s.overlay.isConnected||topLayer()||document.querySelector('.austa-v169-overlay'))return;
  if(e.key==='Escape'){e.preventDefault();overlay.querySelector('#austaV153CClose').click();return;}
  if(e.key!=='Tab')return;
  const f=[...s.modal.querySelectorAll('button,input,select,textarea,a[href],[tabindex="0"]')].filter(n=>!n.disabled&&!n.closest('[hidden]')&&n.getClientRects().length);
  const first=f[0],last=f.at(-1);if(e.shiftKey&&(document.activeElement===first||!s.modal.contains(document.activeElement))){e.preventDefault();last?.focus();}else if(!e.shiftKey&&(document.activeElement===last||!s.modal.contains(document.activeElement))){e.preventDefault();first?.focus();}
 };
 document.addEventListener('keydown',s.keys,true);
 for(const n of document.body.children)if(n!==overlay&&n.tagName!=='SCRIPT'&&n.tagName!=='STYLE'&&n.tagName!=='LINK'&&!n.matches('dialog')){s.background.set(n,n.inert);n.inert=true;}
 document.body.style.overflow='hidden';
 const registry=window.AUSTA_V153C?.categories;if(!registry)return;
 for(const option of select.options)if(!Object.hasOwn(registry,option.value)){option.hidden=true;option.disabled=true;}
 // The picker is built from options, not the homepage cards. Keep one canonical dealer tile.
 const dealerOptions=[...select.options].filter(option=>option.value==='dealer');
 for(const duplicate of dealerOptions.slice(1))duplicate.remove();
 const options=[...select.options].filter(option=>Object.hasOwn(registry,option.value)).filter((option,index,all)=>option.value!=='dealer'||all.findIndex(candidate=>candidate.value==='dealer')===index).sort((a,b)=>Object.keys(categoryLabels).indexOf(a.value)-Object.keys(categoryLabels).indexOf(b.value));for(const option of options){if(!option.value)continue;let b=s.grid.querySelector('[data-v354-category="'+CSS.escape(option.value)+'"]');if(!b){b=categoryButton(()=>{});b.dataset.v354Category=option.value;b.append(node('strong',categoryLabels[option.value]||label(option.textContent)));s.grid.append(b);}b.setAttribute('aria-disabled','false');b.tabIndex=0;if(b.dataset.v354Bound!=='1'){b.dataset.v354Bound='1';b.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();b.click();}});b.addEventListener('click',()=>{
  if(option.value!==select.value&&s.dirty){confirmCategoryReset(s,option);return;}
  applyCategory(s,option);
  });}}
 s.heading.tabIndex=-1;decorate(s);s.picker=!select.disabled;paint(s);(s.picker?s.grid.querySelector('[role=button]'):s.heading)?.focus();
}
function safelySetStatus(status,message){status.textContent=safeMessage(message);status.classList.add('error');status.setAttribute('role','alert');status.setAttribute('aria-live','assertive');status.scrollIntoView?.({block:'nearest'});}
function decorate(s){
 mediaInputs(s);
 if(s.fields.querySelector('[data-v153c-key="brand"]')&&s.fields.querySelector('[data-v153c-key="model"]'))window.AUSTA_VEHICLE_SELECTOR?.mount(s.fields);
 let changed=false;for(const child of s.fields.children){
  if(child.dataset.v354Group)continue;
  const inputs=[...child.querySelectorAll('[data-v153c-key]')],key=inputs[0]?.dataset.v153cKey;
  const group=child.id==='austaV153CMediaBox'?'media':key?(contact.has(key)?'contact':description.has(key)?'description':pricing.has(key)?'price':basic.has(key)?'basic':'technical'):'contact';
  child.dataset.v354Group=group;changed=true;
   for(const input of inputs){if(!input.id)input.id='v354-field-'+input.dataset.v153cKey;const l=input.closest('.austa-v153c-field')?.querySelector('label');if(l)l.htmlFor=input.id;
    if(input.dataset.v153cKey==='year'&&input.type==='number'&&!input.hasAttribute('list')){const years=node('datalist');years.id='austaV414VehicleYears-'+input.id;const currentYear=new Date().getFullYear();for(let year=currentYear;year>=1950;year--){const option=node('option');option.value=String(year);years.append(option);}input.after(years);input.setAttribute('list',years.id);input.placeholder='İli seçin';}
   // Suggested categorical values do not erase existing/custom values during edit.
   const suggestions={body_type:['Sedan','SUV / krossover','Hetçbek','Universal','Kupe','Kabriolet','Miniven','Furqon','Pikap','Digər'],color:['Ağ','Qara','Boz','Gümüşü','Göy','Qırmızı','Yaşıl','Qəhvəyi','Bej','Sarı','Narıncı','Bənövşəyi','Digər'],seats:['2','4','5','6','7','8','9','10','12','16','20']};
   const choices=suggestions[input.dataset.v153cKey];if(choices&&input.tagName==='INPUT'&&!input.hasAttribute('list')){const list=node('datalist');list.id='v425-choices-'+input.id;for(const value of choices){const option=node('option');option.value=value;list.append(option);}input.after(list);input.setAttribute('list',list.id);input.placeholder='Seçin və ya daxil edin';}
   const mandatory=(required[s.select.value]||[]).includes(input.dataset.v153cKey);if(mandatory){input.setAttribute('aria-required','true');l?.append(node('span',' *','v354-required'));}
   const hint=node('span',undefined,'v354-field-error');hint.id=input.id+'-hint';hint.hidden=true;input.after(hint);
   const described=input.getAttribute('aria-describedby');input.setAttribute('aria-describedby',[described,hint.id].filter(Boolean).join(' '));
   const check=()=>{const missing=mandatory&&!input.value.trim();const invalid=missing||Boolean(input.value&&!input.validity.valid);hint.textContent=missing?'Bu sahəni doldurun.':invalid?'Dəyəri yoxlayın.':'';hint.hidden=!invalid;input.setAttribute('aria-invalid',String(invalid));};
   input.addEventListener('blur',check);input.addEventListener('input',()=>{if(input.getAttribute('aria-invalid')==='true')check();});}
 }
 if(changed){arrangeQuestions(s);renderSectionHeadings(s);paint(s);}
 else if(s.completedQuestions)progressive(s);
}
// V4.49 keeps the original question nodes and payload controller. Only visibility
// and order change, so previous answers, category options and edit hydration survive.
function orderedQuestions(s){
 const rows=[...s.fields.children].filter(q=>q.dataset.v354Group&&!q.hasAttribute('data-v354-section-title'));
 const order={basic:0,technical:1,media:2,description:3,price:4,contact:5};
 return rows.sort((a,b)=>(order[a.dataset.v354Group]??6)-(order[b.dataset.v354Group]??6));
}
function arrangeQuestions(s){
 if(s.select.disabled)return;
 const rows=orderedQuestions(s),now=[...s.fields.children].filter(q=>rows.includes(q));
 if(rows.some((q,i)=>q!==now[i])){s.fields.querySelectorAll(':scope > [data-v354-section-title]').forEach(t=>t.remove());s.sectionSignature=null;rows.forEach(q=>s.fields.append(q));}
}
function canAdvance(s,q){
 const input=q.querySelector('[data-v153c-key]');
 if(!input||input.disabled)return true;
 const mandatory=(required[s.select.value]||[]).includes(input.dataset.v153cKey);
 return (!mandatory||Boolean(String(input.value).trim()))&&(!input.value||input.validity.valid);
}
function advanceQuestion(s,q,scroll=true){
 if(s.select.disabled||s.picker||!q||q.dataset.v449Question!=='current')return;
 if(!canAdvance(s,q)){const field=q.querySelector('[data-v153c-key]');field?.setAttribute('aria-invalid','true');field?.focus();return;}
 s.completedQuestions.add(q);paint(s);
 const next=s.fields.querySelector('[data-v449-question="current"]');
 if(scroll&&next&&!next.contains(document.activeElement))next.scrollIntoView?.({block:'nearest'});
}
function invalidateAnswered(s,event){
 const field=event.target,q=field.closest?.('[data-v449-question]');
 if(s.select.disabled||s.picker||!q||!s.completedQuestions?.has(q)||!field.matches('[data-v153c-key]'))return;
 if(!canAdvance(s,q)){s.completedQuestions.delete(q);paint(s);}
}
function advanceAnswered(s,event){
 const field=event.target,q=field.closest?.('[data-v449-question]');
 if(!q||s.picker||s.select.disabled||!field.matches('[data-v153c-key]')||['file','checkbox','radio'].includes(field.type))return;
 // A native text/number change can fire during pointerdown on Back, Reset,
 // Close or Continue. Advancing and scrolling at blur steals that click.
 // Typed answers use Continue; explicit list/catalog choices still advance.
 if(event.isTrusted&&field.tagName!=='SELECT')return;
 if(!String(field.value).trim()&&(required[s.select.value]||[]).includes(field.dataset.v153cKey)){
  s.completedQuestions?.delete(q);paint(s);return;
 }
 if(String(field.value).trim())advanceQuestion(s,q,false);
}
function inlineChoices(s,q,state,all){
 const field=q.querySelector('[data-v153c-key]');
 const options=field?.tagName==='SELECT'?[...field.options]:field?.list?[...field.list.options]:[];
 let panel=q.querySelector(':scope > .v449-choices');
 if(!options.length||all||state!=='current'){if(panel)panel.hidden=true;return;}
 const values=options.filter(o=>o.value&&!o.disabled&&!o.hidden).map(o=>[o.value,o.textContent.trim()||o.value]);
 const signature=JSON.stringify(values);
 if(!panel){panel=node('div',undefined,'v449-choices');panel.setAttribute('role','group');q.insertBefore(panel,q.querySelector(':scope > .v449-continue'));}
 if(panel.dataset.signature!==signature){
  panel.dataset.signature=signature;panel.replaceChildren();
  for(const [value,label] of values){const choice=button(label,()=>{field.value=value;field.dispatchEvent(new Event('input',{bubbles:true}));field.dispatchEvent(new Event('change',{bubbles:true}));},'v449-choice');choice.dataset.value=value;panel.append(choice);}
 }
 for(const choice of panel.children)choice.setAttribute('aria-pressed',String(choice.dataset.value===field.value));
 panel.hidden=false;
}
function progressive(s){
 s.completedQuestions??=new WeakSet();
 const questions=orderedQuestions(s).filter(q=>!q.hidden);
 const all=s.select.disabled||s.overlay.dataset.v354Error==='true';
 let future=false;
 for(const q of questions){
  const done=s.completedQuestions.has(q),state=all?'done':future?'future':done?'done':'current';
  q.dataset.v449Question=state;
  if(state==='current')future=true;
  let next=q.querySelector(':scope > .v449-continue');
  if(!next){next=button('Davam et',()=>advanceQuestion(s,q),'v449-continue');q.append(next);}
  inlineChoices(s,q,state,all);
  next.hidden=all||state!=='current';
 }
 // Section headings only appear when at least one question in that group is visible.
 for(const title of s.fields.querySelectorAll(':scope > [data-v354-section-title]')){
  const next=title.nextElementSibling;title.dataset.v449Question=next?.dataset.v449Question==='future'?'future':'done';
 }
 const actions=s.body.querySelector('.austa-v153c-actions'),note=s.body.querySelector('.austa-v153c-note');
 actions.hidden=s.picker||(!all&&future);note.hidden=actions.hidden;
}
function renderSectionHeadings(s){
 const fields=[...s.fields.children].filter(child=>!child.hasAttribute('data-v354-section-title')&&child.dataset.v354Group),signature=fields.map(child=>child.dataset.v354Group).join('|');
 if(signature===s.sectionSignature&&s.fields.querySelector(':scope > [data-v354-section-title]'))return;
 s.fields.querySelectorAll(':scope > [data-v354-section-title]').forEach(title=>title.remove());s.sectionSignature=signature;
 let previous='';for(const field of fields){const group=field.dataset.v354Group;if(group===previous)continue;previous=group;const title=node('h3',sectionTitles[group]||'Əlavə məlumatlar','v354-group-title');title.dataset.v354SectionTitle='true';title.dataset.v354Group=group;s.fields.insertBefore(title,field);}
}
function groups(s){return Object.keys(titles).filter(k=>k==='publication'||[...s.fields.children].some(n=>n.dataset.v354Group===k));}
function move(s,delta){const list=groups(s);const i=list.indexOf(s.step);s.step=list[Math.max(0,Math.min(list.length-1,i+delta))];paint(s);s.heading.focus();s.body.scrollTop=0;}
function paint(s){
 if(!s.overlay.isConnected)return;
 const list=groups(s);if(!list.includes(s.step)&&s.step!=='all')s.step=list[0];
 s.overlay.dataset.v354View=s.picker?'categories':'form';
 s.grid.hidden=!s.picker;s.back.hidden=s.picker||s.select.disabled;s.nav.hidden=s.picker;s.heading.hidden=s.picker;s.fields.hidden=s.picker;s.controls.hidden=s.picker;
 const reset=s.overlay.querySelector('#austaV153CReset');if(reset)reset.hidden=s.select.disabled;
 // Cards/back control replace the visual select; the same canonical select still owns routing.
 s.select.hidden=true;s.body.querySelector('.austa-v153c-category-label')?.setAttribute('hidden','');s.intro.hidden=!s.picker;
 s.body.querySelector('#v352ListingHelp')?.setAttribute('hidden','');
 const actions=s.body.querySelector('.austa-v153c-actions'),note=s.body.querySelector('.austa-v153c-note');actions.hidden=s.picker;note.hidden=s.picker;
 s.overlay.querySelector('#austaV153CStatus').hidden=s.picker;
  s.heading.textContent='Bütün məlumatlar';
 const h=s.modal.querySelector('h2');h.textContent=s.picker?'Yeni elan':(categoryLabels[s.select.value]||'Yeni elan');
  s.nav.replaceChildren();s.nav.hidden=true;s.heading.hidden=true;s.controls.hidden=true;
  progressive(s);
  s.step='all';
}
new MutationObserver(queue).observe(document.body,{childList:true});queue();
})();
