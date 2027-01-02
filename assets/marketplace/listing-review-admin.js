/* Shared moderation queue: WEB admin page, responsive for mobile browsers.
   All authorization, revision checks and signed media are server-enforced. */
(function(){
'use strict';
const categories={cars:'Avtomobillər',rent:'Rent a Car',parts:'Ehtiyat hissələri',accessories:'Aksesuarlar',moto:'Moto / Moped',special:'Xüsusi texnika',bus:'Avtobuslar',water:'Su nəqliyyatı',caravan:'Karavan',trailer:'Qoşqular',plate:'Qeydiyyat nişanları',service:'Avtoservis',usta:'Usta',dealer:'Avtosalon',leasing:'Lizinq',insurance:'Sığorta',sober_driver:'Ayıq sürücü'};
const findings={match:'Uyğun görünür',mismatch:'Uyğunsuzluq ehtimalı',uncertain:'Qeyri-müəyyən',none:'Problem aşkarlanmadı',screenshot:'Ekran şəkli',advertising:'Uyğunsuz reklam',unrelated:'Aidiyyətsiz məzmun',unsafe:'Təhlükəli məzmun',poor_quality:'Aşağı keyfiyyət',unavailable:'AI yoxlaması əlçatan deyil'};
const vision={pending:'Server yoxlaması gözlənilir',match:'AI uyğunluq ehtimalını qeyd etdi — admin təsdiqi lazımdır',manual_required:'Əl ilə ciddi baxış tələb olunur'};
const labels={brand:'Marka',model:'Model',year:'Buraxılış ili',price:'Qiymət',daily_price:'Günlük qiymət',description:'Təsvir',title:'Başlıq',name:'Ad',dealer_name:'Salon',listing_type:'Elan növü',category:'Kateqoriya',region:'Şəhər',district:'Rayon',address:'Ünvan',details:'Əlavə məlumatlar',color:'Rəng',mileage:'Yürüş',fuel_type:'Yanacaq',transmission:'Sürətlər qutusu',body_type:'Ban növü',specialty:'İxtisas',services:'Xidmətlər',working_hours:'İş saatları',about:'Haqqında'};
const el=(tag,value)=>{const n=document.createElement(tag);if(value!=null)n.textContent=String(value);return n;};
const button=(label,fn)=>{const n=el('button',label);n.type='button';n.onclick=fn;return n;};
let mounted=null,deniedPage=null,deniedOwner=null;
function clear(){mounted?.remove();mounted=null;}
async function mount(owner){
 const page=document.getElementById('austa-admin-kyc'),sb=window.AUSTA_SUPABASE;
 if(!page||!owner||!sb){clear();return;}
 if(mounted?.isConnected&&mounted.dataset.owner===owner||deniedPage===page&&deniedOwner===owner)return;
 clear();const pane=el('section');pane.id='austa-listing-review-admin';pane.dataset.owner=owner;mounted=pane;page.append(pane);
 pane.hidden=true;
 const alive=()=>mounted===pane&&pane.isConnected;
 const actor=async()=>{const u=await sb.auth.getUser();if(!alive()||u.error||u.data?.user?.id!==owner)throw Error('Hesab dəyişib.');const p=await sb.from('profiles').select('role,is_active').eq('id',owner).maybeSingle();if(!alive()||p.error||p.data?.role!=='admin'||p.data?.is_active!==true)throw Error('Admin icazəsi yoxdur.');};
 const rpc=async(name,args)=>{await actor();const r=await sb.rpc(name,args);if(r.error)throw Error('Əməliyyat alınmadı. Siyahını yeniləyin.');await actor();return r.data;};
 try{await actor();}catch{if(alive()){deniedPage=page;deniedOwner=owner;clear();}return;}
 const css=el('style');css.textContent='#austa-listing-review-admin{padding:18px;margin:20px 0;border:1px solid #d7e2dc;border-radius:14px;background:#fff;color:#17352d}#austa-listing-review-admin article{border-top:1px solid #e4ebe7;padding:16px 0;overflow-wrap:anywhere}#austa-listing-review-admin .lr-controls{display:flex;flex-wrap:wrap;gap:8px;align-items:center}#austa-listing-review-admin button,#austa-listing-review-admin select,#austa-listing-review-admin textarea{font:inherit;border:1px solid #b4c8bc;border-radius:7px;padding:9px;background:#fff;color:#17352d}#austa-listing-review-admin button{cursor:pointer}#austa-listing-review-admin button:disabled{opacity:.45;cursor:default}#austa-listing-review-admin textarea{box-sizing:border-box;width:100%;margin:8px 0}#austa-listing-review-admin .lr-media{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px}#austa-listing-review-admin img,#austa-listing-review-admin video{width:100%;max-height:280px;object-fit:contain;background:#edf2ee;border-radius:8px}#austa-listing-review-admin dl{display:grid;grid-template-columns:minmax(90px,1fr) 2fr;gap:8px}#austa-listing-review-admin dd{margin:0;white-space:pre-wrap}';pane.append(css);
 const title=el('h2','Elan moderasiyası'),controls=el('div'),status=el('p'),list=el('div'),statusFilter=el('select'),cat=el('select');controls.className='lr-controls';status.setAttribute('role','status');
 const option=(s,v,l)=>{const o=el('option',l);o.value=v;s.append(o);};
 option(statusFilter,'pending','Gözləyən');option(statusFilter,'approved','Təsdiqlənmiş');option(statusFilter,'rejected','İmtina edilmiş');option(cat,'','Bütün kateqoriyalar');Object.entries(categories).forEach(([v,l])=>option(cat,v,l));
 statusFilter.setAttribute('aria-label','Elan statusu');cat.setAttribute('aria-label','Kateqoriya');
 let offset=0,version=0;
 const prev=button('Əvvəlki',()=>{offset=Math.max(0,offset-30);void load();}),next=button('Növbəti',()=>{offset+=30;void load();});
 controls.append(statusFilter,cat,button('Yenilə',()=>void load()),prev,next);pane.append(title,controls,status,list);pane.hidden=false;
 statusFilter.onchange=cat.onchange=()=>{offset=0;void load();};
// V4.74: on-demand advisory risk dashboard; it never makes a payment or account decision.
 const riskTitle=el('h2','Risk və təhlükəsizlik'),riskPane=el('section'),riskBody=el('div'),riskStatus=el('p'),riskDetail=el('p');
 riskPane.hidden=true;riskStatus.setAttribute('role','status');riskDetail.setAttribute('role','status');
 let riskVersion=0;
 const sourceNames={vehicle:'Avtomobil',marketplace:'Marketplace',service_provider:'Xidmət',auto_dealer:'Avtosalon'};
 const riskSource=el('select');riskSource.setAttribute('aria-label','Elan növü');Object.entries(sourceNames).forEach(([v,l])=>option(riskSource,v,l));
 const riskId=el('input');riskId.type='text';riskId.placeholder='Elan ID (UUID)';riskId.setAttribute('aria-label','Elan ID');riskId.maxLength=36;
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 const riskControls=el('div');riskControls.className='lr-controls';
 const reloadRisk=button('Risk siyahısını yenilə',()=>void loadRisk());
 const checkRisk=button('Elanı yoxla',()=>void checkSignals(riskSource.value,riskId.value.trim(),riskDetail));
 const openRisk=button('Risk panelini aç',()=>{riskPane.hidden=!riskPane.hidden;openRisk.textContent=riskPane.hidden?'Risk panelini aç':'Risk panelini bağla';if(riskPane.hidden){riskVersion++;riskBody.replaceChildren();riskStatus.textContent=riskDetail.textContent='';riskId.value='';}else void loadRisk();});
 riskControls.append(reloadRisk,riskSource,riskId,checkRisk);
 riskPane.append(el('p','Bunlar yalnız yoxlama siqnallarıdır. Heç bir hesab və ya ödəniş avtomatik bloklanmır.'),riskControls,riskStatus,riskDetail,riskBody);
 pane.append(riskTitle,openRisk,riskPane);
 function riskCount(v){return Number.isSafeInteger(Number(v))&&Number(v)>=0?String(Number(v)):'—';}
 function section(title,rows,render){const a=el('article');a.append(el('h3',title));if(!rows.length)a.append(el('p','Siqnal aşkarlanmadı.'));for(const row of rows)render(a,row);riskBody.append(a);}
 async function loadRisk(){
  const token=++riskVersion;riskBody.replaceChildren();riskDetail.textContent='';riskStatus.textContent='Risk siqnalları yoxlanılır…';reloadRisk.disabled=true;
  try{
   const data=await rpc('austa_admin_fraud_overview',{p_limit:25});
   if(!alive()||riskPane.hidden||token!==riskVersion)return;
   if(!data||!['accounts','payments','test_payments','listings'].every(k=>Array.isArray(data[k])&&data[k].length<=25))throw Error();
   section('Hesab fəaliyyəti',data.accounts,(a,r)=>a.append(el('p','Hesab '+r.account_id+' · 24 saatda sessiya: '+riskCount(r.sessions_24h)+' · cari şikayət pəncərəsi: '+riskCount(r.reports_current_window)+(r.inactive_recent_session?' · deaktiv hesabın son sessiyası':''))));
   const payment=(a,r,test)=>a.append(el('p','Hesab '+r.account_id+' · 24 saatda qeyd: '+riskCount(r.records_24h)+' · uğursuz: '+riskCount(r.failed_24h)+' · gözləyən: '+riskCount(r.pending_24h)+(test?'':' · geri qaytarılan: '+riskCount(r.refunded_24h)+(r.reference_collision?' · təkrar provayder istinadı yoxlanmalıdır':''))));
   section('Əsas ödəniş qeydləri',data.payments,(a,r)=>payment(a,r,false));
   section('Bank TEST əməliyyatları (ayrıca)',data.test_payments,(a,r)=>payment(a,r,true));
   section('Elan şikayətləri',data.listings,(a,r)=>{const box=el('div'),note=el('p');box.append(el('p',(sourceNames[r.listing_source]||'Elan')+' · '+r.listing_id+' · şikayət: '+riskCount(r.report_count)+' · şübhə: '+riskCount(r.suspected_report_count)),button('Risk siqnalları',()=>void checkSignals(r.listing_source,r.listing_id,note)),note);a.append(box);});
   riskStatus.textContent='Son 24 saatın hesab və ödəniş qeydləri; elan şikayətləri son 30 gün.';
  }catch{if(alive()&&token===riskVersion){riskBody.replaceChildren();riskStatus.textContent='Risk siyahısı əlçatan deyil. Yeniləyin.';}}
  finally{if(alive()&&token===riskVersion)reloadRisk.disabled=false;}
 }
 async function checkSignals(source,id,note){
  if(!sourceNames[source]||!uuid.test(id)){note.textContent='Elan növü və ID düzgün deyil.';return;}
  const token=riskVersion;note.textContent='Yoxlanılır…';
  try{const rows=await rpc('austa_admin_fraud_signals',{p_source:source,p_listing_id:id});if(!alive()||riskPane.hidden||token!==riskVersion||!note.isConnected)return;
   if(!Array.isArray(rows)||rows.length>1)throw Error();const r=rows[0];
   note.textContent=r?'Şikayət: '+riskCount(r.report_count)+' · şübhə: '+riskCount(r.suspected_report_count)+' · qiymət azalması: '+(r.price_drop_review?'yoxlanmalıdır':'siqnal yoxdur')+' · VIN: '+(r.duplicate_vin_review?'yoxlanmalıdır':'siqnal yoxdur'):'Elan əlçatan deyil.';
  }catch{if(alive()&&token===riskVersion){riskBody.replaceChildren();riskDetail.textContent='';riskStatus.textContent='Risk məlumatı əlçatan deyil. Yeniləyin.';}}
 }

 // V4.76: aggregate management dashboard, fetched only on demand.
 const analyticsTitle=el('h2','İdarəetmə və biznes analitikası'),analyticsPane=el('section'),analyticsControls=el('div'),analyticsStatus=el('p'),analyticsBody=el('div');
 analyticsPane.hidden=true;analyticsControls.className='lr-controls';analyticsStatus.setAttribute('role','status');
 let analyticsVersion=0,analyticsDays=30;
 const periods=el('select');periods.setAttribute('aria-label','Analitika dövrü');for(const d of [7,30,90])option(periods,String(d),d+' gün');periods.value='30';
 const analyticsReload=button('Statistikanı yenilə',()=>void loadAnalytics());
 const analyticsOpen=button('Analitika panelini aç',()=>{analyticsPane.hidden=!analyticsPane.hidden;analyticsOpen.textContent=analyticsPane.hidden?'Analitika panelini aç':'Analitika panelini bağla';if(analyticsPane.hidden){analyticsVersion++;analyticsBody.replaceChildren();analyticsStatus.textContent='';}else void loadAnalytics();});
 periods.onchange=()=>{analyticsDays=Number(periods.value);void loadAnalytics();};
 analyticsControls.append(periods,analyticsReload);analyticsPane.append(analyticsControls,analyticsStatus,analyticsBody);
 pane.prepend(analyticsTitle,analyticsOpen,analyticsPane);
 const metrics=[['accounts','Yeni hesablar'],['listings','İlk dəfə dərc olunan elanlar'],['orders','Yeni sifarişlər'],['completed_orders','Həmin sifarişlərdən tamamlanan'],['cancelled_orders','Həmin sifarişlərdən ləğv edilən'],['sellers','Yeni satıcı profilləri'],['verified_sellers','Həmin profillərdən təsdiqlənmiş aktiv'],['paid_promotions','Ödənilmiş elan təşviqi qeydləri'],['promotion_minor','Ödənilmiş təşviq məbləği (AZN)'],['sandbox_checkouts','Bank TEST qeydləri (ayrıca)']];
 const validCount=v=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
 const metric=(r,k)=>k==='promotion_minor'?(r[k]/100).toFixed(2):String(r[k]);
 const groups=(title,data,labels)=>{const block=el('article');block.append(el('h3',title));for(const [key,label] of Object.entries(labels))block.append(el('p',label+': '+String(data[key]??0)));analyticsBody.append(block);};
 async function loadAnalytics(){
  const token=++analyticsVersion,days=analyticsDays;analyticsBody.replaceChildren();analyticsStatus.textContent='Statistika yüklənir…';analyticsReload.disabled=true;
  try{
   const data=await rpc('austa_admin_business_analytics',{p_days:days});
   if(!alive()||analyticsPane.hidden||token!==analyticsVersion)return;
   if(!data||data.period_days!==days||data.timezone!=='Asia/Baku'||!Array.isArray(data.daily)||data.daily.length!==days||!data.totals||!data.business_types||!data.listing_sources||!metrics.every(([k])=>validCount(data.totals[k])&&data.daily.every(r=>validCount(r[k])&&/^\d{4}-\d{2}-\d{2}$/.test(r.day)))||![...Object.values(data.business_types),...Object.values(data.listing_sources)].every(validCount))throw Error();
   const grid=el('div');grid.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px';
   for(const [key,label] of metrics){const card=el('div'),number=el('strong',metric(data.totals,key));card.style.cssText='border:1px solid #d7e2dc;border-radius:10px;padding:12px;background:#f6faf8';number.style.cssText='display:block;font-size:23px;color:#17352d;margin-top:6px';card.append(el('div',label),number);grid.append(card);}
   analyticsBody.append(grid,el('p','Təşviq məbləği uçot qeydidir; xalis gəlir və ya bank hesablaşması deyil. Bank TEST ayrıca göstərilir.'));
   groups('Yeni satıcı profilləri — növə görə',data.business_types,{dealer:'Avtosalon',store:'Mağaza',service:'Servis',usta:'Usta'});
   groups('İlk dərc — elan növünə görə',data.listing_sources,sourceNames);
   const daily=el('details');daily.append(el('summary','Gündəlik dinamika (Bakı vaxtı)'));
   const max=Math.max(1,...data.daily.map(r=>r.accounts+r.orders+r.listings));
   for(const r of data.daily){const row=el('div'),bar=el('div');row.style.cssText='margin:10px 0';bar.style.cssText='height:7px;border-radius:4px;background:#29856a;width:'+((r.accounts+r.orders+r.listings)/max*100).toFixed(2)+'%';row.append(el('p',r.day+' · Hesab: '+r.accounts+' · Elan: '+r.listings+' · Sifariş: '+r.orders),bar);daily.append(row);}
   analyticsBody.append(daily);analyticsStatus.textContent=days+' gün · Bakı vaxtı · cari statuslar və mövcud qeydlər.';
  }catch{if(alive()&&token===analyticsVersion){analyticsBody.replaceChildren();analyticsStatus.textContent='Statistika əlçatan deyil. Yenidən yoxlayın.';}}
  finally{if(alive()&&token===analyticsVersion)analyticsReload.disabled=false;}
 }
 async function detail(row,article,b){
  b.disabled=true;const token=version;const body=el('div'),note=el('p','Məlumatlar yoxlanılır…');body.append(note);article.append(body);
  try{
   await actor();const session=await sb.auth.getSession();if(!session.data?.session?.access_token||!alive())throw Error('Hesab dəyişib.');
   const base=window.AUSTA_ENVIRONMENT?.apiBase?.()||window.AUSTA_API_BASE;
   if(!base)throw Error('Server bağlantısı hazır deyil.');
   const endpoint=new URL('admin/listing-review/detail',base.endsWith('/')?base:base+'/');
   const r=await fetch(endpoint,{method:'POST',headers:{Authorization:'Bearer '+session.data.session.access_token,'Content-Type':'application/json'},body:JSON.stringify({source:row.source,listing_id:row.listing_id,revision:row.revision}),cache:'no-store',signal:AbortSignal.timeout(30000)});
   if(!r.ok)throw Error('Elanın media və detalları əlçatan deyil.');
   const data=await r.json();await actor();if(token!==version||!article.isConnected)return;
   note.textContent=vision[data.vision_status]||'Yoxlama vəziyyəti məlum deyil.';
   const fields=el('dl');
   for(const [key,val] of Object.entries(data.listing||{})){if(val==null||val===''||['id','owner_id','seller_profile_id','status','created_at','updated_at','published_at','first_published_at','promotion_type','promotion_started_at','promotion_until','last_boosted_at'].includes(key))continue;fields.append(el('dt',labels[key]||key.replaceAll('_',' ')),el('dd',typeof val==='object'?JSON.stringify(val,null,2):val));}
   body.append(fields);
   const grid=el('div');grid.className='lr-media';body.append(grid);
   const media=data.media||[];let photoIndex=0,failed=false,busy=false;const loaded=new Set();
   const confirm=el('input');confirm.type='checkbox';confirm.disabled=true;
   const lab=el('label',' Bütün elan məlumatlarını və şəkilləri/video məzmununu şəxsən yoxladım.');lab.prepend(confirm);
   const reason=el('textarea');reason.placeholder='İmtinanın konkret səbəbini yazın (müştəriyə göndəriləcək)';reason.maxLength=1000;
   const approve=button('Dərc et',()=>void decide(true)),reject=button('İmtina et',()=>void decide(false));
   const ready=()=>{confirm.disabled=failed||!media.length||loaded.size!==media.length||!row.bytes_checked_at||data.vision_status==='pending'||busy;approve.disabled=confirm.disabled||!confirm.checked||busy;reject.disabled=busy||!reason.value.trim();};
   for(const entry of media){
    const tile=el('div'),node=el(entry.type==='video'?'video':'img');
    if(entry.type==='video'){node.controls=true;node.preload='metadata';node.onloadedmetadata=()=>{loaded.add(node);ready();};tile.append(el('p','Video'));}
    else{const i=++photoIndex,f=(data.vision_findings||[]).find(x=>x.image===i);node.alt='Şəkil '+i;node.onload=()=>{loaded.add(node);ready();};tile.append(el('p','Şəkil '+i+(f?' · '+(findings[f.subject]||'Qeyri-müəyyən')+' · '+(findings[f.issue]||'Qeyri-müəyyən'):'')));}
    node.onerror=()=>{failed=true;ready();note.textContent='Media tam açılmadı. Təsdiq bloklanıb; siyahını yeniləyin.';};node.src=entry.url;tile.append(node);grid.append(tile);
   }
   const actions=el('div');actions.className='lr-controls';actions.append(approve,reject);body.append(lab,reason,actions);confirm.onchange=reason.oninput=ready;ready();
   async function decide(yes){
    if(busy||yes&&approve.disabled||!yes&&reject.disabled)return;busy=true;ready();
    try{const result=await rpc('austa_admin_listing_review_decision',{p_source:row.source,p_listing_id:row.listing_id,p_revision:row.revision,p_approve:yes,p_reason:yes?null:reason.value.trim(),p_checked:confirm.checked});if(!['active','rejected'].includes(result?.status))throw Error('Qərar saxlanmadı.');await load();}catch(e){if(alive()){note.textContent=e.message;busy=false;ready();}}
   }
  }catch(e){if(alive()&&token===version){note.textContent=e.message;b.disabled=false;}}
 }
 async function load(){
  const token=++version;list.replaceChildren();status.textContent='Yüklənir…';prev.disabled=next.disabled=true;
  try{const rows=await rpc('austa_admin_listing_review_queue',{p_status:statusFilter.value,p_category:cat.value||null,p_offset:offset});if(!alive()||token!==version)return;
   rows.forEach(row=>{const a=el('article');a.append(el('h3',(row.public_number?'№ '+row.public_number+' · ':'')+row.listing_title),el('p',categories[row.category]||row.category),el('p',row.status==='pending'?vision[row.vision_status]:row.reason||'Dərc təsdiqlənib'));if(row.status==='pending'){const b=button('Elanı və medianı yoxla',()=>void detail(row,a,b));a.append(b);}list.append(a);});status.textContent=rows.length?rows.length+' elan göstərilir.':'Bu seçimdə elan yoxdur.';prev.disabled=offset===0;next.disabled=rows.length<30;
  }catch(e){if(alive()&&token===version)status.textContent=e.message;}
 }
 await load();
}
window.AUSTA_LISTING_REVIEW_ADMIN=Object.freeze({mount,clear});
let owner=null,bound=null,authRevision=0;
function sync(){if(!document.getElementById('austa-admin-kyc')||!owner){clear();return;}void mount(owner);}
function bind(){
 const sb=window.AUSTA_SUPABASE;if(!sb?.auth){setTimeout(bind,250);return;}
 if(typeof sb.auth.getSession!=='function'||typeof sb.auth.onAuthStateChange!=='function'||typeof sb.auth.getUser!=='function'||typeof sb.from!=='function'||typeof sb.rpc!=='function'){owner=null;clear();return;}
 if(bound===sb)return;bound=sb;
 const setOwner=id=>{if(owner!==id){clear();deniedPage=null;deniedOwner=null;owner=id;}sync();};
 sb.auth.onAuthStateChange((_event,value)=>{authRevision++;setOwner(value?.user?.id||null);});
 const rev=authRevision;void sb.auth.getSession().then(r=>{if(authRevision===rev)setOwner(r.data?.session?.user?.id||null);}).catch(()=>{if(authRevision===rev)setOwner(null);});
}
function start(){new MutationObserver(sync).observe(document.body,{childList:true,subtree:true});bind();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
