/* P1.4: local CREATE review. Persistence stays in the existing publish pipeline. */
(function(){
'use strict';
let active=null,epoch=0;
const approvals=new WeakMap();
const blank=value=>value==null || typeof value==='string'&&(!value.trim()||['undefined','null','N/A'].includes(value.trim()));
function copy(value){
    if(Array.isArray(value))return Object.freeze(value.map(copy));
    if(value&&typeof value==='object')return Object.freeze(Object.fromEntries(Object.entries(value).map(([key,v])=>[key,copy(v)])));
    return value;
}
function sameFiles(a,b){return ['images','videos'].every(kind=>a[kind].length===b[kind].length&&a[kind].every((file,i)=>file===b[kind][i]));}
function current(s){
    try{return active===s && !s.closed && s.epoch===epoch && s.client===window.AUSTA_SUPABASE &&
        s.root?.isConnected!==false && document.getElementById('austaV153CFields')===s.root &&
        s.isCurrent() && sameFiles(s.files,{images:[...(document.getElementById('austaV153DImages')?.files||[])],videos:[...(document.getElementById('austaV153DVideo')?.files||[])]});}
    catch{return false;}
}
async function actor(client){
    const user=await client?.auth?.getUser(),session=await client?.auth?.getSession?.();
    if(user?.error || session?.error || !user?.data?.user?.id)throw new Error('Elanı yayımlamaq üçün hesabınıza daxil olun.');
    if(session?.data?.session?.user?.id && session.data.session.user.id!==user.data.user.id)throw new Error('Hesab dəyişib. Yenidən daxil olun.');
    return user.data.user.id+':'+(session?.data?.session?.access_token||'');
}
function close(s){
    if(s.closed)return;s.closed=true;
    if(active===s)active=null;
    if(s.direct)return;
    s.subscription?.unsubscribe();s.observer?.disconnect();s.progressObserver?.disconnect();
    for(const [node,event,handler] of s.listeners)node.removeEventListener(event,handler,true);
    for(const url of s.urls)URL.revokeObjectURL(url);
    for(const [node,inert] of s.background)node.inert=inert;
    if(s.dialog.open && s.dialog.close)s.dialog.close();s.dialog.remove();
    document.body.style.overflow=s.previousOverflow;
    s.focus?.focus?.();s.resolve(null);
}
function cancel(){const s=active;if(!s){epoch++;return;}if(s.direct||!s.publishing){epoch++;close(s);}}
function node(tag,text){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;}
function action(label,callback){const el=node('button',label);el.type='button';el.addEventListener('click',callback);return el;}
function display(s){
    const title=['cars','rent'].includes(s.type)?[s.input.brand,s.input.model,s.input.year].filter(v=>!blank(v)).join(' ')
        :s.type==='dealer'?s.values.dealer_name:s.input.title||s.input.name||s.label;
    const amount=s.type==='rent'?s.input.daily_price:s.input.price;
    const price=typeof amount==='number'&&Number.isFinite(amount)?new Intl.NumberFormat('az-AZ',{maximumFractionDigits:2}).format(amount)+' AZN'+(s.type==='rent'?' / gün':''):'';
    const omitted=new Set(['review_email','price','daily_price','description','about','region_address','region','district','address','name','contact_name','phone','message_contact']);
    const rows=[];
    for(const field of s.fields){
        const [key,label,kind,options=[]]=field;
        if(omitted.has(key))continue;
        let value=s.values[key];
        // Technical damage inputs are represented canonically after readFields().
        if(key.startsWith('damage_'))value=s.input.damage_condition?.[key.slice(7)];
        if(blank(value)||typeof value==='object')continue;
        if(typeof value==='boolean')value=value?'Bəli':'Xeyr';
        if(kind==='select'){
            const option=options.find(option=>String(Array.isArray(option)?option[0]:option)===String(value));
            if(option===undefined)continue;
            value=Array.isArray(option)?option[1]:option;
        }
        if(typeof value==='boolean')value=value?'Bəli':'Xeyr';
        if(key==='deposit')value=String(value)+' AZN';
        rows.push([label,String(value)]);
    }
    const mapper=window.AUSTA_LISTING_PRESENTATION;
    const mapped=['cars','rent'].includes(s.type)?mapper?.vehicleSpecs({...s.input,listing_type:s.type==='rent'?'rent':'sale'})
        :!['dealer','service','usta'].includes(s.type)?mapper?.marketplaceSpecs({...s.input,category:s.type}):null;
    const presented=mapped ? [...mapped] : rows;
    if(['cars','rent'].includes(s.type)&&!blank(s.input.vin))presented.push(['VIN-kod',String(s.input.vin)]);
    if(s.type==='rent'&&!blank(s.input.deposit))presented.push(['Depozit',new Intl.NumberFormat('az-AZ',{maximumFractionDigits:2}).format(s.input.deposit)+' AZN']);
    const location=[s.input.region||s.values.region,s.input.district||s.values.district,s.input.address||s.values.address].filter(v=>!blank(v)).join(' / ');
    const contact=[s.input.contact_name||s.values.contact_name||s.values.name,s.input.phone||s.values.phone,s.values.message_contact].filter(v=>!blank(v)).join(' · ');
    return {title,price,rows:presented,location,contact,description:s.input.description||s.input.about||s.values.description||s.values.about||''};
}
function render(s){
    const view=display(s);s.dialog.appendChild(node('h2','Elana ön baxış'));s.dialog.appendChild(node('p',s.label));
    const media=node('div');media.className='austa-preview-media';s.dialog.appendChild(media);
    for(const [kind,files] of [['image',s.files.images],['video',s.files.videos]])for(const [i,file] of files.entries()){
        const figure=node('figure'),preview=node(kind==='image'?'img':'video'),url=URL.createObjectURL(file);s.urls.push(url);preview.src=url;
        if(kind==='image')preview.alt='Elan şəkli';else{preview.controls=true;preview.preload='metadata';}
        figure.appendChild(preview);figure.appendChild(node('figcaption',kind==='image'?(i===0?'Əsas şəkil':'Şəkil'):'Video'));media.appendChild(figure);
    }
    s.dialog.appendChild(node('h3',view.title));if(view.price)s.dialog.appendChild(node('strong',view.price));
    const specs=node('dl');for(const [label,value] of view.rows){specs.appendChild(node('dt',label));specs.appendChild(node('dd',value));}s.dialog.appendChild(specs);
    for(const [heading,value] of [['Təsvir',view.description],['Yerləşmə',view.location],['Əlaqə',view.contact]])if(!blank(value)){s.dialog.appendChild(node('h3',heading));s.dialog.appendChild(node('p',value));}
    s.dialog.appendChild(node('h3','Satıcı'));
    if(s.seller){s.dialog.appendChild(node('strong',s.seller.display_name));s.dialog.appendChild(node('p',[s.seller.business_label,'Təsdiqlənmiş',s.seller.official?'Rəsmi':''].filter(Boolean).join(' · ')));}
    else s.dialog.appendChild(node('p','Şəxsi elan'));
    s.status=node('p','Məlumatları yoxlayıb elanı yayımlayın.');s.status.setAttribute('role','status');s.status.setAttribute('aria-live','polite');s.dialog.appendChild(s.status);
    const controls=node('div');controls.className='austa-preview-actions';
    s.back=action('Redaktə et',()=>{if(!s.publishing){epoch++;close(s);}});
    s.publish=action('Elanı yayımla',()=>{
        if(s.publishing || s.confirmed || s.closed)return;
        if(!current(s)){s.status.textContent='Forma dəyişib. Yenidən ön baxış açın.';s.publish.disabled=true;return;}
        s.publishing=true;s.confirmed=true;s.back.disabled=true;s.publish.disabled=true;
        s.status.textContent='';s.resolve(s.approval);
    });
    controls.appendChild(s.back);controls.appendChild(s.publish);s.dialog.appendChild(controls);
}
// The live form authorizes its immutable snapshot immediately; no dialog or
// second publication action is needed. Storage and fresh seller checks remain
// in the existing staged publication pipeline.
async function authorize(options){
    cancel();if(active)throw new Error('Əvvəlki yerləşdirmə davam edir.');
    const start=++epoch,client=window.AUSTA_SUPABASE;
    const s={direct:true,type:options.type,input:copy(options.input),values:copy(options.values),
        files:Object.freeze({images:Object.freeze([...options.files.images]),videos:Object.freeze([...options.files.videos])}),
        sellerIntent:options.sellerIntent,root:options.root,isCurrent:options.isCurrent,client,epoch:start,
        closed:false,confirmed:true,publishing:false,used:false,approval:Object.freeze({})};
    s.key=await actor(client);
    if(start!==epoch || client!==window.AUSTA_SUPABASE || !options.isCurrent())throw new Error('Forma dəyişib. Məlumatları yenidən yoxlayın.');
    active=s;
    if(!current(s)){close(s);throw new Error('Forma və ya media dəyişib. Yenidən cəhd edin.');}
    s.publishing=true;approvals.set(s.approval,s);return s.approval;
}
async function review(options){
    cancel();if(active)throw new Error('Əvvəlki yayımlama davam edir.');
    const start=++epoch,client=window.AUSTA_SUPABASE,key=await actor(client);
    if(start!==epoch || client!==window.AUSTA_SUPABASE || !options.isCurrent())throw new Error('Forma dəyişib. Yenidən ön baxış açın.');
    if(!document.getElementById('austaListingPreviewStyle')){
        const style=node('style');style.id='austaListingPreviewStyle';style.textContent='.austa-listing-preview{box-sizing:border-box;width:min(760px,calc(100vw - 24px));max-height:90dvh;overflow:auto;border:0;border-radius:16px;padding:24px;background:white;color:#18251e}.austa-listing-preview::backdrop{background:#0009}.austa-listing-preview dl{display:grid;grid-template-columns:1fr 1fr;gap:8px 16px}.austa-listing-preview dd{margin:0}.austa-preview-media{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px}.austa-preview-media figure{margin:0}.austa-preview-media img,.austa-preview-media video{width:100%;max-height:240px;object-fit:contain}.austa-preview-actions{display:flex;flex-wrap:wrap;gap:12px;position:sticky;bottom:0;background:white;padding-top:14px}.austa-preview-actions button{min-height:44px;padding:10px 18px;border-radius:9px;border:1px solid #087d3b;cursor:pointer}.austa-preview-actions button:last-child{background:#087d3b;color:white}.austa-listing-preview p,.austa-listing-preview dd{white-space:pre-wrap;overflow-wrap:anywhere}@media(max-width:500px){.austa-listing-preview{padding:16px}.austa-listing-preview dl{grid-template-columns:1fr}.austa-preview-actions button{flex:1}}';document.head.appendChild(style);
    }
    const dialog=node('dialog');dialog.className='austa-listing-preview';dialog.setAttribute('role','dialog');dialog.setAttribute('aria-label','Elana ön baxış');dialog.setAttribute('aria-modal','true');
    const s={type:options.type,input:copy(options.input),values:copy(options.values),fields:copy(options.fields),label:options.label,
        files:Object.freeze({images:Object.freeze([...options.files.images]),videos:Object.freeze([...options.files.videos])}),seller:copy(options.seller),sellerIntent:options.sellerIntent,
        root:options.root,isCurrent:options.isCurrent,client,key,epoch:start,dialog,urls:[],listeners:[],background:[],closed:false,publishing:false,completed:false,confirmed:false,used:false,focus:document.activeElement,previousOverflow:document.body.style.overflow,approval:Object.freeze({})};
    const promise=new Promise(resolve=>s.resolve=resolve);approvals.set(s.approval,s);active=s;if(!current(s)){active=null;throw new Error('Forma və ya media dəyişib. Yenidən ön baxış açın.');}render(s);document.body.appendChild(dialog);
    for(const child of document.body.children)if(child!==dialog){s.background.push([child,Boolean(child.inert)]);child.inert=true;}
    document.body.style.overflow='hidden';if(dialog.showModal)dialog.showModal();else{dialog.setAttribute('open','');dialog.style.cssText='position:fixed;inset:5vh auto auto 50%;transform:translateX(-50%);z-index:2147483647';}
    const invalidate=()=>{if(!s.publishing&&!s.completed){epoch++;close(s);}};
    for(const [el,event] of [[s.root,'input'],[s.root,'change'],[document.getElementById('austaV153CCategory'),'change']])if(el){el.addEventListener(event,invalidate,true);s.listeners.push([el,event,invalidate]);}
    dialog.addEventListener('cancel',event=>{event.preventDefault();invalidate();});
    dialog.addEventListener('keydown',event=>{
        if(event.key==='Escape'){event.preventDefault();invalidate();}
        if(event.key==='Tab'){
            const buttons=Array.from(s.dialog.querySelectorAll('button,video')).filter(button=>!button.disabled);if(!buttons.length){event.preventDefault();return;}
            if(event.shiftKey&&document.activeElement===buttons[0]){event.preventDefault();buttons.at(-1).focus();}
            else if(!event.shiftKey&&document.activeElement===buttons.at(-1)){event.preventDefault();buttons[0].focus();}
        }
    });
    const progress=document.getElementById('austaV153DUploadProgress');if(progress&&typeof MutationObserver!=='undefined'){s.progressObserver=new MutationObserver(()=>{const text=progress.textContent?.trim();if(!s.publishing||!text)return;const image=text.match(/Şəkil yüklənir (\d+)\/(\d+)/),video=text.match(/Video yüklənir (\d+)\/(\d+)/);if(image)s.lastMedia=s.files.images[Number(image[1])-1]?.name||'';if(video)s.lastMedia=s.files.videos[Number(video[1])-1]?.name||'';});s.progressObserver.observe(progress,{childList:true,characterData:true,subtree:true});}
    const subscription=client.auth.onAuthStateChange?.((_event,session)=>{const next=(session?.user?.id||'')+':'+(session?.access_token||'');if(next!==s.key&&!s.publishing&&!s.completed){epoch++;close(s);}});s.subscription=subscription?.data?.subscription;
    if(typeof MutationObserver!=='undefined'){s.observer=new MutationObserver(()=>{if(!s.completed&&!s.publishing&&!current(s)){epoch++;close(s);}});s.observer.observe(document.body,{childList:true,subtree:true});}
    s.back.focus?.();return promise;
}
async function consume(token,type){
    const s=approvals.get(token);
    if(!s || s.used || !s.confirmed || s.type!==type || !current(s))throw new Error(s?.direct?'Elan forması artıq aktual deyil. Məlumatları yenidən yoxlayın.':'Ön baxış artıq aktual deyil. Formanı yenidən yoxlayın.');
    s.used=true;
    if(await actor(s.client)!==s.key || !current(s))throw new Error('Hesab və ya forma dəyişib. Yenidən yoxlayın.');
    return {input:s.input,values:s.values,files:s.files,sellerIntent:s.sellerIntent};
}
function safeFailure(error){const value=String(error?.message||'').trim();return /SQLSTATE|PGRST\d|JWT|Bearer\s|service.?role|secret|stack trace|permission denied|\.from\(|\.rpc\(/i.test(value)?'Elan yerləşdirilmədi. Məlumatlarınız saxlanılıb. Sahələri və bağlantını yoxlayıb təhlükəsiz şəkildə yenidən cəhd edin.':value||'Elan yerləşdirilmədi. Məlumatlarınız saxlanılıb. Redaktəyə qayıdıb yenidən cəhd edin.';}
function failure(token,error){const s=approvals.get(token);if(!s||active!==s||s.closed)return;if(s.direct){close(s);return;}if(!current(s)){close(s);return;}s.publishing=false;s.back.disabled=false;s.back.textContent='Redaktəyə qayıt';s.publish.disabled=true;s.publish.textContent='Yenidən yoxlama tələb olunur';s.status.setAttribute('role','alert');s.status.textContent=safeFailure(error);if(s.lastMedia)s.status.textContent+=' Uğursuz media: '+s.lastMedia;if(error?.code==='PUBLISH_CLEANUP_PENDING')s.status.textContent+=' Dublikat elan yaradılmayıb. Formaya qayıdıb yenidən cəhd etdikdə əvvəlcə təhlükəsiz təmizləmə yoxlanacaq.';}
function sourceFor(type){if(['cars','rent'].includes(type))return 'vehicle';if(type==='dealer')return 'auto_dealer';if(type==='service'||type==='usta'||['leasing','insurance','sober_driver'].includes(type))return 'service_provider';return 'marketplace';}
function statusText(status){return ({active:'Aktiv',pending:'Yoxlama üçün gözləmədədir',rejected:'İmtina edilib',draft:'Qaralama',inactive:'Aktiv deyil',sold:'Satılıb',rented:'İcarəyə verilib',archived:'Arxivdə'})[status]||'Status təqdim edilməyib';}
function openMyListings(){document.getElementById('headerAccountLink')?.click();let count=0;const open=()=>{const account=document.getElementById('austaAccountModal'),button=account?.querySelector('[data-page="listings"], [data-page-open="listings"]');if(button&&button.getClientRects().length){button.click();return;}if(count++<40)setTimeout(open,50);};setTimeout(open,0);}
function success(token,result){const s=approvals.get(token);if(!s||active!==s||s.closed)return;if(s.direct){close(s);return;}if(!current(s)){close(s);return;}const listing=result?.listing||result?.data||result;if(!listing?.id)return;s.publishing=false;s.completed=true;s.publish.disabled=true;s.back.disabled=false;
 if(!document.getElementById('austaListingSuccessStyle')){const style=node('style');style.id='austaListingSuccessStyle';style.textContent='.austa-listing-success{text-align:center;padding:34px 26px;width:min(560px,calc(100vw - 24px));color:#202a35}.austa-listing-success-icon{display:grid;place-items:center;width:68px;height:68px;border-radius:50%;margin:0 auto 18px;background:#e8f5ed;color:#176244;font-size:38px;font-weight:900}.austa-listing-success h2{font-size:25px;line-height:1.35;margin:0 0 14px}.austa-listing-success-status{display:inline-block;padding:8px 14px;border-radius:999px;background:#f2f5f3;color:#176244;font-weight:700}.austa-listing-success .austa-preview-actions{justify-content:center;position:static;margin-top:20px}.austa-listing-success .austa-preview-actions button{background:#176244;color:#fff;border-color:#176244}.austa-listing-success .austa-preview-actions button:last-child{background:#fff;color:#176244}';document.head.appendChild(style);}
 s.dialog.replaceChildren();s.dialog.className='austa-listing-preview austa-listing-success';const icon=node('span','✓');icon.className='austa-listing-success-icon';icon.setAttribute('aria-hidden','true');s.dialog.appendChild(icon);
 s.dialog.appendChild(node('h2',listing.status==='active'?'Elanınız aktivdir':listing.status==='rejected'?'Elan dərc edilmədi':'Elan yoxlama üçün gözləmədədir'));const number=listing.listing_number??listing.ad_number??listing.number??listing.id;s.dialog.appendChild(node('p','Elan № '+number));
 const status=node('p','Elan № '+number+' · Status: '+statusText(listing.status));status.className='austa-listing-success-status';status.setAttribute('role','status');s.status=status;s.dialog.appendChild(status);
 const controls=node('div');controls.className='austa-preview-actions';controls.appendChild(action('Elana bax',()=>{const id=listing.id,source=sourceFor(s.type);close(s);window.AUSTA_LISTING_DETAIL?.open?.(String(id),source);}));
 controls.appendChild(action('Elanlarım',()=>{close(s);openMyListings();}));s.dialog.appendChild(controls);
}
window.AUSTA_LISTING_PREVIEW=Object.freeze({authorize,review,consume,cancel,failure,success});
})();
