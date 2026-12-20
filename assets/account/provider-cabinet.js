/* A-USTA professional service registration — existing KYC and order authority. */
(function(){
'use strict';
// Translate known contract errors; do not disclose raw server or browser messages.
const cabinetMessages={"Authentication required": "Əvvəlcə hesabınıza daxil olun.", "Invalid business profile": "Biznes profilinin məlumatlarını düzgün doldurun.", "An open application already exists for this sector": "Bu fəaliyyət sahəsi üzrə açıq müraciətiniz var. Mövcud kabinetə daxil olun.", "Business profile unavailable": "Biznes profili əlçatan deyil. Hesabınızı yoxlayın.", "Consent required": "İctimai paylaşım seçimini yoxlayın.", "Business sector cannot be changed": "Biznesin fəaliyyət sahəsi dəyişdirilə bilməz.", "Invalid provider registration or missing private document": "Qeydiyyat məlumatlarını və şəxsiyyət sənədini yoxlayın.", "Application already submitted or approved": "Müraciət artıq göndərilib və ya təsdiqlənib. Statusu yeniləyin.", "Active compatible account required": "Bu əməliyyat üçün aktiv və uyğun hesab tələb olunur."};
const localCabinetMessages=new Set(["Hesab dəyişib.", "Hesab dəyişib. Bölməni yenidən açın.", "Kabinetin yaradılması təsdiqlənmədi.", "Biznes yaradılması təsdiqlənmədi.", "JPEG, PNG və ya WebP şəkli seçin (maks. 10 MB).", "Loqo uyğun deyil.", "Biznes təsdiqlənməyib.", "Elan biznesə məxsus deyil.", "Biznes təsdiqlənməyib və ya fəaliyyət sahəsi seçilməyib.", "JPEG, PNG və WebP şəkli seçin (maksimum 10 MB).", "Şəkil faylının məzmunu uyğun deyil.", "Bütün xanaları düzgün doldurun; FIN 7 simvol, telefon +994 formatında olmalıdır.", "Şəxsiyyət sənədi yüklənmədi.", "Müraciət saxlanılmadı. Statusu yeniləyib təkrar yoxlayın.", "Peşəkar hesab məlumatları yüklənmədi.", "JPEG, PNG və WebP şəkli seçin.", "Şəkil maksimum 10 MB olmalıdır.", "Şəkil oxunmadı.", "Fayl boş ola bilməz və 10 MB həddini keçməməlidir.", "Fayl ölçüsü seçici məlumatı ilə uyğun gəlmir.", "Faylın məzmunu seçilmiş növə uyğun deyil.", "JPEG, PNG, WebP və PDF faylları dəstəklənir.", "PDF faylının sonu natamamdır. Başqa fayl seçin."]);
function cabinetError(error,fallback='Əməliyyat alınmadı. Bir az sonra yenidən cəhd edin.'){
 const e=error;
 const message=typeof e?.message==='string'?e.message:'';
 if(Object.prototype.hasOwnProperty.call(cabinetMessages,message))return cabinetMessages[message];
 if(localCabinetMessages.has(message))return message;
 const code=String(e?.code||'');
 if(['PGRST202','PGRST205','42883','42P01','42703'].includes(code))return 'Bölmə müvəqqəti əlçatan deyil. Bir az sonra yenidən yoxlayın.';
 if(code==='42501'||code==='PGRST301')return 'Əməliyyata icazə yoxdur. Hesabınıza yenidən daxil olun.';
 if(code==='23505')return 'Bu məlumat artıq mövcuddur. Siyahını yeniləyin.';
 if(code==='22023')return 'Daxil etdiyiniz məlumatları yoxlayın.';
 if(code==='40001')return 'Məlumat dəyişib. Statusu yeniləyib təkrar yoxlayın.';
 return fallback;
}
const roles=Object.freeze({mechanic:['Usta çağır','İxtisas və xidmətlər','Mühərrik, elektrik, diaqnostika…'],tow:['Evakuator','Evakuator növü və imkanları','Platforma, vinç, daşıma tutumu…'],cargo:['Yükdaşıma','Nəqliyyat və daşıma imkanları','Furqon, yük tutumu, xidmət növü…']});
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
 let alive=true,busy=false,actor=null,profile=null,row=null,service=null;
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
   const [p,k]=await Promise.all([client.from('profiles').select('id,full_name,phone,region,role,is_active').eq('id',actor).maybeSingle(),client.from('provider_profiles').select('requested_role,kyc_status,auto_check_status,auto_check_reason,rejection_reason,id_document_path,experience,sector,region,address,updated_at').eq('user_id',actor).maybeSingle()]);
   await guard();if(p.error||k.error||!p.data)throw Error('Profil məlumatları yüklənmədi.');profile=p.data;row=k.data;service=null;if(eligible(profile,row)){const result=await client.from('provider_services').select('is_active,service_radius_km').eq('provider_id',actor).eq('service_type',serviceTypes[row.requested_role]).maybeSingle();await guard();if(result.error)throw result.error;service=result.data;}render();
  }catch{if(current()){host.replaceChildren(node('p','Peşəkar hesab məlumatları yüklənmədi.'),button('Yenidən yoxla',()=>void load()));}}
 }
 function render(){
  host.replaceChildren();const card=node('article',null,'austa-v39-card full');
  const status=row?(labels[row.kyc_status]||'Status əlçatan deyil'):'Qeydiyyat aparılmayıb';
  card.append(node('h4',row&&known(row.requested_role)?roles[row.requested_role][0]:'Xidmət göstərən hesabı'),node('p',status));
  if(row?.updated_at)card.append(node('small','Yenilənib: '+new Date(row.updated_at).toLocaleString('az-AZ')));
  if(row?.rejection_reason)card.append(node('p','İmtina səbəbi: '+row.rejection_reason));
  if(row?.kyc_status==='pending'){card.append(node('p',row.auto_check_status==='passed'?'Texniki yoxlama keçib. Yekun təsdiq gözlənilir.':row.auto_check_reason||'Müraciət yoxlanılır.'));}
  const actions=node('div',null,'austa-v39-actions');actions.append(button('Statusu yenilə',()=>void load()));
  if(eligible(profile,row)){
   card.append(node('p','Qeydiyyat tamamlanıb. Yalnız '+roles[row.requested_role][0]+' üzrə sifariş təklifləri hesabınıza göndəriləcək.'),node('p',service?.is_active?'Xidmət aktivdir. Yaxın sifarişlər üçün lokasiyanızı yeniləyin.':'Yaxın sifarişlər üçün lokasiyanızı paylaşaraq xidmətinizi aktiv edin.'));
   const availability=async(active)=>{if(busy)return;busy=true;try{await guard();const type=serviceTypes[row.requested_role];if(!eligible(profile,row)||!type)throw Error('Aktiv xidmət rolu təsdiqlənməyib.');if(active){if(!window.AUSTA_PROVIDER_SERVICE?.syncLocation)throw Error('Lokasiya modulu hazır deyil.');await window.AUSTA_PROVIDER_SERVICE.syncLocation();await guard();const r=await client.from('provider_services').upsert({provider_id:actor,service_type:type,is_active:true},{onConflict:'provider_id,service_type'});if(r.error)throw r.error;}else{const r=await client.from('provider_services').update({is_active:false}).eq('provider_id',actor).eq('service_type',type);if(r.error)throw r.error;}await load();message(active?'Xidmət aktivləşdirildi. Yaxın sifarişlər üçün lokasiya aktual olmalıdır.':'Yeni sifariş təklifləri dayandırıldı.');}catch(e){message(cabinetError(e,'Xidmət statusu dəyişmədi. Lokasiya icazəsini və hesabı yoxlayın.'),true);}finally{busy=false;}};
   actions.append(button(service?.is_active?'Lokasiyanı yenilə':'Xidmətə hazır ol · lokasiyanı paylaş',()=>void availability(true),true));if(service?.is_active)actions.append(button('Yeni təklifləri dayandır',()=>void availability(false)));
  }else if(row?.kyc_status==='approved')card.append(node('p','Sifariş qəbul etmək üçün aktiv xidmət rolu təsdiqlənməlidir. Dəstəyə müraciət edin.'));
  card.append(actions);const feedback=node('p','','austa-v39-note');feedback.dataset.providerMessage='';feedback.setAttribute('role','status');host.append(card,feedback);
  if(profile.is_active!==true){card.append(node('p','Hesab aktiv deyil. Qeydiyyat üçün dəstəyə müraciət edin.'));return;}
  if(!['customer','mechanic','tow','cargo'].includes(profile.role)){card.append(node('p',profile.role==='admin'?'Admin hesabının səlahiyyətləri qorunur. Peşəkar qeydiyyat üçün ayrıca şəxsi hesabla daxil olun.':'Bu hesabın mövcud rolu peşəkar qeydiyyata uyğun deyil. Şəxsi hesabla daxil olun və ya dəstəyə müraciət edin.'));actions.append(button('Hesabı dəyişmək üçün profilə keç',()=>document.querySelector('#austaV39Nav [data-page="profile"]')?.click(),true));return;}
  if(!canSubmit(row))return;
  const form=node('form',null,'austa-v39-card full');
  form.innerHTML='<h4>Peşəkar qeydiyyat</h4><p>Xidmət növünü seçin, məlumatları və şəxsiyyət sənədini əlavə edin.</p><div class="austa-v39-form"><label class="full">Xidmət növü<select name="role" required><option value="">Seçin</option><option value="mechanic">Usta çağır</option><option value="tow">Evakuator</option><option value="cargo">Yükdaşıma</option></select></label><label>Ad və soyad<input name="name" required maxlength="200" autocomplete="name"></label><label>Telefon<input name="phone" required type="tel" autocomplete="tel" placeholder="+994"></label><label>FIN kodu<input name="fin" required maxlength="7" autocomplete="off"></label><label>İş təcrübəsi<input name="experience" required maxlength="200" placeholder="Məsələn: 5 il"></label><label class="full"><span data-sector-label>Xidmət istiqaməti</span><input name="sector" required maxlength="200"></label><label>Şəhər / rayon<input name="region" required maxlength="200"></label><label>İş ünvanı<input name="address" required maxlength="200"></label><label class="full">Şəxsiyyət vəsiqəsinin aydın şəkli<input name="document" type="file" accept="image/jpeg,image/png,image/webp" required><small>Yalnız KYC yoxlamasında istifadə edilir. İctimai profildə görünmür.</small></label></div><div class="austa-v39-actions"><button type="submit" class="austa-v39-btn primary">Müraciəti göndər</button></div>';
  const f=form.elements;const picker=node('div',null,'austa-v39-actions');for(const [role,info] of Object.entries(roles)){const b=button(info[0],()=>{f.role.value=role;f.role.dispatchEvent(new Event('change'));});b.dataset.providerChoice=role;picker.append(b);}form.querySelector('.austa-v39-form').before(picker);f.name.value=profile.full_name||'';f.phone.value=profile.phone||'';f.region.value=row?.region||profile.region||'';f.experience.value=row?.experience||'';f.sector.value=row?.sector||'';f.address.value=row?.address||'';f.role.value=known(row?.requested_role)?row.requested_role:'';
  const change=()=>{const t=roles[f.role.value];form.querySelector('[data-sector-label]').textContent=t?.[1]||'Xidmət istiqaməti';f.sector.placeholder=t?.[2]||'';picker.querySelectorAll('[data-provider-choice]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.providerChoice===f.role.value)));};f.role.onchange=change;change();
  form.onsubmit=async event=>{event.preventDefault();if(busy)return;busy=true;const submit=form.querySelector('[type=submit]');submit.disabled=true;message('Müraciət göndərilir…');try{const v=values(form),file=f.document.files[0],ext=await imageInfo(file);await guard();const path=actor+'/'+crypto.randomUUID()+'.'+ext;const upload=await client.storage.from('austa-kyc').upload(path,file,{contentType:file.type,upsert:false});if(upload.error)throw Error('Şəxsiyyət sənədi yüklənmədi.');await guard();const result=await client.rpc('austa_submit_my_service_provider',{p_role:v.role,p_name:v.name,p_phone:v.phone,p_fin:v.fin,p_experience:v.experience,p_sector:v.sector,p_region:v.region,p_address:v.address,p_document_path:path});if(result.error)throw result.error;await load();message('Müraciət göndərildi. Yekun təsdiq statusunu izləyə bilərsiniz.');}catch(e){message(cabinetError(e,'Müraciət göndərilmədi. Statusu yeniləyib təkrar yoxlayın.'),true);}finally{busy=false;submit.disabled=false;}};
  host.insertBefore(form,feedback);
 }
 void load();
}
window.AUSTA_PROVIDER_CABINET=Object.freeze({mount,eligible,canSubmit,normalizePhone,imageInfo});
})();
