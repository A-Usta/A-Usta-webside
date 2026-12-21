/* A-USTA professional service registration — existing KYC and order authority. */
(function(){
'use strict';
// Translate known contract errors; do not disclose raw server or browser messages.
const cabinetMessages={"Authentication required": "Əvvəlcə hesabınıza daxil olun.", "Invalid business profile": "Biznes profilinin məlumatlarını düzgün doldurun.", "An open application already exists for this sector": "Bu fəaliyyət sahəsi üzrə açıq müraciətiniz var. Mövcud kabinetə daxil olun.", "Business profile unavailable": "Biznes profili əlçatan deyil. Hesabınızı yoxlayın.", "Consent required": "İctimai paylaşım seçimini yoxlayın.", "Business sector cannot be changed": "Biznesin fəaliyyət sahəsi dəyişdirilə bilməz.", "Invalid provider registration or missing private document": "Qeydiyyat məlumatlarını və şəxsiyyət sənədini yoxlayın.", "Application already submitted or approved": "Müraciət artıq göndərilib və ya təsdiqlənib. Statusu yeniləyin.", "Active compatible account required": "Bu əməliyyat üçün aktiv və uyğun hesab tələb olunur."};
const localCabinetMessages=new Set(["İlkin lokasiyanı qeyd edin.","VÖEN və özünüz haqqında məlumatı yoxlayın.","Hesab dəyişib.", "Hesab dəyişib. Bölməni yenidən açın.", "Kabinetin yaradılması təsdiqlənmədi.", "Biznes yaradılması təsdiqlənmədi.", "JPEG, PNG və ya WebP şəkli seçin (maks. 10 MB).", "Loqo uyğun deyil.", "Biznes təsdiqlənməyib.", "Elan biznesə məxsus deyil.", "Biznes təsdiqlənməyib və ya fəaliyyət sahəsi seçilməyib.", "JPEG, PNG və WebP şəkli seçin (maksimum 10 MB).", "Şəkil faylının məzmunu uyğun deyil.", "Bütün xanaları düzgün doldurun; FIN 7 simvol, telefon +994 formatında olmalıdır.", "Şəxsiyyət sənədi yüklənmədi.", "Müraciət saxlanılmadı. Statusu yeniləyib təkrar yoxlayın.", "Peşəkar hesab məlumatları yüklənmədi.", "JPEG, PNG və WebP şəkli seçin.", "Şəkil maksimum 10 MB olmalıdır.", "Şəkil oxunmadı.", "Fayl boş ola bilməz və 10 MB həddini keçməməlidir.", "Fayl ölçüsü seçici məlumatı ilə uyğun gəlmir.", "Faylın məzmunu seçilmiş növə uyğun deyil.", "JPEG, PNG, WebP və PDF faylları dəstəklənir.", "PDF faylının sonu natamamdır. Başqa fayl seçin."]);
function cabinetError(error,fallback='Əməliyyat alınmadı. Bir az sonra yenidən cəhd edin.'){
 const e=error;
 const message=typeof e?.message==='string'?e.message:'';
 if(Object.prototype.hasOwnProperty.call(cabinetMessages,message))return cabinetMessages[message];
 if(localCabinetMessages.has(message))return message;
 const code=String(e?.code||'');
 if(['PGRST202','PGRST205','42883','42P01','42703'].includes(code))return 'Bölmə müvəqqəti əlçatan deyil. Bir az sonra yenidən yoxlayın.';
 if(code==='PGRST301')return 'Sessiya bitib. Hesabınıza yenidən daxil olun.';
 if(code==='42501')return 'Bu əməliyyata hesabınız üçün icazə verilmir. Dəstəyə müraciət edin.';
 if(code==='23505')return 'Bu məlumat artıq mövcuddur. Siyahını yeniləyin.';
 if(code==='22023')return 'Daxil etdiyiniz məlumatları yoxlayın.';
 if(code==='40001')return 'Məlumat dəyişib. Statusu yeniləyib təkrar yoxlayın.';
 return fallback;
}
const roles=Object.freeze({mechanic:['Usta çağır','İxtisas və xidmətlər','Mühərrik, elektrik, diaqnostika…'],tow:['Evakuator','Evakuator növü və imkanları','Platforma, vinç, daşıma tutumu…'],cargo:['Yükdaşıma','Nəqliyyat və daşıma imkanları','Furqon, yük tutumu, xidmət növü…']});
const registrationChoices=Object.freeze({mechanic:['Usta kimi qeydiyyatdan keç','Avtomobil təmiri xidmətləri'],tow:['Evakuator kimi qeydiyyatdan keç','Evakuasiya xidmətləri'],cargo:['Yükdaşıma üzrə qeydiyyatdan keç','Yükdaşıma xidmətləri']});
const serviceTypes=Object.freeze({mechanic:'mechanic_mobile',tow:'tow',cargo:'cargo'});
const labels={pending:'Yoxlanılır',approved:'Təsdiqlənib',rejected:'İmtina edilib'};
const known=role=>Object.prototype.hasOwnProperty.call(roles,role);
const eligible=(profile,row)=>!!(profile?.is_active===true&&row?.kyc_status==='approved'&&profile.role===row.requested_role&&known(row.requested_role));
const canSubmit=row=>!row||row.kyc_status==='rejected'||(row.kyc_status==='pending'&&(!row.id_document_path||row.auto_check_status==='failed'));
const mimeExt={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'};
function normalizePhone(value){const v=String(value||'').replace(/[\s()-]/g,'');return /^0\d{9}$/.test(v)?'+994'+v.slice(1):/^\+994\d{9}$/.test(v)?v:null;}
async function imageInfo(file){const ext=mimeExt[file?.type];if(!ext||!file.size||file.size>10485760)throw Error('JPEG, PNG və WebP şəkli seçin (maksimum 10 MB).');const b=new Uint8Array(await file.slice(0,12).arrayBuffer()),ascii=(a,z)=>String.fromCharCode(...b.slice(a,z));const valid=ext==='jpg'?b[0]===255&&b[1]===216&&b[2]===255:ext==='png'?b[0]===137&&ascii(1,4)==='PNG'&&b[4]===13&&b[5]===10&&b[6]===26&&b[7]===10:ascii(0,4)==='RIFF'&&ascii(8,12)==='WEBP';if(!valid)throw Error('Şəkil faylının məzmunu uyğun deyil.');return ext;}
function values(form){const p=Object.fromEntries(new FormData(form));const phone=normalizePhone(p.phone),fin=String(p.fin||'').trim().toUpperCase(),required=['name','experience','sector','region','address'];if(!known(p.role)||!phone||!/^[A-Z0-9]{7}$/.test(fin)||required.some(k=>!String(p[k]||'').trim()||String(p[k]).trim().length>200))throw Error('Bütün xanaları düzgün doldurun; FIN 7 simvol, telefon +994 formatında olmalıdır.');return {role:p.role,name:p.name.trim(),phone,fin,experience:p.experience.trim(),sector:p.sector.trim(),region:p.region.trim(),address:p.address.trim()};}
function node(tag,text,cls){const el=document.createElement(tag);if(text!=null)el.textContent=text;if(cls)el.className=cls;return el;}
function button(text,handler,primary=false){const el=node('button',text,'austa-v39-btn'+(primary?' primary':''));el.type='button';el.onclick=handler;return el;}
let cleanup=()=>{};
function mount(host,client){
 cleanup();if(!host)return;
 let alive=true,busy=false,actor=null,profile=null,row=null,application=null;
 const sub=client?.auth?.onAuthStateChange?.((event,session)=>{if(event==='SIGNED_OUT'||(event==='SIGNED_IN'&&actor&&session?.user?.id!==actor)){alive=false;host.replaceChildren(node('p','Hesab dəyişdi. Bölməni yenidən açın.'));}})?.data?.subscription;
 cleanup=()=>{alive=false;sub?.unsubscribe();};
 const current=()=>alive&&host.isConnected;
 const message=(text,error=false)=>{if(current()){const el=host.querySelector('[data-provider-message]');if(el){el.textContent=text;el.setAttribute('role',error?'alert':'status');}}};
 const guard=async()=>{const r=await client.auth.getUser();if(!current()||r.error||!r.data.user||r.data.user.id!==actor)throw Error('Hesab dəyişib. Bölməni yenidən açın.');};
 async function load(){
  if(!client?.auth){host.textContent='Əvvəlcə A-USTA hesabınıza daxil olun.';return;}
  host.replaceChildren(node('p','Müraciət yoxlanılır…'));
  try{
   const auth=await client.auth.getUser();if(!current())return;if(auth.error||!auth.data.user){host.replaceChildren(node('p','Peşəkar qeydiyyat üçün əvvəlcə A-USTA hesabınıza daxil olun.'),button('Hesaba giriş',()=>document.querySelector('#austaV39Nav [data-page="profile"]')?.click(),true));return;}
   actor=auth.data.user.id;
   const [p,k,a]=await Promise.all([client.from('profiles').select('id,full_name,phone,region,role,is_active').eq('id',actor).maybeSingle(),client.from('provider_profiles').select('requested_role,kyc_status,auto_check_status,auto_check_reason,rejection_reason,id_document_path,experience,sector,region,address,updated_at').eq('user_id',actor).maybeSingle(),client.rpc('austa_get_my_provider_application_v3')]);
   await guard();if(p.error||k.error||a.error||!p.data)throw p.error||k.error||a.error||Error('Profil məlumatları yüklənmədi.');profile=p.data;row=k.data;application=a.data;render();
  }catch(e){if(current()){
   profile=null;row=null;application=null;
   // A failed status read is not an empty application. Never open the upload
   // form or fall back to an older RPC until status has been verified.
   const picker=node('div',null,'austa-provider-choices');picker.setAttribute('aria-label','Xidmət növləri');
   for(const [role,info] of Object.entries(registrationChoices)){const b=button(null,()=>{});b.dataset.providerChoice=role;b.setAttribute('aria-label',info[0]);b.disabled=true;b.append(node('strong',info[0]),node('small',info[1]));picker.append(b);}
   const status=node('p',cabinetError(e,'Peşəkar qeydiyyat statusu yoxlanılmadı. Yenidən cəhd edin.'));status.setAttribute('role','alert');
   host.replaceChildren(picker,status,button('Yenidən yoxla',()=>void load(),true));
  }}
 }
 function render(){
  host.replaceChildren();const card=node('article',null,'austa-v39-card full');
  const compatible=profile.is_active===true&&['customer','mechanic','tow','cargo'].includes(profile.role);
  const approved=eligible(profile,row);
  const blocked=application?.status==='pending'||(!approved&&!canSubmit(row));
  let chooseRole=()=>{};
  const picker=node('div',null,'austa-provider-choices');picker.setAttribute('aria-label','Xidmət növünü seçin');
  const feedback=node('p','','austa-v39-note');feedback.dataset.providerMessage='';feedback.setAttribute('role','status');
  for(const [role,info] of Object.entries(registrationChoices)){
   const b=button(null,()=>chooseRole(role));b.dataset.providerChoice=role;b.setAttribute('aria-label',info[0]);b.setAttribute('aria-pressed','false');b.disabled=!compatible;
   b.append(node('strong',info[0]),node('small',info[1]));
   if(approved&&row.requested_role===role)b.append(node('small','Təsdiqlənib · aktiv xidmət'));
   if(application?.requested_role===role&&application.status!=='approved')b.append(node('small',application.status==='pending'?'Rəsmi yoxlama gözlənilir':'İmtina edilib'));
   picker.append(b);
  }
  const refresh=button('Statusu yenilə',()=>void load());host.append(picker,refresh,feedback);
  if(!compatible){host.append(card);card.append(node('p',profile.is_active!==true?'Hesab aktiv deyil. Qeydiyyat üçün dəstəyə müraciət edin.':profile.role==='admin'?'Admin hesabının səlahiyyətləri qorunur. Peşəkar qeydiyyat üçün ayrıca şəxsi hesabla daxil olun.':'Bu hesabın mövcud rolu peşəkar qeydiyyata uyğun deyil. Şəxsi hesabla daxil olun və ya dəstəyə müraciət edin.'),button('Hesabı dəyişmək üçün profilə keç',()=>document.querySelector('#austaV39Nav [data-page="profile"]')?.click(),true));return;}
  const selection=node('div');host.append(selection);
  const showSelection=role=>{
   selection.replaceChildren();
   if(approved&&row.requested_role===role){selection.append(node('p','Bu xidmət üzrə qeydiyyatınız təsdiqlənib.'),button('Sifarişlərimə keç',()=>document.querySelector('#austaV39Nav [data-page="orders"]')?.click(),true));return false;}
   if(application?.requested_role===role&&application.status==='rejected')selection.append(node('p','İmtina səbəbi: '+(application.reason||'Sənədləri yoxlayın.')));
   else if(row?.requested_role===role&&row.kyc_status==='rejected'&&row.rejection_reason)selection.append(node('p','İmtina səbəbi: '+row.rejection_reason));
   if(blocked){selection.append(node('p',application?.status==='pending'?'Rəsmi sənəd yoxlaması gözlənilir. Cari xidmət rolunuz dəyişməyib.':row?.auto_check_reason||'Əvvəlki müraciətiniz yoxlanılır.'));return false;}
   if(approved)selection.append(node('p','Yeni xidmət təsdiqləndikdən sonra əvvəlki xidmət rolunuz əvəz ediləcək.'));
   return true;
  };
  const form=node('form',null,'austa-v39-card full');
  form.innerHTML='<h4 data-registration-title>Peşəkar qeydiyyat</h4><p>Məlumatları və şəxsiyyət sənədini əlavə edin.</p><div class="austa-v39-form"><label class="full" hidden style="display:none">Xidmət növü<select name="role" required tabindex="-1"><option value="">Seçin</option><option value="mechanic">Usta çağır</option><option value="tow">Evakuator</option><option value="cargo">Yükdaşıma</option></select></label><label>Ad və soyad<input name="name" required maxlength="200" autocomplete="name"></label><label>Telefon<input name="phone" required type="tel" autocomplete="tel" placeholder="+994"></label><label>FIN kodu<input name="fin" required maxlength="7" autocomplete="off"></label><label>İş təcrübəsi<input name="experience" required maxlength="200" placeholder="Məsələn: 5 il"></label><label class="full"><span data-sector-label>Xidmət istiqaməti</span><input name="sector" required maxlength="200"></label><label>Şəhər / rayon<input name="region" required maxlength="200"></label><label>İş ünvanı<input name="address" required maxlength="200"></label><label>VÖEN (varsa)<input name="voen" inputmode="numeric" maxlength="10" autocomplete="off"></label><label class="full">Özünüz haqqında<textarea name="about" required maxlength="500"></textarea></label><label data-vehicle-field hidden>Avtomobilin markası<input name="vehicle_make" maxlength="60"></label><label data-vehicle-field hidden>Model<input name="vehicle_model" maxlength="60"></label><label data-vehicle-field hidden>Dövlət qeydiyyat nişanı<input name="vehicle_plate" maxlength="20"></label><label data-vehicle-field hidden>Buraxılış ili<input name="vehicle_year" type="number" min="1900" max="2100"></label><label data-vehicle-field hidden>Avtomobilin qeydiyyat şəhadətnaməsi<input name="vehicle_document" type="file" accept="image/jpeg,image/png,image/webp"></label><label data-vehicle-field hidden>Avtomobilin aydın şəkli<input name="vehicle_photo" type="file" accept="image/jpeg,image/png,image/webp"></label><div class="full" data-provider-gps></div><label class="full">Şəxsiyyət vəsiqəsinin aydın şəkli<input name="document" type="file" accept="image/jpeg,image/png,image/webp" required><small>Yalnız KYC yoxlamasında istifadə edilir. İctimai profildə görünmür.</small></label></div><div class="austa-v39-actions"><button type="submit" class="austa-v39-btn primary">Müraciəti göndər</button></div>';
  const f=form.elements;let registrationFix=null;const gps=form.querySelector('[data-provider-gps]'),gpsStatus=node('p','İlkin xidmət lokasiyası yalnız qeydiyyat və yoxlama üçün göndərilir.');const gpsButton=button('Cari lokasiyanı qeyd et',async()=>{try{await guard();const fix=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{enableHighAccuracy:true,timeout:15000,maximumAge:0}));await guard();registrationFix={latitude:fix.coords.latitude,longitude:fix.coords.longitude};gpsStatus.textContent='Lokasiya qeyd edildi.';}catch{registrationFix=null;gpsStatus.textContent='Lokasiya alınmadı. GPS icazəsini yoxlayın.';}});gps.append(gpsButton,gpsStatus);f.name.value=profile.full_name||'';f.phone.value=profile.phone||'';f.region.value=row?.region||profile.region||'';f.experience.value=row?.experience||'';f.sector.value=row?.sector||'';f.address.value=row?.address||'';f.role.value='';
  const change=()=>{const t=roles[f.role.value],show=!!t&&showSelection(f.role.value);form.hidden=!show;form.style.display=show?'':'none';form.querySelector('[data-registration-title]').textContent=registrationChoices[f.role.value]?.[0]||'Peşəkar qeydiyyat';form.querySelector('[data-sector-label]').textContent=t?.[1]||'Xidmət istiqaməti';f.sector.placeholder=t?.[2]||'';const driver=['tow','cargo'].includes(f.role.value);for(const label of form.querySelectorAll('[data-vehicle-field]')){label.hidden=!driver;label.style.display=driver?'':'none';label.querySelector('input').required=driver;label.querySelector('input').disabled=!driver;}picker.querySelectorAll('[data-provider-choice]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.providerChoice===f.role.value)));};f.role.onchange=change;chooseRole=role=>{if(busy||!compatible)return;if(f.role.value!==role){f.sector.value='';for(const k of ['vehicle_make','vehicle_model','vehicle_plate','vehicle_year','vehicle_document','vehicle_photo'])f[k].value='';}f.role.value=role;change();};change();
  form.onsubmit=async event=>{event.preventDefault();if(busy)return;busy=true;const submit=form.querySelector('[type=submit]');submit.disabled=true;message('Müraciət göndərilir…');try{const v=values(form);if(blocked||(approved&&row.requested_role===v.role))return;const file=f.document.files[0],ext=await imageInfo(file);if(!registrationFix)throw Error('İlkin lokasiyanı qeyd edin.');const data=Object.fromEntries(new FormData(form));const extras={voen:String(data.voen||'').trim(),about:String(data.about||'').trim(),vehicle_make:String(data.vehicle_make||'').trim(),vehicle_model:String(data.vehicle_model||'').trim(),vehicle_plate:String(data.vehicle_plate||'').trim(),vehicle_year:data.vehicle_year?Number(data.vehicle_year):null,...registrationFix};if((extras.voen&&!/^\d{10}$/.test(extras.voen))||!extras.about)throw Error('VÖEN və özünüz haqqında məlumatı yoxlayın.');const driver=['tow','cargo'].includes(v.role);const docs=driver?[f.vehicle_document.files[0],f.vehicle_photo.files[0]]:[];const extensions=await Promise.all(docs.map(imageInfo));const uploadFile=async(item,suffix)=>{await guard();const path=actor+'/'+crypto.randomUUID()+'.'+suffix;const upload=await client.storage.from('austa-kyc').upload(path,item,{contentType:item.type,upsert:false});if(upload.error)throw Error('Şəxsiyyət sənədi yüklənmədi.');return path;};const path=await uploadFile(file,ext);if(driver){extras.vehicle_document_path=await uploadFile(docs[0],extensions[0]);extras.vehicle_photo_path=await uploadFile(docs[1],extensions[1]);}await guard();const result=await client.rpc('austa_submit_my_service_provider_v3',{p_role:v.role,p_name:v.name,p_phone:v.phone,p_fin:v.fin,p_experience:v.experience,p_sector:v.sector,p_region:v.region,p_address:v.address,p_document_path:path,p_details:extras});if(result.error)throw result.error;await load();message('Müraciət göndərildi. Yekun təsdiq statusunu izləyə bilərsiniz.');}catch(e){message(cabinetError(e,'Müraciət göndərilmədi. Statusu yeniləyib təkrar yoxlayın.'),true);}finally{busy=false;submit.disabled=false;}};
  host.insertBefore(form,feedback);
 }
 void load();
}
// Orders-only availability. No tracking is started by registration.
let availabilitySession=null;
function stopAvailability(){if(availabilitySession){clearInterval(availabilitySession.timer);availabilitySession.sub?.unsubscribe();availabilitySession=null;}window.AUSTA_PROVIDER_SERVICE?.stopLocationSync?.();}
async function mountAvailability(host,client){
 if(!host?.isConnected||!client?.auth)return;
 const auth=await client.auth.getUser();const owner=auth.data?.user?.id;if(auth.error||!owner||!host.isConnected)return;
 const [p,k]=await Promise.all([client.from('profiles').select('id,role,is_active').eq('id',owner).maybeSingle(),client.from('provider_profiles').select('requested_role,kyc_status').eq('user_id',owner).maybeSingle()]);
 if(!host.isConnected||p.error||k.error||!eligible(p.data,k.data)){host.replaceChildren();return;}
 const type=serviceTypes[k.data.requested_role],role=k.data.requested_role;
 const r=await client.from('provider_services').select('is_active').eq('provider_id',owner).eq('service_type',type).maybeSingle();
 if(!host.isConnected)return;
 if(r.error){host.hidden=false;host.replaceChildren(node('p','Xidmət statusu yüklənmədi. Şəxsi sifarişlərinizə baxa bilərsiniz.'));return;}
 if(availabilitySession&&(availabilitySession.owner!==owner||availabilitySession.type!==type))stopAvailability();
 const guard=async()=>{const a=await client.auth.getUser();if(a.error||a.data?.user?.id!==owner)throw Error('Hesab dəyişib.');};
 const update=async(active)=>{await guard();const q=active?await client.from('provider_services').upsert({provider_id:owner,service_type:type,is_active:true},{onConflict:'provider_id,service_type'}):await client.from('provider_services').update({is_active:false}).eq('provider_id',owner).eq('service_type',type);if(q.error)throw q.error;};
 let active=r.data?.is_active===true,busy=false;
 const title=node('strong',roles[role][0]+' · xidmət statusu'),status=node('p',active?'Online · GPS yenilənir':'Offline · yeni təkliflər dayandırılıb'),msg=node('p','');msg.setAttribute('role','status');
 const control=button(active?'Offline ol':'Online ol',async()=>{if(busy)return;busy=true;control.disabled=true;try{
  if(active){await update(false);stopAvailability();active=false;}else{await guard();await window.AUSTA_PROVIDER_SERVICE.syncLocation();await guard();await update(true);active=true;start();}
  renderStatus();
 }catch{msg.textContent='Status dəyişmədi. GPS və internet icazəsini yoxlayın.';}finally{busy=false;control.disabled=false;}},true);
 const renderStatus=()=>{status.textContent=active?'Online · yaxın sifarişlər qəbul edilir':'Offline · yeni təkliflər dayandırılıb';control.textContent=active?'Offline ol':'Online ol';control.setAttribute('aria-pressed',String(active));};
 const start=()=>{if(availabilitySession?.owner===owner&&availabilitySession.type===type)return;stopAvailability();let syncing=false;const tick=async()=>{if(syncing||availabilitySession?.owner!==owner)return;syncing=true;try{await guard();const fresh=await client.from('provider_services').select('is_active').eq('provider_id',owner).eq('service_type',type).maybeSingle();if(fresh.error||fresh.data?.is_active!==true){stopAvailability();active=false;renderStatus();return;}await window.AUSTA_PROVIDER_SERVICE.syncLocation();}catch{try{await update(false);}catch{}stopAvailability();active=false;renderStatus();msg.textContent='GPS yenilənmədi. Yeni sifarişlər üçün statusu yenidən aktiv edin.';}finally{syncing=false;}};const timer=setInterval(()=>void tick(),60000);const sub=client.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'||(event==='SIGNED_IN'&&session?.user?.id!==owner))stopAvailability();})?.data?.subscription;availabilitySession={owner,type,timer,sub};};
 host.hidden=false;host.replaceChildren(title,status,control,msg);renderStatus();
 // Restore only a previously enabled availability with a fresh GPS fix.
 if(active&&!availabilitySession){try{await guard();await window.AUSTA_PROVIDER_SERVICE.syncLocation();await guard();start();}catch{try{await update(false);}catch{}active=false;renderStatus();msg.textContent='GPS icazəsi tələb olunur.';}}
}
if(document.head){const style=node('style','.austa-provider-choices{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:12px;margin:0 0 16px}.austa-provider-choices .austa-v39-btn{display:grid;align-content:center;text-align:left;gap:6px;padding:18px;min-height:100px;white-space:normal;border:1px solid #d5dae1;border-radius:12px;background:#fff;color:#202a35}.austa-provider-choices small{font-size:13px;font-weight:400;color:#626b76}.austa-provider-choices .austa-v39-btn[aria-pressed=true]{border-color:#176244;background:#eaf2ed}.austa-provider-choices .austa-v39-btn:disabled{opacity:.7;cursor:not-allowed}');document.head.append(style);}
window.AUSTA_PROVIDER_CABINET=Object.freeze({mount,mountAvailability,stopAvailability,eligible,canSubmit,normalizePhone,imageInfo});
})();
