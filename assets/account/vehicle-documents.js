/* Private document cabinet; separate from the service-history controller. */
(function(){
'use strict';
const categories=Object.freeze({mandatory_insurance:'İcbari sığorta',casco:'KASKO',registration:'Texniki pasport',inspection:'Texniki baxış',other:'Digər sənəd'});
const R='id,vehicle_id,category,title,issuer,document_number,issued_on,expires_on,notes,created_at';
const A='id,record_id,vehicle_id,owner_id,bucket_id,storage_path,original_name,mime_type,size_bytes,state,created_at';
const BUCKET='vehicle-document-evidence',TABLE='vehicle_document_records',FILES='vehicle_document_attachments';
const types={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','application/pdf':'pdf'};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button=(name,label,id='')=>`<button type="button" data-doc-action="${name}" data-id="${esc(id)}">${label}</button>`;
const label=(r)=>r.title||categories[r.category]||'Sənəd';
const fields=[['title','Sənədin adı','text',120],['issuer','Sığorta şirkəti / sənədi verən qurum','text',160],['document_number','Sənəd / polis nömrəsi','text',100],['issued_on','Verilmə / başlanğıc tarixi','date',null],['expires_on','Bitmə tarixi','date',null]];
const status=r=>r.expires_on?(r.expires_on<window.AUSTA_MAINTENANCE.calendarDate()?'Müddəti bitib':r.expires_on===window.AUSTA_MAINTENANCE.calendarDate()?'Bu gün bitir':'Bitmə tarixi keçməyib'):'';
function normalize(input){
 if(!Object.hasOwn(categories,input.category))throw Error('Sənəd növünü seçin.');
 const p={category:input.category};
 for(const [key,,type,max] of fields){const value=String(input[key]||'').trim();if(type==='date'){if(value&&!window.AUSTA_MAINTENANCE.validDate(value))throw Error('Tarixi yoxlayın.');p[key]=value||null;}else{if(value.length>max)throw Error('Mətn çox uzundur.');p[key]=value;}}
 p.notes=String(input.notes||'').trim();if(p.notes.length>2000||(p.issued_on&&p.expires_on&&p.expires_on<p.issued_on))throw Error('Qeyd və bitmə tarixini yoxlayın.');return p;
}
async function validate(file){
 if(!file||!Object.hasOwn(types,file.type)||file.size<1||file.size>10485760)throw Error('JPEG, PNG, WebP və ya PDF seçin (ən çox 10 MB).');
 const b=new Uint8Array(await file.slice(0,12).arrayBuffer()),ascii=(a,z)=>String.fromCharCode(...b.slice(a,z));
 const good=file.type==='image/jpeg'?b[0]===255&&b[1]===216&&b[2]===255:file.type==='image/png'?b[0]===137&&ascii(1,4)==='PNG'&&b[4]===13&&b[5]===10&&b[6]===26&&b[7]===10:file.type==='image/webp'?ascii(0,4)==='RIFF'&&ascii(8,12)==='WEBP':ascii(0,5)==='%PDF-';
 if(!good||(file.type==='application/pdf'&&!(await file.slice(-1024).text()).includes('%%EOF')))throw Error('Faylın məzmunu seçilən növə uyğun deyil.');
 return {original_name:(file.name||'sənəd').replace(/[\x00-\x1f\x7f]/g,'').replace(/[\\/]/g,'_').slice(0,200)||'sənəd',mime_type:file.type,size_bytes:file.size};
}
let active=null;
function mount(host){
 if(active?.host===host&&host?.isConnected)return;
 active?.dispose();active=null;if(!host)return;
 const api=window.AUSTA_VEHICLE_DATA.create();let epoch=0,ctx=null,disposed=false,busy=false,vehicles=[],vehicleId='',rows=[],selected=null,files=[],mode='list',form={},error='',notice='',previewUrl='',limit=30;
 const live=t=>!disposed&&host.isConnected&&t===epoch;
 const clearPreview=()=>{if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl='';}};
 const dispose=()=>{disposed=true;epoch++;clearPreview();host.onclick=host.onchange=host.onsubmit=null;host.replaceChildren();api.dispose();};
 active={host,dispose};
 function render(){
  if(disposed||!host.isConnected)return;
  host.innerHTML=`<div class="vg-root" aria-busy="${busy}">${error?`<p class="vg-message" role="alert">${esc(error)}</p>`:''}${notice?`<p role="status">${esc(notice)}</p>`:''}${busy?'<p role="status">Gözləyin…</p>':''}
  ${!ctx?button('refresh','Yenidən yoxla'):!vehicles.length?'<p>Əvvəlcə Avtomobillərim bölməsində avtomobil əlavə edin.</p><button type="button" data-page-open="vehicles">Avtomobillərim</button>':
  `<label>Avtomobil<select data-doc-vehicle>${vehicles.map(v=>`<option value="${esc(v.id)}" ${vehicleId===v.id?'selected':''}>${esc([v.make,v.model,v.year,v.plate_number].filter(Boolean).join(' · '))}${v.is_active?'':' (Arxiv)'}</option>`).join('')}</select></label>
  ${mode==='form'?`<form data-doc-form><div class="vg-form"><label>Sənəd növü<select name="category">${Object.entries(categories).map(([key,title])=>`<option value="${key}" ${form.category===key?'selected':''}>${title}</option>`).join('')}</select></label>${fields.map(([key,title,type,max])=>`<label>${title}<input name="${key}" type="${type}" value="${esc(form[key])}" ${max?'maxlength="'+max+'"':''}></label>`).join('')}<label class="vg-full">Qeydlər<textarea name="notes" maxlength="2000">${esc(form.notes)}</textarea></label></div><p>Yalnız sənəd növünü seçmək kifayətdir. Şəkil və PDF-i saxladıqdan sonra əlavə edə bilərsiniz.</p><div class="vg-toolbar"><button type="submit">Saxla</button>${button('list','Ləğv et')}</div></form>`:
  mode==='files'&&selected?`<div class="vg-toolbar">${button('list','← Sənədlər')}${button('edit','Redaktə et',selected.id)}</div><h2>${esc(label(selected))}</h2><label>Şəkil və ya PDF əlavə et<input data-doc-file type="file" accept="image/jpeg,image/png,image/webp,application/pdf" ${files.length>=5?'disabled':''}></label><small>Ən çox 5 fayl, hər biri 10 MB.</small><ul class="vg-files">${files.map(a=>`<li><div><strong>${esc(a.original_name)}</strong><small>${a.state==='ready'?'Hazırdır':'Yükləmə tamamlanmayıb'} · ${Math.ceil(Number(a.size_bytes)/1024)} KB</small></div><div>${a.state==='ready'?button('open',a.mime_type==='application/pdf'?'PDF endir':'Şəkli aç',a.id):''}${button('remove-file','Sil',a.id)}</div></li>`).join('')||'<li>Fayl yoxdur.</li>'}</ul><div data-doc-preview></div>`:
  `<div class="vg-toolbar">${button('new','＋ Sənəd əlavə et')}${button('refresh','Yenilə')}</div><ol class="vg-timeline">${rows.slice(0,limit).map(r=>`<li><article><header><strong>${esc(label(r))}</strong><span>${esc(categories[r.category])}</span></header><small>Əlavə edilib: ${esc(r.created_at.slice(0,10))}</small>${r.issuer?`<p>${esc(r.issuer)}</p>`:''}${r.document_number?`<p>Nömrə: ${esc(r.document_number)}</p>`:''}${r.issued_on?`<p>Başlanğıc: ${esc(r.issued_on)}</p>`:''}${r.expires_on?`<p>Bitmə: ${esc(r.expires_on)} · ${esc(status(r))}</p>`:''}${r.notes?`<p class="vg-preserve">${esc(r.notes)}</p>`:''}<div class="vg-toolbar">${button('files','Şəkillər / PDF',r.id)}${button('edit','Redaktə et',r.id)}${button('delete','Sil',r.id)}</div></article></li>`).join('')||'<li class="vg-empty">Bu avtomobil üçün sənəd əlavə edilməyib.</li>'}</ol>${rows.length>limit?button('more','Daha çox'):''}`}`}</div>`;
  if(busy)host.querySelectorAll('button,input,select,textarea').forEach(el=>el.disabled=true);
 }
 async function query(c,q){const r=await q;api.current(c);if(r.error)throw Error('Sənəd əməliyyatı alınmadı. İcazə və bağlantını yoxlayın.');return r.data;}
 async function single(c,q){const r=await query(c,q.single());if(!r)throw Error('Sənəd tapılmadı.');return r;}
 async function getRows(c){return query(c,c.client.from(TABLE).select(R).eq('vehicle_id',vehicleId).order('created_at',{ascending:false}).order('id',{ascending:false}).range(0,limit));}
 async function getFiles(c,id){return query(c,c.client.from(FILES).select(A).eq('record_id',id).eq('owner_id',c.userId).order('created_at').order('id'));}
 function checkFile(c,a){if(a.owner_id!==c.userId||a.bucket_id!==BUCKET||a.storage_path!==[c.userId,a.vehicle_id,a.record_id,a.id+'.'+types[a.mime_type]].join('/'))throw Error('Fayl sahiblik yoxlamasından keçmədi.');}
 async function remove(c,a){checkFile(c,a);await api.guard(c);await single(c,c.client.from(FILES).update({state:'deleting'}).eq('id',a.id).eq('owner_id',c.userId).select(A));await api.guard(c);const r=await c.client.storage.from(BUCKET).remove([a.storage_path]);api.current(c);if(r.error)throw Error('Fayl silinmədi. Yenidən cəhd edin.');await api.guard(c);await single(c,c.client.from(FILES).delete().eq('id',a.id).eq('owner_id',c.userId).select('id'));}
 async function run(fn){if(busy||disposed)return;const t=++epoch;busy=true;error='';notice='';clearPreview();render();try{const c=await api.context();if(!live(t))return;if(ctx&&ctx.userId!==c.userId)throw Error('Hesab dəyişib.');ctx=c;await fn(c,t);api.current(c);}catch(e){if(live(t))error=e.message||'Əməliyyat alınmadı.';}finally{if(live(t)){busy=false;render();}}}
 function restart(){epoch++;busy=false;ctx=null;vehicles=[];vehicleId='';rows=[];selected=null;files=[];mode='list';form={};clearPreview();render();setTimeout(()=>{if(!disposed&&host.isConnected)void refresh();},0);}
 async function refresh(){await run(async(c,t)=>{const cars=await query(c,c.client.from('vehicles').select('id,make,model,year,plate_number,is_active').eq('user_id',c.userId).order('is_active',{ascending:false}).order('created_at',{ascending:false}).limit(1000));if(!live(t))return;vehicles=cars;vehicleId=cars.some(v=>v.id===vehicleId)?vehicleId:cars[0]?.id||'';const next=vehicleId?await getRows(c):[];if(live(t)){rows=next;mode='list';selected=null;files=[];}});}
 api.onAuthChange(restart);
 host.onclick=async event=>{const b=event.target.closest?.('[data-doc-action]');if(!b||busy)return;const action=b.dataset.docAction,id=b.dataset.id,r=rows.find(x=>x.id===id)|| (selected?.id===id?selected:null),a=files.find(x=>x.id===id);
  if(action==='refresh')return refresh();if(action==='list'){mode='list';selected=null;clearPreview();render();return;}
  if(action==='more'){limit+=30;return run(async(c,t)=>{const next=await getRows(c);if(live(t))rows=next;});}
  if(action==='new'||action==='edit'){if(action==='edit'&&!r)return;selected=r||null;form=r?{...r}:{category:'mandatory_insurance'};mode='form';clearPreview();render();return;}
  if(action==='files'&&r)return run(async(c,t)=>{const next=await getFiles(c,r.id);if(live(t)){selected=r;files=next;mode='files';}});
  if(action==='delete'&&r&&await window.AUSTA_ACCOUNT_FEEDBACK?.confirm({title:'Sənədi sil',message:'Sənəd və ona aid fayllar silinsin?',confirmLabel:'Sil',danger:true}))return run(async(c,t)=>{for(const f of await getFiles(c,r.id))await remove(c,f);await api.guard(c);await single(c,c.client.from(TABLE).delete().eq('id',r.id).eq('vehicle_id',vehicleId).select('id'));const next=await getRows(c);if(live(t)){rows=next;selected=null;mode='list';}});
  if(action==='remove-file'&&a&&await window.AUSTA_ACCOUNT_FEEDBACK?.confirm({title:'Faylı sil',message:'Fayl silinsin?',confirmLabel:'Sil',danger:true}))return run(async(c,t)=>{await remove(c,a);const next=await getFiles(c,a.record_id);if(live(t))files=next;});
  if(action==='open'&&a&&a.state==='ready'){let blob,openedEpoch,openedOwner;await run(async(c,t)=>{const fresh=await single(c,c.client.from(FILES).select(A).eq('id',a.id).eq('owner_id',c.userId).eq('state','ready'));checkFile(c,fresh);await api.guard(c);const response=await c.client.storage.from(BUCKET).download(fresh.storage_path,{cacheNonce:crypto.randomUUID()},{cache:'no-store'});await api.guard(c);if(response.error||!response.data)throw Error('Fayl açıla bilmədi.');if(live(t)){blob=response.data;openedEpoch=t;openedOwner=c.userId;}});if(!blob||!live(openedEpoch)||ctx?.userId!==openedOwner)return;previewUrl=URL.createObjectURL(blob);if(a.mime_type==='application/pdf'){const link=document.createElement('a');link.href=previewUrl;link.download=a.original_name;link.click();}else{const img=document.createElement('img');img.src=previewUrl;img.alt='Sənədin şəkli';img.style.cssText='max-width:100%;max-height:560px;object-fit:contain';host.querySelector('[data-doc-preview]')?.append(img);}return;}
 };
 host.onsubmit=event=>{if(!event.target.matches('[data-doc-form]'))return;event.preventDefault();if(busy)return;form=Object.fromEntries(new FormData(event.target));const old=selected;return run(async(c,t)=>{const p=normalize(form);await api.guard(c);const r=await single(c,(old?c.client.from(TABLE).update(p).eq('id',old.id).eq('vehicle_id',vehicleId):c.client.from(TABLE).insert({...p,vehicle_id:vehicleId})).select(R));if(!live(t))return;selected=r;mode='files';notice='Sənəd saxlanıldı.';const next=await getFiles(c,r.id);const list=await getRows(c);if(live(t)){rows=list;files=next;}});};
 host.onchange=event=>{if(busy)return;if(event.target.matches('[data-doc-vehicle]')){vehicleId=event.target.value;limit=30;rows=[];selected=null;files=[];mode='list';return refresh();}if(!event.target.matches('[data-doc-file]')||!selected)return;const file=event.target.files?.[0],recordId=selected.id;if(!file)return;return run(async(c,t)=>{const input=await validate(file);await api.guard(c);const a=await single(c,c.client.from(FILES).insert({...input,record_id:recordId}).select(A));checkFile(c,a);try{await api.guard(c);const response=await c.client.storage.from(BUCKET).upload(a.storage_path,file,{contentType:file.type,cacheControl:'0',upsert:false});api.current(c);if(response.error)throw Error('Fayl yüklənmədi.');await api.guard(c);await single(c,c.client.from(FILES).update({state:'ready'}).eq('id',a.id).eq('owner_id',c.userId).select(A));}catch(e){try{await remove(c,a);}catch{}throw e;}finally{const next=await getFiles(c,recordId);if(live(t))files=next;}});};
 void refresh();
}
window.AUSTA_VEHICLE_DOCUMENTS=Object.freeze({mount,normalize,validate});
})();
