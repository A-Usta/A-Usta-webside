/* V4.38.2 — Admin-only business verification queue. No privileged browser key. */
(function(){
'use strict';
const sectors={dealer:'Avtosalon',service:'Avtoservis',rent:'Rent a Car',moto:'Moto / Moped',leasing:'Lizinq',insurance:'Sığorta',sober_driver:'Ayıq sürücü'};
const labels={submitted:'Göndərilib',under_review:'Baxışdadır',approved:'Təsdiqlənib',rejected:'İmtina edilib'};
const docLabels={identity_document:'Şəxsiyyət sənədi',tax_registration:'Vergi qeydiyyatı sənədi',business_registration:'Biznes qeydiyyatı sənədi',authorization_document:'Səlahiyyət sənədi',official_dealer_proof:'Rəsmi diler sənədi'};
const el=(tag,content)=>{const e=document.createElement(tag);if(content!==undefined)e.textContent=content;return e;};
const button=(label,fn)=>{const b=el('button',label);b.type='button';b.addEventListener('click',fn);return b;};
let mounted=null;
function clear(){if(mounted){mounted.remove();mounted=null;}}
async function mount(owner){
 const page=document.getElementById('austa-admin-kyc'),sb=window.AUSTA_SUPABASE;
 if(!page||!owner||!sb){clear();return;}
 if(mounted?.isConnected&&mounted.dataset.owner===owner)return;
 clear();const pane=el('section');pane.id='austa-business-review-admin';pane.dataset.owner=owner;mounted=pane;
 // Never render KYC records for an unverified session or an inactive admin.
 const alive=()=>pane.isConnected&&mounted===pane&&pane.dataset.owner===owner;
 const actor=async()=>{const r=await sb.auth.getUser();if(!alive()||r.error||r.data?.user?.id!==owner)throw Error('Hesab dəyişib.');
  const p=await sb.from('profiles').select('role,is_active').eq('id',owner).maybeSingle();if(!alive()||p.error||p.data?.role!=='admin'||p.data?.is_active!==true)throw Error('Admin icazəsi yoxdur.');
 };
 const rpc=async(name,args)=>{await actor();const r=await sb.rpc(name,args);if(r.error)throw r.error;await actor();return r.data;};
 const styleId='austa-business-review-admin-style';
 if(!document.getElementById(styleId)){const style=el('style');style.id=styleId;style.textContent='#austa-business-review-admin{margin:24px 0;padding:20px;border:1px solid #e1e3e8;border-radius:14px;background:#fff;color:#202124}#austa-business-review-admin header{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px}#austa-business-review-admin article{margin:12px 0;padding:16px;border:1px solid #e1e3e8;border-radius:10px;overflow-wrap:anywhere}#austa-business-review-admin button,#austa-business-review-admin select,#austa-business-review-admin textarea{font:inherit;padding:8px;border:1px solid #cbd5ce;border-radius:6px;background:#fff;color:#1b392a}#austa-business-review-admin button{cursor:pointer}#austa-business-review-admin button:disabled{opacity:.5}#austa-business-review-admin textarea{display:block;width:100%;box-sizing:border-box;margin:8px 0}#austa-business-review-admin .bra-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}#austa-business-review-admin .bra-note{background:#f3f6f4;border-radius:8px;padding:10px}';document.head.append(style);}
 const head=el('header'),title=el('h2','Biznes təsdiqləri'),controls=el('div'),filter=el('select'),status=el('p','Yüklənir…'),list=el('div'),nav=el('div');
 controls.className='bra-row';nav.className='bra-row';status.setAttribute('role','status');
 filter.setAttribute('aria-label','Müraciət statusu');for(const [v,l] of [['pending','Gözləyən'],['approved','Təsdiqlənmiş'],['rejected','İmtina edilmiş']]){const opt=el('option',l);opt.value=v;filter.append(opt);}
 let offset=0,busy=false,version=0;
 const refresh=button('Yenilə',()=>void load()),prev=button('Əvvəlki',()=>{offset=Math.max(0,offset-50);void load();}),next=button('Növbəti',()=>{offset+=50;void load();});
 controls.append(filter,refresh);head.append(title,controls);nav.append(prev,next);
 pane.append(head,el('p','İlkin texniki yoxlama avtomatikdir. Dövlət reyestri və nümayəndə səlahiyyəti rəsmi mənbədən doğrulanmadan təsdiq verməyin.'),status,list,nav);
 pane.hidden=true;page.append(pane);
 function card(row){
  const node=el('article'),info=el('p',sectors[row.sector]||row.business_type||'Biznes'),heading=el('h3',row.display_name||row.legal_name||'Biznes müraciəti'),note=el('p',row.review_reason||'Yoxlama qeydə alınmayıb.');
  info.textContent+=' · '+(labels[row.application_status]||row.application_status);note.className='bra-note';node.append(heading,info);
  for(const [label,val] of [['Hüquqi ad',row.legal_name],['VÖEN',row.tax_id],['Nümayəndə',row.representative_name],['Telefon',row.phone],['Ünvan',row.address],['Göndərilib',row.submitted_at?new Date(row.submitted_at).toLocaleString('az-AZ',{timeZone:'Asia/Baku'}):'']])if(val)node.append(el('p',label+': '+val));
  if(row.decision_reason)node.append(el('p','Qərarın səbəbi: '+row.decision_reason));node.append(note);
  const files=el('div'),docsButton=button('Sənədləri göstər',async()=>{docsButton.disabled=true;files.replaceChildren(el('p','Sənədlər yüklənir…'));try{
   await actor();const r=await sb.from('seller_verification_documents').select('id,document_type,storage_bucket,storage_path,original_file_name').eq('application_id',row.application_id).eq('seller_profile_id',row.seller_profile_id).order('created_at',{ascending:true});
   if(r.error)throw r.error;await actor();if(!node.isConnected)return;files.replaceChildren();
   for(const d of r.data||[]){if(d.storage_bucket!=='seller-verification')continue;const entry=el('div');entry.className='bra-row';entry.append(el('span',(docLabels[d.document_type]||'Sənəd')+' · '+(d.original_file_name||'')));const open=button('Məxfi fayla bax',async()=>{open.disabled=true;try{await actor();const url=await sb.storage.from('seller-verification').createSignedUrl(d.storage_path,120);if(url.error||!url.data?.signedUrl)throw Error('Fayl açıla bilmədi.');await actor();if(!node.isConnected)return;const anchor=el('a','Faylı aç (2 dəqiqə)');anchor.href=url.data.signedUrl;anchor.target='_blank';anchor.rel='noopener noreferrer';entry.append(anchor);open.remove();}catch{if(node.isConnected)status.textContent='Məxfi fayl açıla bilmədi.';}finally{open.disabled=false;}});entry.append(open);files.append(entry);}
   if(!files.childElementCount)files.append(el('p','Sənəd tapılmadı.'));
  }catch{if(node.isConnected)files.replaceChildren(el('p','Sənədlər yüklənmədi.'));}finally{docsButton.disabled=false;}});
  node.append(docsButton,files);
  if(!['submitted','under_review'].includes(row.application_status))return node;
  const reason=el('textarea');reason.maxLength=1000;reason.placeholder='Qərarın səbəbini qeyd edin (3–1000 simvol)';reason.setAttribute('aria-label','Qərarın səbəbi');
  const confirmLabel=el('label'),confirm=el('input');confirm.type='checkbox';confirmLabel.append(confirm,document.createTextNode(' Rəsmi qeydiyyatı və nümayəndə səlahiyyətini yoxladım.'));
  const actions=el('div');actions.className='bra-row';
  const decision=async(kind)=>{if(busy||!node.isConnected)return;if(kind!=='start'&&(reason.value.trim().length<3||(kind==='approve'&&!confirm.checked))){status.textContent='Səbəbi yazın; təsdiq üçün rəsmi yoxlamanı təsdiqləyin.';return;}
   if(kind!=='start'&&!window.confirm(kind==='approve'?'Biznesi təsdiqləmək istəyirsiniz?':'Müraciətə imtina vermək istəyirsiniz?'))return;
   busy=true;actions.querySelectorAll('button').forEach(b=>b.disabled=true);try{const result=await rpc('austa_admin_business_decision',{p_application_id:row.application_id,p_decision:kind,p_reason:reason.value.trim()});if(result?.success!==true||result.application_id!==row.application_id)throw Error('Qərar təsdiqlənmədi.');status.textContent='Qərar qeydə alındı.';await load();}catch(e){if(alive())status.textContent=e?.message||'Qərar saxlanmadı.';}finally{busy=false;actions.querySelectorAll('button').forEach(b=>b.disabled=false);}
  };
  if(row.application_status==='submitted')actions.append(button('Baxışa götür',()=>void decision('start')));
  actions.append(button('Təsdiqlə',()=>void decision('approve')),button('İmtina et',()=>void decision('reject')));node.append(reason,confirmLabel,actions);return node;
 }
 async function load(){const token=++version;status.textContent='Yüklənir…';list.replaceChildren();try{const rows=await rpc('austa_admin_business_review_queue',{p_status:filter.value,p_offset:offset});if(!alive()||token!==version)return;if(!Array.isArray(rows))throw Error('Müraciətlər yüklənmədi.');pane.hidden=false;rows.forEach(r=>list.append(card(r)));status.textContent=rows.length?rows.length+' müraciət göstərilir.':'Bu statusda müraciət yoxdur.';prev.disabled=offset===0;next.disabled=rows.length<50;}catch(e){if(alive()&&token===version){list.replaceChildren();pane.hidden=false;status.textContent=e?.message||'Müraciətlər yüklənmədi.';prev.disabled=next.disabled=true;}}}
 filter.addEventListener('change',()=>{offset=0;void load();});await load();
}
window.AUSTA_BUSINESS_REVIEW_ADMIN=Object.freeze({mount,clear});
})();
