/* V3.3D.2 Phase 1 approved presentation; Phase 2 garage mount adapter. */
(function(){
'use strict';
const paths={home:'M3 10 12 3l9 7M5 9v12h5v-7h4v7h5V9',listings:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',orders:'M9 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-3M9 3h6v4H9zM8 12h8M8 16h5',ratings:'M21 11a9 9 0 0 1-9 9 12 12 0 0 1-4-1l-5 2 2-5a8 8 0 0 1-2-5 9 9 0 0 1 18 0ZM8 11h.01M12 11h.01M16 11h.01',registration:'M4 16a8 8 0 0 1 5-9M15 7a8 8 0 0 1 5 9M10 4h4v9h-4zM3 17h18v3H3z',business:'M3 7h18v14H3zM8 7V3h8v4M3 12a20 20 0 0 0 18 0',documents:'M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11zM9 12l2 2 4-4',vehicles:'M5 7l2-4h10l2 4M3 8h18v10H3zM5 18v3M19 18v3M6 12h2M16 12h2',logout:'M10 3H4v18h6M9 12h12M17 8l4 4-4 4',settings:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0-6v3m0 14v3m10-10h-3M5 12H2m17.1-7.1-2.1 2.1M7 17l-2.1 2.1m14.2 0L17 17M7 7 4.9 4.9',favorites:'m12 21-1.4-1.3C5.4 14.9 2 11.8 2 8a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 3.8-3.4 6.9-8.6 11.7z',reminders:'M12 8v4l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',messages:'M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8A8.5 8.5 0 0 1 8.7 4a8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.4z',wallet:'M3 6h18v14H3zM3 6l2-3h14l2 3M15 13h6',notifications:'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4',profile:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21a8 8 0 0 1 16 0',security:'M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11zM9 12l2 2 4-4','app-settings':'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0-6v3m0 14v3m10-10h-3M5 12H2m17.1-7.1-2.1 2.1M7 17l-2.1 2.1m14.2 0L17 17M7 7 4.9 4.9',arrow:'m9 5 7 7-7 7'};
const items=[['orders','Sifarişlərim · Usta çağır, evakuator, yükdaşıma və digər xidmətlər'],['vehicles','Avtomobillərim'],['reminders','Servis tarixçəsi və xatırlatmalar'],['documents','Sığorta və sənədlər'],['charging-reservations','Elektrik şarj rezervasiyaları'],['rental-reservations','İcarə rezervasiyaları'],['favorites','Seçilmişlərim'],['messages','Mesajlarım'],['ratings','Rəylərim'],['registration','Peşəkar qeydiyyat · Usta, evakuator, yükdaşıma'],['kyc','Şəxsiyyətin təsdiqlənməsi (KYC)'],['business','Biznes profili və satıcı təsdiqi'],['wallet','Balans, ödənişlər və abunəliklər'],['notifications','Bildirişlər'],['security','Təhlükəsizlik'],['app-settings','Parametrlər']];
function icon(name){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+(paths[name]||paths.home)+'"/></svg>';}
function normalizeRole(role){const roles={customer:'customer',provider:'provider',mechanic:'mechanic',shop:'mechanic',tow:'mechanic',cargo:'mechanic',store:'store',partner:'partner',admin:'admin'};return Object.prototype.hasOwnProperty.call(roles,role)?roles[role]:'customer';}
 function sidebar(){return '<div class="pa-topline"><div class="pa-user"><div class="pa-avatar" data-pa-avatar>'+icon('home')+'</div><div><strong data-pa-name>İstifadəçi</strong><span data-pa-email>Daxil olmamısınız</span></div></div><nav class="pa-primary-navigation" aria-label="Əsas kabinet naviqasiyası"><button type="button" data-page="home" aria-current="page">'+icon('home')+'<span>Şəxsi kabinet</span></button><button type="button" data-page="listings">'+icon('listings')+'<span>Elanlarım</span></button><button type="button" data-page="profile">'+icon('profile')+'<span>Profilim</span></button><button type="button" data-page="cards">'+icon('wallet')+'<span>Kartlarım</span></button></nav><button type="button" class="pa-menu-toggle" data-pa-menu-toggle aria-expanded="false" aria-controls="austaPersonalNavigation">Digər bölmələr <span aria-hidden="true">⌄</span></button><div class="pa-navigation" id="austaPersonalNavigation" aria-label="Digər hesab bölmələri">'+items.map(([id,label])=>'<button type="button" data-page="'+id+'">'+icon(id)+'<span>'+label+'</span>'+(id==='orders'?'<b class="pa-unread-count" data-pa-order-count hidden aria-label="Yeni sifariş təklifləri"></b>':'')+(id==='notifications'?'<b class="pa-unread-count" data-pa-notification-count hidden aria-label="Oxunmamış bildirişlər"></b>':'')+'</button>').join('')+'</div></div>';}
function dashboard(){return '<section class="austa-v39-page active pa-dashboard"><h1>Şəxsi kabinet</h1><p class="pa-subtitle">Elan, xidmət sifarişi və hesab məlumatlarınız.</p><section class="pa-auth-entry" data-pa-auth-entry hidden aria-label="Hesaba giriş"><img class="pa-auth-logo" src="mobile/assets/icon.png" alt="A-USTA loqosu"><div><h2>Hesabınıza daxil olun</h2><p>Elanlarınızı, sifarişlərinizi və avtomobillərinizin servis tarixçəsini idarə edin.</p><p class="pa-auth-status" data-pa-auth-status role="status"></p></div><div class="pa-auth-actions"><button type="button" class="austa-v39-btn primary" data-action="login">Daxil ol</button><button type="button" class="austa-v39-btn" data-action="login" data-pa-auth-mode="register">Qeydiyyatdan keç</button></div></section><div class="pa-real-stats" data-pa-real-stats hidden aria-label="Elan statistikasının real məlumatları"></div></section>'; }
function vehicles(){return window.AUSTA_MY_VEHICLES.shell();}
function securityPage(){return '<section class="austa-v39-page active"><h1>Ayarlar · Təhlükəsizlik</h1><p class="pa-subtitle">Hesab girişiniz və təsdiqlənmiş telefon məlumatı.</p><article class="austa-v39-card full"><h4>E-poçt hesabı</h4><p data-security-email>E-poçt sessiyası yoxlanılır…</p></article><article class="austa-v39-card full" data-security-phone-panel style="display:none"><h4>Telefonu mövcud hesaba bağla</h4><p>Təsdiq edilmiş nömrə cari Supabase user ID-yə bağlanacaq.</p><label class="austa-v39-auth-phone-label" for="paSecurityPhone">Mobil nömrə (+994)</label><div class="austa-v39-phone-row"><span>+994</span><input id="paSecurityPhone" type="tel" inputmode="tel" autocomplete="tel-national" placeholder="XX XXX XX XX" maxlength="14"></div><label class="austa-v39-auth-phone-label" for="paSecurityCode">6 rəqəmli təsdiq kodu</label><input id="paSecurityCode" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="••••••" style="display:none"><div class="austa-v39-actions"><button type="button" class="austa-v39-btn primary" data-security-send>Kod istə</button><button type="button" class="austa-v39-btn" data-security-verify style="display:none">Təsdiqlə və bağla</button></div><div class="austa-v39-note" data-security-message style="display:none"></div></article></section>';}
function simplePage(title,subtitle,hostName){return '<section class="austa-v39-page active"><button type="button" class="austa-v39-btn austa-v39-back" data-page-open="home">← Hesabın ana səhifəsi</button><h1>'+title+'</h1><p class="pa-subtitle">'+subtitle+'</p><div data-pa-host="'+hostName+'" role="status">Yüklənir…</div></section>';}
function settingsPage(){return simplePage('Tətbiq parametrləri','Brauzer bildiriş icazəsi və bu sessiyada işləyən WEB bildirişləri.','app-settings');}
function bindAppSettings(root){const host=root.querySelector('[data-pa-host="app-settings"]');if(!host)return;host.replaceChildren();const state=document.createElement('p'),button=document.createElement('button'),note=document.createElement('p');state.className='austa-v39-empty';note.className='austa-v39-empty';button.type='button';button.className='austa-v39-btn primary';const refresh=()=>{const supported='Notification' in window,permission=supported?Notification.permission:'unsupported';state.textContent=permission==='granted'?'Brauzer bildiriş icazəsi verilib.':permission==='denied'?'Brauzer bildirişləri bloklanıb; icazəni brauzer parametrlərindən dəyişin.':permission==='default'?'Brauzer bildiriş icazəsi hələ verilməyib.':'Bu brauzer sistem bildirişlərini dəstəkləmir.';button.hidden=permission!=='default';button.disabled=permission==='unsupported';};button.textContent='Brauzer bildirişlərinə icazə ver';button.onclick=async()=>{if(!('Notification' in window))return;button.disabled=true;try{await Notification.requestPermission();refresh();}catch{state.textContent='Brauzer icazəsi istənmədi. Parametrləri yoxlayın.';}finally{button.disabled=false;}};note.textContent='WEB brauzer bildirişləri yalnız sayt açıq olduğu müddətdə işləyə bilər. Service Worker/Web Push və mobil tətbiqin səs kanalları ayrıca server və cihaz konfiqurasiyası tələb edir.';host.append(state,button,note);refresh();}

function feedback(host,text,error=false){if(!host)return;host.replaceChildren();const p=document.createElement('p');p.className=error?'austa-v39-empty pa-inline-error':'austa-v39-empty';p.setAttribute('role',error?'alert':'status');p.textContent=text;host.append(p);}
function messagesPage(){return simplePage('Mesajlarım','Elanlarla bağlı şəxsi söhbətləriniz və cavablarınız.','messages');}
function bindMessages(root){const host=root.querySelector('[data-pa-host="messages"]');if(!host)return;if(window.AUSTA_SELLER_MESSAGING?.mountInbox)window.AUSTA_SELLER_MESSAGING.mountInbox(host);else feedback(host,'Mesajlaşma modulu bu səhifədə yüklənməyib.',true);}
function notificationsPage(){return simplePage('Bildirişlər','WEB və MOBILE üçün hesabınıza aid server bildirişləri.','notifications');}
async function bindNotifications(root){const host=root.querySelector('[data-pa-host="notifications"]');if(!host)return;const current=client;if(!current?.auth){feedback(host,'Supabase bağlantısı hazır deyil. Giriş xidmətini yoxlayın.',true);return;}try{const session=await current.auth.getSession();if(session.error)throw session.error;if(!session.data?.session?.user){feedback(host,'Bildirişlərə baxmaq üçün hesabınıza daxil olun.',true);return;}const render=async()=>{const result=await current.rpc('austa_list_my_notifications',{p_limit:100});if(result.error)throw result.error;const rows=Array.isArray(result.data)?result.data:[];host.replaceChildren();const bar=document.createElement('div');bar.className='austa-v39-actions';const all=document.createElement('button');all.type='button';all.className='austa-v39-btn';all.textContent='Hamısını oxunmuş et';all.disabled=!rows.some(row=>!row.read_at);all.onclick=async()=>{all.disabled=true;const done=await current.rpc('austa_mark_all_my_notifications_read');if(done.error){feedback(host,'Bildirişləri yeniləmək alınmadı. Yenidən cəhd edin.',true);return;}await render();};bar.append(all);host.append(bar);if(!rows.length){feedback(host,'Bildiriş tarixçəsi boşdur.');return;}const list=document.createElement('div');list.className='austa-v39-list';rows.forEach(row=>{const article=document.createElement('article');article.className='austa-v39-listing';const copy=document.createElement('div'),title=document.createElement('h4'),body=document.createElement('p'),time=document.createElement('p'),actions=document.createElement('div');title.textContent=String(row.title||'Bildiriş');body.textContent=String(row.body||'');time.className='austa-v39-small';time.textContent=new Date(row.created_at).toLocaleString('az-AZ');copy.append(title,body,time);actions.className='austa-v39-actions';if(!row.read_at){const read=document.createElement('button');read.type='button';read.className='austa-v39-btn';read.textContent='Oxunmuş et';read.onclick=async()=>{const saved=await current.rpc('austa_mark_my_notification_read',{p_notification_id:row.id,p_read:true});if(saved.error){feedback(host,'Bildirişin statusu yenilənmədi.',true);return;}await render();};actions.append(read);}const open=document.createElement('button');open.type='button';open.className='austa-v39-btn primary';open.textContent='Aç';open.onclick=()=>{const path=String(row.target_path||'');const message=path.match(/^\/messages\/([0-9a-f-]{36})$/i);const rental=path.match(/^\/rentals\?booking_id=([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i);if(rental){const url=new URL(location.href);url.searchParams.delete('rental_listing');url.searchParams.set('rental_booking',rental[1]);url.hash='account';location.assign(url.href);}else if(message)window.AUSTA_SELLER_MESSAGING?.openThread?.({conversationId:message[1]});else if(path.startsWith('/messages/'))window.AUSTA_SELLER_MESSAGING?.openInboxDialog?.();else if(path.startsWith('/orders/')){root.querySelector('[data-page-open="orders"]')?.click();}else root.querySelector('[data-page-open="home"]')?.click();};actions.append(open);article.append(copy,actions);list.append(article);});host.append(list);};await render();notificationChannel=current.channel?.('user-'+session.data.session.user.id,{config:{private:true}})?.on('broadcast',{event:'notifications'},()=>void render().catch(()=>feedback(host,'Bildiriş siyahısı yenilənmədi.',true))).subscribe();}catch(e){feedback(host,e?.message||'Bildirişlər yüklənmədi.',true);}}
// Personal TEST account never reads or modifies the live professional ledger.
function mountKapitalAccount(host,kind){
 const env=window.AUSTA_ENVIRONMENT,current=client;if(env?.mode?.()!=='test'||!current)return;
 const node=document.createElement('section');node.className='pa-payment-status';host.append(node);
 const el=(tag,value)=>{const item=document.createElement(tag);if(value!=null)item.textContent=value;return item;};
 const heading=el('h3',kind==='card'?'Kartlarım · TEST':'Şəxsi balans · TEST'),notice=el('p','Yalnız bankın TEST kartı. Real balans dəyişmir.'),rows=el('div'),amount=el('input');
 notice.setAttribute('role','status');amount.value='1.00';amount.inputMode='decimal';amount.type='text';
 let data=null,busy=false,requestId='',requestMinor=0;
 const money=n=>(n/100).toFixed(2)+' AZN',states={creating:'Bank nəticəsi qeyri-müəyyəndir',pending:'Gözlənilir',paid:'Təsdiqlənib',failed:'Uğursuz'};
 const run=async fn=>{if(busy)return;busy=true;try{await fn();}catch(e){notice.textContent=e?.message||'TEST əməliyyatı tamamlanmadı.';}finally{busy=false;}};
 const button=(name,fn)=>{const b=el('button',name);b.className='austa-v39-btn primary';b.type='button';b.onclick=()=>void run(fn);return b;};
 const reload=async()=>{data=await env.kapitalTestRequest(current,'test-account');if(data?.test!==true)throw new Error('TEST hesabı təsdiqlənmədi.');render();};
 const checkout=async(minor,id)=>{await env.kapitalTestCheckout(current,kind,id,kind==='wallet'?minor:null,minor);await reload();};
 const open=button(kind==='card'?'Kart əlavə et · 1 AZN TEST':'Balansı artır (TEST)',async()=>{
   if(!data)throw new Error('Əvvəlcə TEST hesabını yeniləyin.');
   const pending=data.receipts.find(r=>r.kind===kind&&['creating','pending'].includes(r.state));
   if(pending)throw new Error('Əvvəlki TEST əməliyyatının statusunu yoxlayın və ya ödənişə davam edin.');
   const raw=amount.value.trim().replace(',','.'),minor=kind==='card'?100:/^\d{1,7}(\.\d{1,2})?$/.test(raw)?Math.round(Number(raw)*100):0;
   if(minor<100||minor>100000000)throw new Error('1 AZN-dən başlayan düzgün TEST məbləği daxil edin.');
   if(data.receipts.some(r=>r.subject_id===requestId&&['paid','failed'].includes(r.state)))requestId='';
   if(!requestId||requestMinor!==minor){requestId=crypto.randomUUID();requestMinor=minor;}
   await checkout(minor,requestId);
   if(data.receipts.some(r=>r.subject_id===requestId&&['paid','failed'].includes(r.state)))requestId='';
 });
 const refresh=button('Yenilə',reload);
 function render(){
  rows.replaceChildren();
  if(kind==='wallet')rows.append(el('h3',money(data.balance_minor)+' · TEST balans'));
  else {for(const card of data.cards)rows.append(el('p',card.brand+' •••• '+card.last4+' · '+String(card.exp_month).padStart(2,'0')+'/'+card.exp_year));if(!data.cards.length)rows.append(el('p','Saxlanmış TEST kartı yoxdur.'));}
  for(const r of data.receipts.filter(r=>r.kind===kind)){
    const line=el('div');line.append(el('p',money(r.amount_minor)+' · '+(states[r.state]||'Naməlum')+' · '+new Date(r.created_at).toLocaleString('az-AZ')));
    if(r.state==='pending')line.append(button('Ödənişə davam et',()=>checkout(r.amount_minor,r.subject_id)));
    if(r.state!=='failed')line.append(button('Bank statusunu yoxla',async()=>{const result=await env.kapitalTestRequest(current,'test-status/'+r.id);notice.textContent=result.state==='paid'?(kind==='card'&&result.card_saved!==true?'TEST ödənişi təsdiqlənib, kart tokeni qaytarılmayıb.':'Bank TEST əməliyyatını təsdiqlədi.'):states[result.state]||'Bank nəticəsi gözlənilir.';await reload();if(['paid','failed'].includes(result.state))requestId='';}));
    rows.append(line);
  }
 }
 node.append(heading,notice);
 if(kind==='wallet'){const label=el('label','TEST məbləği (AZN)');label.append(amount);node.append(label);}
 node.append(open,refresh,rows);void run(reload);
}
function walletPage(){return simplePage('Balans və ödənişlər','Yalnız serverdən gələn təsdiqlənmiş balans və əməliyyatlar göstərilir.','wallet');}
async function bindWallet(root){
 const host=root.querySelector('[data-pa-host="wallet"]');if(!host)return;
 if(!client?.auth){feedback(host,'Balansa baxmaq üçün hesabınıza daxil olun.',true);return;}
 let verified=false;
 try{
  const auth=await client.auth.getUser();if(auth.error||!auth.data.user)throw auth.error||new Error('Sessiya təsdiqlənmədi.');
  verified=true;
  const owner=auth.data.user.id;const result=await client.rpc('austa_get_my_wallet_statement');if(window.AUSTA_PERSONAL_ACCOUNT?.ownerId?.()!==owner||!section.isConnected)return;if(result.error)throw result.error;
  const row=Array.isArray(result.data)?result.data[0]:result.data;host.replaceChildren();
  if(!row){feedback(host,'Bu hesab üçün balans məlumatı tapılmadı.');mountKapitalAccount(host,'wallet');window.AUSTA_ENVIRONMENT?.mountKapitalTestSubjects?.(client,host);return;}
  const currency=String(row.currency||'AZN'),money=value=>Number.isSafeInteger(Number(value))?`${(Number(value)/100).toFixed(2)} ${currency}`:'Məlumat yoxdur';
  const stats=document.createElement('div');stats.className='austa-v39-grid pa-wallet-summary';
  [['Balans',row.balance_minor],['Rezerv',row.reserved_minor],['Qazanc',row.earnings_minor],['Komissiya',row.commission_minor]].forEach(([label,value])=>{const card=document.createElement('article');card.className='austa-v39-card';const h=document.createElement('h4'),p=document.createElement('p');h.textContent=label;p.textContent=money(value);card.append(h,p);stats.append(card);});host.append(stats);
  const actions=document.createElement('section');actions.className='pa-payment-status';actions.setAttribute('aria-labelledby','paPaymentStatusHeading');actions.innerHTML='<h3 id="paPaymentStatusHeading">Balans artırma</h3><p>Balans artırma üçün ödəniş provayderi qoşulmayıb. Bu səhifə kart nömrəsi və CVV toplamır.</p>';host.append(actions);
  if(window.AUSTA_ENVIRONMENT?.mode?.()==='test'){actions.remove();mountKapitalAccount(host,'wallet');}

  window.AUSTA_ENVIRONMENT?.mountKapitalTestSubjects?.(client,host);
  const historyHeading=document.createElement('h3');historyHeading.className='pa-history-heading';historyHeading.textContent='Əməliyyat tarixçəsi';host.append(historyHeading);
  const ledger=Array.isArray(row.ledger)?row.ledger:[],tabs=[['all','Bütün əməliyyatlar'],['personal','Şəxsi balans'],['payments','Ödənişlər'],['packages','Paketlər və yerləşdirmələr'],['promotion','VIP və Premium']];
  const tabbar=document.createElement('div');tabbar.className='pa-transaction-tabs';tabbar.setAttribute('role','tablist');tabbar.setAttribute('aria-label','Əməliyyat növü');const results=document.createElement('div');results.className='pa-transaction-results';
  const typeGroup={personal:/^(topup_|payout_)/,payments:/^(commission_|refund$)/,packages:/^(listing|package)/,promotion:/^(vip|premium|promotion)/};
  const render=key=>{results.replaceChildren();const shown=ledger.filter(item=>key==='all'||typeGroup[key]?.test(String(item.entry_type||'')));if(!shown.length){const empty=document.createElement('p');empty.className='austa-v39-empty';empty.textContent='Bu bölmə üzrə əməliyyat tarixçəsi yoxdur.';results.append(empty);return;}const list=document.createElement('div');list.className='austa-v39-list';shown.forEach(item=>{const article=document.createElement('article');article.className='austa-v39-listing';const title=document.createElement('strong'),amount=document.createElement('span'),date=document.createElement('small');title.textContent=String(item.entry_type||'Əməliyyat');amount.textContent=money(item.amount_delta_minor);date.textContent=item.created_at?new Date(item.created_at).toLocaleString('az-AZ'):'Tarix yoxdur';article.replaceChildren(title,amount,date);list.append(article);});results.append(list);};
  tabs.forEach(([key,label],index)=>{const button=document.createElement('button');button.type='button';button.role='tab';button.setAttribute('aria-selected',String(index===0));button.textContent=label;button.onclick=()=>{tabbar.querySelectorAll('[role=tab]').forEach(tab=>tab.setAttribute('aria-selected',String(tab===button)));render(key);};tabbar.append(button);});host.append(tabbar,results);render('all');
 }catch(e){feedback(host,e?.message||'Balans məlumatı yüklənmədi.',true);if(verified){mountKapitalAccount(host,'wallet');window.AUSTA_ENVIRONMENT?.mountKapitalTestSubjects?.(client,host);}}
}
function cardsPage(){return simplePage('Kartlarım','Kartlarınızı bankın təhlükəsiz ödəniş səhifəsi vasitəsilə idarə edin.','cards');}
async function bindCards(root){
 const host=root.querySelector('[data-pa-host="cards"]');if(!host)return;
 if(!client?.auth){feedback(host,'Kart məlumatlarına baxmaq üçün hesabınıza daxil olun.',true);return;}
 try{
  const auth=await client.auth.getUser();if(auth.error||!auth.data.user)throw auth.error||new Error('Sessiya təsdiqlənmədi.');
  host.replaceChildren();if(window.AUSTA_ENVIRONMENT?.mode?.()==='test'){mountKapitalAccount(host,'card');return;}const status=document.createElement('section');status.className='pa-payment-status';status.innerHTML='<h3>Kart əlavə et</h3><p class="pa-card-availability" role="status">Kart xidməti hələ aktiv deyil.</p><form class="pa-card-form" autocomplete="off"><label>Kart sahibinin adı<input type="text" autocomplete="off" disabled></label><label>Kart nömrəsi<input type="text" inputmode="numeric" autocomplete="off" disabled></label><div class="pa-card-form-row"><label>Etibarlılıq müddəti<input type="text" placeholder="AA/İİ" autocomplete="off" disabled></label><label>CVV/CVC<input type="text" inputmode="numeric" autocomplete="off" disabled></label></div><button type="submit" disabled>Kart əlavə et</button></form><div class="pa-saved-card-list" data-pa-saved-cards role="status">Saxlanmış kartlar yoxlanılır…</div>';host.append(status);
  status.querySelector('form').addEventListener('submit',event=>event.preventDefault());
  const cardsHost=status.querySelector('[data-pa-saved-cards]');
  try{if(typeof client.schema!=='function')throw new Error('Təhlükəsiz kart metadata API-si mövcud deyil.');const result=await client.schema('austa_private').from('saved_payment_tokens').select('id,provider,brand,last4,exp_month,exp_year,created_at').eq('owner_id',auth.data.user.id).order('created_at',{ascending:false}).limit(20);if(result.error)throw result.error;const cards=Array.isArray(result.data)?result.data:[];cardsHost.replaceChildren();if(!cards.length){cardsHost.textContent='Bu hesab üçün saxlanmış kart metadata-sı yoxdur.';return;}const list=document.createElement('ul');list.className='pa-saved-cards';cards.forEach(item=>{const li=document.createElement('li'),title=document.createElement('strong'),last=document.createElement('span'),expiry=document.createElement('small');title.textContent=String(item.brand||item.provider||'Bank kartı');last.textContent='•••• '+String(item.last4||'');expiry.textContent=item.exp_month&&item.exp_year?`Bitmə tarixi: ${String(item.exp_month).padStart(2,'0')}/${item.exp_year}`:'Bitmə tarixi göstərilmir';li.append(title,last,expiry);list.append(li);});cardsHost.append(list);}
  catch{cardsHost.textContent='Kart siyahısı hazırda əlçatan deyil.';}
 }catch(error){feedback(host,error?.message||'Kart məlumatları yüklənmədi.',true);}
}
function favoritesPage(){return simplePage('Seçilmişlər','Saxladığınız aktiv elanlar eyni Supabase istifadəçi hesabından yüklənir.','favorites');}
async function bindFavorites(root){const host=root.querySelector('[data-pa-host="favorites"]');if(!host)return;if(!client?.auth){feedback(host,'Seçilmiş elanlara baxmaq üçün hesabınıza daxil olun.',true);return;}try{const auth=await client.auth.getUser();if(auth.error||!auth.data.user)throw auth.error||new Error('Sessiya təsdiqlənmədi.');const result=await client.from('listing_favorites').select('listing_source,listing_id').eq('user_id',auth.data.user.id).limit(100);if(result.error)throw result.error;const rows=Array.isArray(result.data)?result.data:[];host.replaceChildren();if(!rows.length){feedback(host,'Seçilmiş elanınız yoxdur.');return;}const list=document.createElement('div');list.className='austa-v39-list';rows.forEach(item=>{const card=document.createElement('article');card.className='austa-v39-listing';const copy=document.createElement('div'),title=document.createElement('h4'),detail=document.createElement('p'),open=document.createElement('a');title.textContent='Saxlanılmış elan';detail.textContent=`${item.listing_source} · ${String(item.listing_id).slice(0,8)}`;open.className='austa-v39-btn';open.textContent='Elan detalı';open.href=`?listing=${encodeURIComponent(item.listing_id)}&source=${encodeURIComponent(item.listing_source)}`;copy.append(title,detail);card.append(copy,open);list.append(card);});host.append(list);}catch(e){feedback(host,e?.message||'Seçilmiş elanlar yüklənmədi.',true);}}
function remindersPage(){return simplePage('Servis xatırlatmaları','Avtomobilləriniz və servis qeydlərinizdəki tarix/yürüş məlumatları.','reminders');}
async function bindReminders(root){const host=root.querySelector('[data-pa-host="reminders"]');if(!host)return;if(!client?.auth){feedback(host,'Xatırlatmalara baxmaq üçün hesabınıza daxil olun.',true);return;}try{const auth=await client.auth.getUser();if(auth.error||!auth.data.user)throw auth.error||new Error('Sessiya təsdiqlənmədi.');const cars=await client.from('vehicles').select('id,make,model,year,mileage').eq('user_id',auth.data.user.id).eq('is_active',true).limit(100);if(cars.error)throw cars.error;const vehicles=Array.isArray(cars.data)?cars.data:[];if(!vehicles.length){feedback(host,'Servis xatırlatması üçün avtomobil əlavə edilməyib.');return;}const records=await client.from('vehicle_service_records').select('id,vehicle_id,category,next_service_date,next_service_mileage_km').in('vehicle_id',vehicles.map(v=>v.id)).limit(300);if(records.error)throw records.error;const helper=window.AUSTA_MAINTENANCE;host.replaceChildren();const list=document.createElement('div');list.className='austa-v39-list';(records.data||[]).filter(r=>r.next_service_date||r.next_service_mileage_km!=null).forEach(r=>{const car=vehicles.find(v=>v.id===r.vehicle_id),state=helper?.status(r,Number.isInteger(car?.mileage)?car.mileage:null);const card=document.createElement('article');card.className='austa-v39-listing';const copy=document.createElement('div'),h=document.createElement('h4'),p=document.createElement('p');h.textContent=`${car?.make||'Avtomobil'} ${car?.model||''} · ${r.category||'Servis'}`;p.textContent=`${r.next_service_date||'Tarix yoxdur'} · ${r.next_service_mileage_km??'Yürüş yoxdur'} km · ${state?.state||'Planlaşdırılıb'}`;copy.append(h,p);card.append(copy);list.append(card);});if(!list.childElementCount)feedback(host,'Tarix/yürüş xatırlatması olan servis qeydi yoxdur.');else host.append(list);}catch(e){feedback(host,e?.message||'Servis xatırlatmaları yüklənmədi.',true);}}
function chargingReservationsPage(){return simplePage('Elektrik şarj rezervasiyaları','Müştəri və operator rezervasiyaları mövcud `charging_reservations` məlumat mənbəyindən, RLS icazələri daxilində göstərilir.','charging-reservations');}
async function bindChargingReservations(root){const host=root.querySelector('[data-pa-host="charging-reservations"]');if(!host)return;if(!client?.auth){feedback(host,'Rezervasiyalara baxmaq üçün hesabınıza daxil olun.',true);return;}try{const auth=await client.auth.getUser();if(auth.error||!auth.data.user)throw auth.error||new Error('Sessiya təsdiqlənmədi.');const render=async()=>{const result=await client.from('charging_reservations').select('id,customer_id,station_id,starts_at,ends_at,status,customer_note,created_at').order('starts_at',{ascending:false}).limit(100);if(result.error)throw result.error;const rows=Array.isArray(result.data)?result.data:[];host.replaceChildren();if(!rows.length){feedback(host,'Elektrik şarj rezervasiyası yoxdur.');return;}const list=document.createElement('div');list.className='austa-v39-list';for(const row of rows){const article=document.createElement('article');article.className='austa-v39-listing';const copy=document.createElement('div'),title=document.createElement('h4'),time=document.createElement('p'),note=document.createElement('p'),actions=document.createElement('div');title.textContent='Rezervasiya · '+String(row.status||'status əlçatan deyil');time.textContent=new Date(row.starts_at).toLocaleString('az-AZ',{timeZone:'Asia/Baku'})+' — '+new Date(row.ends_at).toLocaleTimeString('az-AZ',{timeZone:'Asia/Baku'});note.textContent=String(row.customer_note||'Qeyd yoxdur');copy.append(title,time,note);actions.className='austa-v39-actions';if(row.customer_id===auth.data.user.id&&['pending','confirmed'].includes(row.status)){const cancel=document.createElement('button');cancel.type='button';cancel.className='austa-v39-btn';cancel.dataset.paChargingAction='cancel';cancel.dataset.paReservationId=row.id;cancel.textContent='Ləğv et';actions.append(cancel);}else if(row.customer_id!==auth.data.user.id&&row.status==='pending'){const confirm=document.createElement('button');confirm.type='button';confirm.className='austa-v39-btn';confirm.dataset.paChargingAction='confirm';confirm.dataset.paReservationId=row.id;confirm.textContent='Təsdiqlə';actions.append(confirm);}article.append(copy,actions);list.append(article);}host.append(list);};host.onclick=async event=>{const button=event.target.closest?.('[data-pa-charging-action]');if(!button||!host.contains(button))return;button.disabled=true;try{const action=button.dataset.paChargingAction;const result=await client.rpc('manage_charging_reservation',{p_reservation_id:button.dataset.paReservationId,p_action:action==='cancel'?'cancel':'confirm',p_reason:action==='cancel'?'Müştəri şəxsi kabinetdən ləğv etdi':''});if(result.error)throw result.error;await render();}catch(error){feedback(host,error?.message||'Rezervasiya yenilənmədi.',true);}};await render();}catch(error){feedback(host,error?.message||'Rezervasiyalar yüklənmədi.',true);}}
function rentalReservationsPage(){return window.AUSTA_RENTAL_ACCOUNT?.page?.()||'<section class="austa-v39-page active"><h1>İcarə rezervasiyaları</h1><p role="alert">İcarə modulu yüklənmədi. Səhifəni yeniləyin.</p></section>';}
function profilePage(){return '<section class="austa-v39-page active"><button type="button" class="austa-v39-btn austa-v39-back" data-page-open="home">← Hesabın ana səhifəsi</button><h1>Profil</h1><p class="pa-subtitle">Supabase hesabınıza aid şəxsi məlumatlar.</p><div data-pa-profile role="status">Profil yüklənir…</div></section>';}
async function bindProfile(root){const host=root.querySelector('[data-pa-profile]');if(!host||!client?.auth)return;try{const auth=await client.auth.getUser();if(auth.error||!auth.data.user)throw auth.error||new Error('Sessiya təsdiqlənmədi.');const user=auth.data.user,loaded=await client.from('profiles').select('full_name,avatar_url').eq('id',user.id).maybeSingle();if(loaded.error)throw loaded.error;let avatarUrl=loaded.data?.avatar_url||null;const pathResult=await client.rpc('austa_get_my_profile_avatar_path');if(!pathResult.error&&pathResult.data){const signed=await client.storage.from('account-avatars').createSignedUrl(String(pathResult.data),3600);if(!signed.error&&signed.data?.signedUrl)avatarUrl=signed.data.signedUrl;}if(window.AUSTA_PERSONAL_ACCOUNT?.ownerId?.()!==user.id||!host.isConnected)return;profile={...(profile||{}),...(loaded.data||{}),avatar_url:avatarUrl};paint();host.replaceChildren();const form=document.createElement('form');form.className='austa-v39-form';form.innerHTML='<label class="full">Profil şəkli<input name="avatar" type="file" accept="image/jpeg,image/png,image/webp"></label><label class="full">Ad və soyad<input name="full_name" maxlength="120"></label><label class="full">E-poçt<input name="email" type="email" disabled></label><div class="full" data-pa-avatar-note role="status"></div><button class="austa-v39-btn primary" type="submit">Məlumatı saxla</button>';form.elements.full_name.value=String(loaded.data?.full_name||user.user_metadata?.full_name||'');form.elements.email.value=user.email||'';const note=form.querySelector('[data-pa-avatar-note]');note.textContent=avatarUrl?'Şəxsi profil şəkliniz yadda saxlanılıb.':'Profil şəkli əlavə edilməyib.';form.elements.avatar.onchange=async()=>{const file=form.elements.avatar.files?.[0];if(!file)return;if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10*1024*1024){feedback(note,'JPG, PNG və ya WEBP şəkil seçin (giriş faylı maksimum 10 MiB).',true);return;}let bitmap;try{bitmap=await createImageBitmap(file);if(bitmap.width<1||bitmap.height<1||bitmap.width>12000||bitmap.height>12000)throw new Error('Şəklin ölçüləri dəstəklənmir.');const canvas=document.createElement('canvas');canvas.width=512;canvas.height=512;const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Şəkil emalı dəstəklənmir.');const side=Math.min(bitmap.width,bitmap.height),sx=(bitmap.width-side)/2,sy=(bitmap.height-side)/2;ctx.drawImage(bitmap,sx,sy,side,side,0,0,512,512);const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.82));if(!blob||blob.size>2*1024*1024)throw new Error('Sıxılmış profil şəkli 2 MiB-dən böyükdür.');const path=user.id+'/avatar.jpg';const registered=await client.rpc('austa_set_my_profile_avatar_path',{p_path:path});if(registered.error)throw registered.error;const uploaded=await client.storage.from('account-avatars').upload(path,blob,{contentType:'image/jpeg',cacheControl:'3600',upsert:true});if(uploaded.error)throw uploaded.error;const signed=await client.storage.from('account-avatars').createSignedUrl(path,3600);if(signed.error||!signed.data?.signedUrl)throw signed.error||new Error('Şəkil saxlanıldı, lakin önizləmə linki alınmadı.');avatarUrl=signed.data.signedUrl;profile={...(profile||{}),avatar_url:avatarUrl};paint();feedback(note,'Profil şəkli şəxsi yaddaşda yeniləndi.');}catch(error){feedback(note,error?.message||'Profil şəkli yüklənmədi.',true);}finally{bitmap?.close?.();form.elements.avatar.value='';}};form.onsubmit=async event=>{event.preventDefault();const value=String(form.elements.full_name.value||'').trim();if(value.length<2){feedback(note,'Ad və soyad ən azı 2 simvol olmalıdır.',true);return;}const saved=await client.from('profiles').update({full_name:value}).eq('id',user.id).select('id').maybeSingle();if(saved.error||!saved.data){feedback(note,saved.error?.message||'Profil yenilənmədi. Server sahiblik icazəsini təsdiqləmədi.',true);return;}feedback(note,'Profil məlumatları saxlanıldı.');};host.append(form);}catch(e){feedback(host,e?.message||'Profil məlumatları yüklənmədi.',true);}}
async function bindSecurity(root){const panel=root.querySelector('[data-security-phone-panel]'),email=root.querySelector('[data-security-email]'),message=root.querySelector('[data-security-message]');if(!panel)return;const current=client;if(!current?.auth)return;try{const sessionResult=await current.auth.getSession(),session=sessionResult.data?.session;if(email)email.textContent=session?.user?.email||'E-poçt sessiyası mövcud deyil.';if(!session)return;const base=String(current.supabaseUrl||'').replace(/\/$/,'');if(!base)return;const response=await fetch(base+'/functions/v1/whatsapp-send-sms',{headers:{accept:'application/json'},cache:'no-store'});const state=response.ok?await response.json():null;if(state?.enabled!==true)return;panel.style.display='block';}catch{return;}const phone=root.querySelector('#paSecurityPhone'),code=root.querySelector('#paSecurityCode'),send=root.querySelector('[data-security-send]'),verify=root.querySelector('[data-security-verify]');let lastSent=0;const report=text=>{if(message){message.style.display='block';message.textContent=text;}};const toE164=value=>{const digits=String(value||'').replace(/\D/g,'');return /^0\d{9}$/.test(digits)?'+994'+digits.slice(1):/^994\d{9}$/.test(digits)?'+'+digits:/^\d{9}$/.test(digits)?'+994'+digits:null;};send.onclick=async()=>{const normalized=toE164(phone.value);if(!normalized){report('Azərbaycan mobil nömrəsini yoxlayın.');return;}if(Date.now()-lastSent<60000){report('Təkrar kod üçün 60 saniyə gözləyin.');return;}send.disabled=true;try{const result=await current.auth.updateUser({phone:normalized});if(result.error)throw result.error;phone.value=normalized.replace(/^\+994/,'');code.style.display='block';verify.style.display='inline-block';lastSent=Date.now();report('Təsdiq kodu sorğusu qəbul edildi. Mesajdakı kodu daxil edin.');}catch(error){report(error?.message||'Kod sorğusu alınmadı.');}finally{send.disabled=false;}};verify.onclick=async()=>{const normalized=toE164(phone.value),token=String(code.value||'').replace(/\D/g,'');if(!normalized||!/^[0-9]{6}$/.test(token)){report('Nömrə və 6 rəqəmli kodu yoxlayın.');return;}verify.disabled=true;try{const result=await current.auth.verifyOtp({phone:normalized,token,type:'phone_change'});if(result.error)throw result.error;report('Telefon nömrəsi mövcud hesaba təsdiqlənərək bağlandı.');}catch(error){report(error?.message||'Təsdiq alınmadı.');}finally{verify.disabled=false;}};}

function kycPage(){return simplePage('Şəxsiyyətin təsdiqlənməsi','Usta kimi fəaliyyət üçün müraciətinizi və real yoxlama statusunu izləyin.','kyc');}
async function bindKyc(root){
 const host=root.querySelector('[data-pa-host="kyc"]');if(!host)return;
 try{
  const result=await client?.auth?.getUser();const actor=result?.data?.user;if(result?.error||!actor){feedback(host,'Şəxsiyyətinizi təsdiqləmək üçün hesabınıza daxil olun.',true);return;}
  const response=await client.from('provider_profiles').select('kyc_status,auto_check_status,updated_at,rejection_reason').eq('user_id',actor.id).maybeSingle();
  if(!host.isConnected)return;if(response.error)throw response.error;
  const row=response.data;host.replaceChildren();
  const state=document.createElement('article');state.className='austa-v39-card full';const title=document.createElement('h4'),description=document.createElement('p');
  const labels={pending:'Yoxlama gözlənilir',approved:'Təsdiqlənib',rejected:'İmtina edilib',not_submitted:'Müraciət göndərilməyib'};
  title.textContent=row?(labels[row.kyc_status]||String(row.kyc_status||'Yoxlanılır')):'Müraciət göndərilməyib';
  description.textContent=row?.rejection_reason||'Şəxsiyyət sənədləri təhlükəsiz KYC prosesi ilə yoxlanılır.';
  state.append(title,description);if(row?.updated_at){const time=document.createElement('small');time.textContent='Yenilənib: '+new Date(row.updated_at).toLocaleString('az-AZ');state.append(time);}
  const action=document.createElement('button');action.type='button';action.className='austa-v39-btn primary';action.textContent=row?'Peşəkar kabinetə bax':'Peşəkar müraciət yarat';action.onclick=()=>document.querySelector('#austaV39Nav [data-page="registration"]')?.click();state.append(action);host.append(state);
 }catch{feedback(host,'Təsdiq məlumatları yüklənmədi. Yenidən yoxlayın.',true);}
}
let client=null,subscription=null,epoch=0,user=null,profile=null,authState='loading';
let notificationChannel=null,notificationCount=0,orderNotificationCount=0,offerOwner=null,seenOffers=new Set(),offersLoaded=false;
const customPages=new Set(['registration','documents','whatsapp-admin','favorites','reminders','messages','wallet','cards','notifications','profile','security','app-settings','charging-reservations','rental-reservations','kyc']);
function customPage(id){const pages={registration:()=>simplePage('Peşəkar qeydiyyat','Usta, evakuator və yükdaşıma üzrə peşəkar qeydiyyat.','provider-cabinet'),documents:()=>'<section class="austa-v39-page active pa-vehicles"><h1>Sığorta və sənədlər</h1><div data-pa-host="documents" role="region" aria-label="Sığorta və sənədlər">Yüklənir…</div></section>','whatsapp-admin':()=>simplePage('WhatsApp Business · dəstək','Yalnız A-USTA adminləri üçün olan birbaşa müştəri dəstəyi.','whatsapp-admin'),favorites:favoritesPage,reminders:remindersPage,messages:messagesPage,wallet:walletPage,cards:cardsPage,notifications:notificationsPage,profile:profilePage,security:securityPage,'app-settings':settingsPage,'charging-reservations':chargingReservationsPage,'rental-reservations':rentalReservationsPage,kyc:kycPage};return pages[id]?.()||'';}
let documentsLoader;
async function bindVehicleDocuments(host){
 if(!host)return;
 try{
  if(!window.AUSTA_VEHICLE_DOCUMENTS){
   if(!documentsLoader)documentsLoader=new Promise((resolve,reject)=>{const own=document.querySelector('script[src$="personal-account.js"]');if(!own?.src){reject(Error('Sənəd modulu tapılmadı.'));return;}const script=document.createElement('script');script.src=new URL('vehicle-documents.js',own.src).href;script.onload=resolve;script.onerror=()=>{documentsLoader=null;script.remove();reject(Error('Sənəd modulu yüklənmədi.'));};document.head.append(script);});
   await documentsLoader;
  }
  if(host.isConnected)window.AUSTA_VEHICLE_DOCUMENTS.mount(host);
 }catch{if(host.isConnected)feedback(host,'Sənəd bölməsi yüklənmədi. Yenidən açın.',true);}
}
let providerCabinetLoader;
async function bindProviderCabinet(host,availability=false){
 if(!host)return;
 try{
  if(!window.AUSTA_PROVIDER_CABINET){
   if(!providerCabinetLoader)providerCabinetLoader=new Promise((resolve,reject)=>{const own=document.querySelector('script[src$="personal-account.js"]');if(!own?.src){reject(Error('Modul tapılmadı.'));return;}const script=document.createElement('script');script.src=new URL('provider-cabinet.js',own.src).href;script.onload=resolve;script.onerror=()=>{providerCabinetLoader=null;script.remove();reject(Error('Modul yüklənmədi.'));};document.head.append(script);});
   await providerCabinetLoader;
  }
  if(host.isConnected){if(availability)await window.AUSTA_PROVIDER_CABINET.mountAvailability(host,window.AUSTA_SUPABASE);else window.AUSTA_PROVIDER_CABINET.mount(host,window.AUSTA_SUPABASE);}
 }catch{if(host.isConnected)feedback(host,'Peşəkar hesab modulu yüklənmədi. Yenidən açın.',true);}
}
function bindCustomPage(id,root){if(id==='registration')void bindProviderCabinet(root.querySelector('[data-pa-host="provider-cabinet"]'));if(id==='documents')void bindVehicleDocuments(root.querySelector('[data-pa-host="documents"]'));if(notificationChannel){void client?.removeChannel?.(notificationChannel);notificationChannel=null;}if(id==='whatsapp-admin')void window.AUSTA_WHATSAPP_ADMIN?.mount?.(root.querySelector('[data-pa-host=\"whatsapp-admin\"]'));if(id==='kyc')void bindKyc(root);if(id==='favorites')void bindFavorites(root);if(id==='reminders')void bindReminders(root);if(id==='messages')bindMessages(root);if(id==='wallet')void bindWallet(root);if(id==='cards')void bindCards(root);if(id==='notifications')void bindNotifications(root);if(id==='profile')void bindProfile(root);if(id==='security')void bindSecurity(root);if(id==='app-settings')bindAppSettings(root);if(id==='charging-reservations')void bindChargingReservations(root);if(id==='rental-reservations')void window.AUSTA_RENTAL_ACCOUNT?.bind?.(root);}
function handleCustomNavigation(event){const button=event.target.closest?.('[data-page],[data-page-open]');if(!button)return;const id=button.dataset.page||button.dataset.pageOpen;if(id==='home'){return;}if(id==='whatsapp-admin'&&!(profile?.role==='admin'&&profile?.is_active===true))return;if(!customPages.has(id)){if(notificationChannel){void client?.removeChannel?.(notificationChannel);notificationChannel=null;}return;}event.preventDefault();event.stopImmediatePropagation();const root=document.getElementById('austaV39Main');if(!root)return;window.AUSTA_RESTORE_ORDER_PANELS?.();root.innerHTML=customPage(id);document.querySelectorAll('#austaV39Nav [data-page]').forEach(item=>{item.classList.toggle('active',item.dataset.page===id);if(item.dataset.page===id)item.setAttribute('aria-current','page');else item.removeAttribute('aria-current');});bindAuth();bindCustomPage(id,root);root.scrollTop=0;}
if(document.addEventListener)document.addEventListener('click',handleCustomNavigation,true);
async function refreshNotificationCount(){
 const current=client,owner=user?.id;if(!current?.auth||typeof current.rpc!=='function'||!owner)return;
 if(offerOwner!==owner){offerOwner=owner;seenOffers=new Set();offersLoaded=false;orderNotificationCount=0;notificationCount=0;}
 const [count,offers]=await Promise.allSettled([current.rpc('austa_unread_my_notification_count'),current.rpc('austa_list_my_notifications',{p_limit:100})]);
 if(current!==client||user?.id!==owner)return;
 if(count.status==='fulfilled'&&!count.value.error){notificationCount=Math.max(0,Number(count.value.data)||0);}
 if(offers.status==='fulfilled'&&!offers.value.error){
  const rows=(Array.isArray(offers.value.data)?offers.value.data:[]).filter(r=>r.event_type==='service_order_offered');
  orderNotificationCount=rows.filter(r=>!r.read_at).length;
  const fresh=rows.filter(r=>!r.read_at&&!seenOffers.has(r.id));
  if(offersLoaded&&fresh.length){
   try{const sound=new Audio('mobile/assets/austa_order.wav');void sound.play().catch(()=>{});}catch{}
   if(document.querySelector('#austaV39RealOrdersHost #austaRealProviderOrders'))void window.AUSTA_PROVIDER_SERVICE?.refresh?.();
  }
  rows.forEach(r=>seenOffers.add(r.id));offersLoaded=true;
 }
 document.querySelectorAll('[data-pa-notification-count]').forEach(el=>{el.hidden=notificationCount===0;el.textContent=notificationCount>99?'99+':String(notificationCount);});
 document.querySelectorAll('[data-pa-order-count]').forEach(el=>{el.hidden=orderNotificationCount===0;el.textContent=orderNotificationCount>99?'99+':String(orderNotificationCount);});
}
function paint(){if(typeof CustomEvent==='function')window.dispatchEvent?.(new CustomEvent('austa:personal-account-state'));const root=document.getElementById('austaAccountModal');if(!root)return;root.querySelectorAll('[data-page=\"whatsapp-admin\"]').forEach(button=>button.hidden=!(profile?.role==='admin'&&profile?.is_active===true));const name=root.querySelector('[data-pa-name]'),email=root.querySelector('[data-pa-email]'),avatar=root.querySelector('[data-pa-avatar]'),status=root.querySelector('[data-pa-auth-status]');if(name)name.textContent=profile?.full_name||user?.user_metadata?.full_name||'İstifadəçi';if(email)email.textContent=user?.email||(user?'Hesaba daxil oldunuz':'Daxil olmamısınız');root.querySelectorAll('[data-pa-order-count]').forEach(el=>{el.hidden=!user||orderNotificationCount===0;el.textContent=orderNotificationCount>99?'99+':String(orderNotificationCount);});root.querySelectorAll('[data-pa-notification-count]').forEach(el=>{el.hidden=!user||notificationCount===0;el.textContent=notificationCount>99?'99+':String(notificationCount);});if(status)status.textContent=!window.AUSTA_SUPABASE?.auth?'Giriş xidməti hələ hazır deyil. Bağlantı bərpa olunduqda yenidən cəhd edin.':'';if(avatar){const raw=profile?.avatar_url;let url;try{url=new URL(raw);if(url.protocol!=='https:')url=null;}catch{}const avatarKey=url?.href||'fallback';if(avatar.dataset.paAvatarKey!==avatarKey){avatar.dataset.paAvatarKey=avatarKey;avatar.replaceChildren();if(url){const img=document.createElement('img');img.src=url.href;img.alt='';img.referrerPolicy='no-referrer';avatar.append(img);}else{avatar.innerHTML='<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="16" r="9" fill="#b5b5b5"/><path d="M6 46a18 18 0 0 1 36 0" fill="#b5b5b5"/></svg>';}}}root.querySelectorAll('[data-pa-auth-entry]').forEach(el=>el.hidden=authState!=='signed-out');const stats=root.querySelector('[data-pa-real-stats]'),rows=window.AUSTA_MY_REAL_LISTINGS,listingState=window.AUSTA_MY_LIFECYCLE?.state?.();if(stats){stats.replaceChildren();if(user&&Array.isArray(rows)&&listingState?.ownerId===user.id&&rows.every(row=>row.owner_id===user.id)&&listingState?.kind==='ready'&&!(listingState.failed||[]).length){const values=[['Bütün elanlar',rows.length],['Aktiv elanlar',rows.filter(item=>item.status==='active').length],['Qaralamalar',rows.filter(item=>item.status==='draft').length]];for(const[label,value]of values){const card=document.createElement('article');card.className='pa-stat-card';const title=document.createElement('span'),count=document.createElement('strong');title.textContent=label;count.textContent=String(value);card.append(title,count);stats.append(card);}stats.hidden=false;}else stats.hidden=true;}}
async function sync(){const current=client,revision=++epoch;user=null;profile=null;authState='loading';paint();try{const result=await current.auth.getUser();if(current!==client||revision!==epoch)return;user=result.error?null:result.data?.user||null;authState=user?'signed-in':'signed-out';paint();if(!user){notificationCount=0;orderNotificationCount=0;offerOwner=null;seenOffers.clear();offersLoaded=false;paint();return;}void refreshNotificationCount();const id=user.id;const resultProfile=await current.from('profiles').select('full_name,avatar_url,role,is_active').eq('id',id).maybeSingle();if(current!==client||revision!==epoch||user?.id!==id)return;profile=resultProfile.error?null:resultProfile.data;try{const path=await current.rpc('austa_get_my_profile_avatar_path');if(current!==client||revision!==epoch||user?.id!==id)return;if(!path.error&&typeof path.data==='string'&&path.data.startsWith(id+'/')){const avatar=await current.storage.from('account-avatars').createSignedUrl(path.data,3600);if(current!==client||revision!==epoch||user?.id!==id)return;if(!avatar.error&&avatar.data?.signedUrl)profile={...(profile||{}),avatar_url:avatar.data.signedUrl};}}catch{}if(current!==client||revision!==epoch||user?.id!==id)return;if(profile)window.AUSTA_V39_SYNC_ROLE?.(profile.is_active===true?profile.role:'customer');paint();}catch{if(current===client&&revision===epoch){user=null;profile=null;authState='signed-out';paint();}}}
function bindMenu(){const nav=document.getElementById('austaV39Nav');if(!nav)return;const toggle=nav.querySelector('[data-pa-menu-toggle]');if(toggle&&!toggle.dataset.paToggleBound){nav.classList.remove('pa-nav-expanded');toggle.dataset.paToggleBound='1';}if(toggle)toggle.onclick=()=>{const expanded=toggle.getAttribute('aria-expanded')!=='true';toggle.setAttribute('aria-expanded',String(expanded));nav.classList.toggle('pa-nav-expanded',expanded);};if(nav.dataset.paMenuBound)return;nav.dataset.paMenuBound='1';nav.addEventListener('click',event=>{if(!event.target.closest?.('[data-page]'))return;nav.classList.remove('pa-nav-expanded');nav.querySelector('[data-pa-menu-toggle]')?.setAttribute('aria-expanded','false');if(window.matchMedia?.('(max-width:650px)')?.matches)nav.querySelector('[data-pa-menu-toggle]')?.focus({preventScroll:true});});}
function bindOrdersAvailability(){
 const orders=document.getElementById('austaV39RealOrdersHost');if(!orders||orders.parentElement.querySelector('[data-pa-provider-availability]'))return;
 const host=document.createElement('article');host.className='austa-v39-card full';host.dataset.paProviderAvailability='';host.hidden=true;orders.before(host);orders.parentElement.querySelector('[data-order-view="customer"]')?.click();void bindProviderCabinet(host,true);
}
// Legacy login starts location solely by role. Online consent is now controlled by the orders module.
function protectLegacyProviderLocation(api){if(api){api.stopLocationSync?.();api.startLocationSync=()=>{};}return api;}
if(window.AUSTA_PROVIDER_SERVICE)protectLegacyProviderLocation(window.AUSTA_PROVIDER_SERVICE);
else {let api;Object.defineProperty(window,'AUSTA_PROVIDER_SERVICE',{configurable:true,enumerable:true,get:()=>api,set:value=>{api=protectLegacyProviderLocation(value);}});}
function bindAuth(){bindOrdersAvailability();if(!document.querySelector('#austaV39Main [data-pa-host="provider-cabinet"]'))window.AUSTA_PROVIDER_CABINET?.mount(null);if(!document.querySelector('#austaV39Main [data-pa-host="documents"]'))window.AUSTA_VEHICLE_DOCUMENTS?.mount(null);window.AUSTA_MY_VEHICLES?.mount(document.querySelector('#austaV39Main [data-my-vehicles]'));bindMenu();const next=window.AUSTA_SUPABASE;if(!next?.auth){if(client){subscription?.unsubscribe();subscription=null;}client=null;user=null;profile=null;authState='signed-out';paint();return;}if(next===client){paint();return;}subscription?.unsubscribe();client=next;subscription=client.auth.onAuthStateChange((event)=>{++epoch;user=null;profile=null;authState=event==='SIGNED_OUT'?'signed-out':'loading';if(event==='SIGNED_OUT'){window.AUSTA_PROVIDER_CABINET?.stopAvailability();const availability=document.querySelector('[data-pa-provider-availability]');if(availability){availability.hidden=true;availability.replaceChildren();}notificationCount=0;orderNotificationCount=0;offerOwner=null;seenOffers.clear();offersLoaded=false;if(notificationChannel){void client.removeChannel(notificationChannel);notificationChannel=null;}}paint();if(event!=='SIGNED_OUT')setTimeout(sync,0);})?.data?.subscription;void sync();}
window.AUSTA_PERSONAL_ACCOUNT=Object.freeze({ownerId:()=>user?.id||null,role:()=>profile?.is_active===true?normalizeRole(profile.role):'customer',icon,items,normalizeRole,sidebar,dashboard,vehicles,securityPage,bindSecurity,bindAuth,paint,refreshNotificationCount});
})();

/* V4.15: full account page route; existing account sections remain mounted in place. */
(function(){
'use strict';
const ACCOUNT_HASH='#account';
const accountScriptUrl=document.currentScript?.src||document.querySelector('script[src$="personal-account.js"]')?.src||(typeof location!=='undefined'?location.href:'');
let routeReady=false;
let routeOpener=null;
let accountCategoryNav=null,accountFavoritesButton=null;
let previousHelpLabel=null;
function modal(){return document.getElementById('austaAccountModal');}
const accountCategories=[['cars','Avtomobillər'],['dealer','Avtosalonlar'],['service','Avtoservislər'],['rent','Rent a Car'],['parts','Ehtiyat hissələri'],['accessories','Aksesuarlar'],['moto','Motosikletlər'],['special','Xüsusi texnika'],['bus','Avtobuslar'],['water','Su nəqliyyatı'],['caravan','Avtokaravanlar'],['trailer','Qoşqular'],['plate','Avtomobil nömrələri'],['usta','Ustalar'],['leasing','Lizinq'],['insurance','Sığorta'],['sober_driver','Ayıq sürücü']];
function mountAccountChrome(){
 const header=document.getElementById('austaMainHeader');if(!header)return;
 if(!header.querySelector('.v351-category-nav')&&!accountCategoryNav){accountCategoryNav=document.createElement('nav');accountCategoryNav.className='pa-v415-category-nav';accountCategoryNav.setAttribute('aria-label','A-USTA kateqoriyaları');for(const[key,label]of accountCategories){const button=document.createElement('button');button.type='button';button.dataset.paCategory=key;button.textContent=label;accountCategoryNav.append(button);}header.after(accountCategoryNav);}
 if(!accountFavoritesButton){const actions=header.querySelector('.austa-header-actions');if(actions){accountFavoritesButton=document.createElement('button');accountFavoritesButton.type='button';accountFavoritesButton.className='austa-header-mini pa-v415-favorites';accountFavoritesButton.setAttribute('aria-label','Seçilmişlər');accountFavoritesButton.textContent='♡ Seçilmişlər';actions.insertBefore(accountFavoritesButton,header.querySelector('#austaHeaderMessages'));}}
 const help=header.querySelector('#austaHeaderHelp');if(help){if(previousHelpLabel===null)previousHelpLabel=help.getAttribute('aria-label');help.setAttribute('aria-label','Dəstək və Yardım');}
}
function unmountAccountChrome(){accountCategoryNav?.remove();accountFavoritesButton?.remove();accountCategoryNav=null;accountFavoritesButton=null;const help=document.getElementById('austaHeaderHelp');if(help&&previousHelpLabel!==null)help.setAttribute('aria-label',previousHelpLabel);previousHelpLabel=null;}
function installStyles(){
 if(document.getElementById('austaAccountPageV415Style'))return;
 const link=document.createElement('link');link.id='austaAccountPageV415Style';link.rel='stylesheet';
link.href=new URL('account-page-v415.css',accountScriptUrl).href;
 document.head.append(link);
}
function placePage(){
 const root=modal(),header=document.getElementById('austaMainHeader');
 if(!root)return;
 const anchor=accountCategoryNav?.isConnected?accountCategoryNav:header;
 if(anchor?.parentElement){
  if(anchor.nextElementSibling!==root)anchor.after(root);
  return;
 }
 if(root.parentElement!==document.body||document.body.firstElementChild!==root)document.body.prepend(root);
}
function showPage(){
 const root=modal();if(!root)return false;
 mountAccountChrome();
 placePage();root.removeAttribute('role');root.removeAttribute('aria-modal');root.setAttribute('aria-label','A-USTA şəxsi kabinet səhifəsi');
 root.classList.add('open');document.body.classList.add('austa-account-page');
 window.scrollTo?.(0,0);
 const role=window.AUSTA_PERSONAL_ACCOUNT?.role?.()||'customer';
 window.AUSTA_V39_SHOW_ROLE?.(role);
 setTimeout(enhanceDashboard,0);
 setTimeout(()=>{const q=new URLSearchParams(location.search);if([q.get('rental_listing'),q.get('rental_booking')].some(x=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x||'')))(root.querySelector('#austaV39Nav [data-page="rental-reservations"]')||root.querySelector('[data-page-open="rental-reservations"]'))?.click();},0);
 setTimeout(()=>{root.querySelector('.pa-primary-navigation [data-page="home"]')?.focus({preventScroll:true});},0);
 return true;
}
function hidePage(){const root=modal();if(!root)return;window.AUSTA_RESTORE_ORDER_PANELS?.();root.classList.remove('open');document.body.classList.remove('austa-account-page');unmountAccountChrome();if(root.contains(document.activeElement))(routeOpener?.isConnected?routeOpener:document.getElementById('headerAccountLink'))?.focus?.({preventScroll:true});routeOpener=null;}
function enhanceDashboard(){
 const main=document.getElementById('austaV39Main'),dashboard=main?.querySelector('.pa-dashboard');
 if(!dashboard||dashboard.querySelector('[data-pa-v415-summary]'))return;
 const section=document.createElement('section');section.className='pa-v415-summary';section.dataset.paV415Summary='';section.setAttribute('aria-label','Ümumi hesab statistikası');
 section.innerHTML='<article class="pa-v415-card pa-v415-balance"><span>Şəxsi hesab</span><strong data-pa-v415-balance>Məlumat yoxdur</strong><button type="button" class="pa-v415-action" data-page-open="wallet">Balansı artır</button></article><article class="pa-v415-card pa-v415-paid"><span>Ödənişli elan balansı</span><strong data-pa-v415-paid>Məlumat yoxdur</strong><small>Hesab üçün təsdiqlənmiş balans mənbəyi olduqda göstəriləcək.</small><button type="button" class="pa-v415-action" data-v415-add-listing>Elan yerləşdir</button></article><article class="pa-v415-card pa-v415-listing-stats"><span>Elanların statistikası</span><div class="pa-v415-counts"><div><strong data-pa-v415-count="all">—</strong><small>Bütün elanlar</small></div><div><strong data-pa-v415-count="active">—</strong><small>Aktiv</small></div><div><strong data-pa-v415-count="pending">—</strong><small>Gözləmədə</small></div><div><strong data-pa-v415-count="rejected">—</strong><small>İmtina</small></div><div><strong data-pa-v415-count="expired">—</strong><small>Müddəti bitmiş</small></div></div></article>';
 (dashboard.querySelector('.pa-auth-entry')||dashboard.querySelector('.pa-subtitle'))?.after(section);
 const history=document.createElement('section');history.className='pa-v415-history';history.setAttribute('aria-labelledby','paV415HistoryHeading');history.innerHTML='<h2 id="paV415HistoryHeading">Əməliyyat tarixçəsi</h2><div class="pa-transaction-tabs" role="tablist" aria-label="Əməliyyat növü"><button type="button" role="tab" aria-selected="true" data-pa-ledger-tab="all">Bütün əməliyyatlar</button><button type="button" role="tab" aria-selected="false" data-pa-ledger-tab="personal">Şəxsi hesab</button><button type="button" role="tab" aria-selected="false" data-pa-ledger-tab="packages">Paketlər və yerləşdirmələr</button></div><div class="pa-transaction-results" data-pa-dashboard-ledger role="status"><p class="austa-v39-empty">Əməliyyat tarixçəsi yüklənir…</p></div>';
 section.after(history);
 const results=history.querySelector('[data-pa-dashboard-ledger]');let ledger=[];
 const showLedger=key=>{results.replaceChildren();const visible=ledger.filter(item=>key==='all'||(key==='personal'?/^(topup_|payout_)/.test(String(item.entry_type||'')):/^(listing|package)/.test(String(item.entry_type||''))));if(!visible.length){const empty=document.createElement('p');empty.className='austa-v39-empty';empty.textContent='Hazırda sizin əməliyyatınız yoxdur. Burada təsdiqlənmiş hesab və yerləşdirmə tarixçəniz görünəcək.';results.append(empty);return;}const list=document.createElement('div');list.className='austa-v39-list';visible.forEach(item=>{const row=document.createElement('article');row.className='austa-v39-listing';const label=document.createElement('strong'),amount=document.createElement('span'),date=document.createElement('small');label.textContent=String(item.entry_type||'Əməliyyat');amount.textContent=Number.isSafeInteger(Number(item.amount_delta_minor))?`${(Number(item.amount_delta_minor)/100).toFixed(2)} ${String(item.currency||'AZN')}`:'Məbləğ əlçatan deyil';date.textContent=item.created_at?new Date(item.created_at).toLocaleString('az-AZ'):'Tarix əlçatan deyil';row.append(label,amount,date);list.append(row);});results.append(list);};
 history.querySelectorAll('[data-pa-ledger-tab]').forEach(tab=>tab.addEventListener('click',()=>{history.querySelectorAll('[data-pa-ledger-tab]').forEach(item=>item.setAttribute('aria-selected',String(item===tab)));showLedger(tab.dataset.paLedgerTab);}));
 const client=window.AUSTA_SUPABASE;
 if(client?.auth){void (async()=>{try{const auth=await client.auth.getUser();if(auth.error||!auth.data.user){results.innerHTML='<p class="austa-v39-empty">Əməliyyatlara baxmaq üçün hesabınıza daxil olun.</p>';return;}const ledgerOwner=auth.data.user.id;const result=await client.rpc('austa_get_my_wallet_statement');if(window.AUSTA_PERSONAL_ACCOUNT?.ownerId?.()!==ledgerOwner)return;if(result.error)throw result.error;const row=Array.isArray(result.data)?result.data[0]:result.data;if(row){const value=Number(row.balance_minor);section.querySelector('[data-pa-v415-balance]').textContent=Number.isSafeInteger(value)?(value/100).toFixed(2)+' '+String(row.currency||'AZN'):'Məlumat yoxdur';ledger=Array.isArray(row.ledger)?row.ledger:[];showLedger('all');}else{showLedger('all');}}catch{section.querySelector('[data-pa-v415-balance]').textContent='Məlumat yoxdur';results.innerHTML='<p class="austa-v39-empty">Əməliyyat məlumatı təhlükəsiz hesab xidməti vasitəsilə əlçatan deyil.</p>';}})();}else results.innerHTML='<p class="austa-v39-empty">Əməliyyatlara baxmaq üçün hesabınıza daxil olun.</p>';
 if(client?.auth&&window.AUSTA_ENVIRONMENT?.mode?.()==='test'){
  const testBalance=document.createElement('small');testBalance.setAttribute('role','status');testBalance.textContent='TEST balansı yoxlanılır…';section.querySelector('.pa-v415-balance').append(testBalance);
  void window.AUSTA_ENVIRONMENT.kapitalTestRequest(client,'test-account').then(data=>{testBalance.textContent=data.test===true&&Number.isSafeInteger(data.balance_minor)?'TEST balansı: '+(data.balance_minor/100).toFixed(2)+' AZN':'TEST balansı təsdiqlənmədi.';},()=>{testBalance.textContent='TEST balansı əlçatan deyil.';});
 }
 const updateListingCounts=()=>{const listingState=window.AUSTA_MY_LIFECYCLE?.state?.(),listings=window.AUSTA_MY_REAL_LISTINGS;const ownerId=window.AUSTA_PERSONAL_ACCOUNT?.ownerId?.();const ready=Boolean(ownerId)&&Array.isArray(listings)&&listingState?.ownerId===ownerId&&listings.every(row=>row.owner_id===ownerId)&&listingState?.kind==='ready'&&!(listingState.failed||[]).length;for(const key of ['all','active','pending','rejected','expired']){const target=section.querySelector('[data-pa-v415-count="'+key+'"]');if(target)target.textContent=ready?String(key==='all'?listings.length:listings.filter(item=>String(item.status||'').toLowerCase()===key).length):'—';}};
 let lastOwner=window.AUSTA_PERSONAL_ACCOUNT?.ownerId?.();const refreshCounts=()=>{const owner=window.AUSTA_PERSONAL_ACCOUNT?.ownerId?.();if(owner!==lastOwner){lastOwner=owner;ledger=[];section.querySelector('[data-pa-v415-balance]').textContent='Məlumat yoxdur';results.replaceChildren();}if(!section.isConnected){window.removeEventListener('austa:owned-listings-state',refreshCounts);window.removeEventListener('austa:personal-account-state',refreshCounts);return;}updateListingCounts();};
 window.addEventListener('austa:owned-listings-state',refreshCounts);window.addEventListener('austa:personal-account-state',refreshCounts);updateListingCounts();void window.AUSTA_MY_LIFECYCLE?.load?.().catch?.(()=>{});

}
function open(push=true){
 const root=modal();if(!root)return;
 if(!document.body.classList.contains('austa-account-page'))routeOpener=document.activeElement;
 if(push&&location.hash!==ACCOUNT_HASH){history.pushState({austaAccountRoute:true},'',location.pathname+location.search+ACCOUNT_HASH);}
 showPage();
}
function close(){
 if(history.state?.austaAccountRoute){history.back();return;}
 const clean=location.pathname+location.search;
 history.replaceState(history.state,'',clean);hidePage();
}
function bind(){
 if(routeReady||!document.addEventListener||!document.head?.append)return;routeReady=true;installStyles();
 document.addEventListener('click',event=>{
  const header=event.target.closest?.('#headerAccountLink');
  if(header){event.preventDefault();event.stopImmediatePropagation();open(true);return;}
  if(event.target.closest?.('#austaV39Nav [data-page="home"]')&&document.body.classList.contains('austa-account-page'))setTimeout(enhanceDashboard,0);
  const category=event.target.closest?.('[data-pa-category],#austaMainHeader [data-v351-category]');if(category&&document.body.classList.contains('austa-account-page')){event.preventDefault();event.stopImmediatePropagation();const key=category.dataset.paCategory||category.dataset.v351Category;const more=category.closest('details');if(more)more.open=false;close();setTimeout(()=>window.AUSTA_V151_MARKETPLACE?.openCategory?.(key),50);return;}
  if(event.target.closest?.('.pa-v415-favorites')&&document.body.classList.contains('austa-account-page')){document.querySelector('#austaV39Nav [data-page="favorites"]')?.click();return;}
  const closeButton=event.target.closest?.('#austaAccountModal .austa-v39-close');
  if(closeButton&&document.body.classList.contains('austa-account-page')){event.preventDefault();event.stopImmediatePropagation();close();return;}
  if(event.target===modal()&&document.body.classList.contains('austa-account-page')){event.preventDefault();event.stopImmediatePropagation();return;}
  const add=event.target.closest?.('[data-v415-add-listing]');
  if(add){event.preventDefault();event.stopImmediatePropagation();if(window.AUSTA_V153C?.open)window.AUSTA_V153C.open();else document.getElementById('austaHeaderAddListing')?.click();}
 },true);
 document.addEventListener('keydown',event=>{
  if(!document.body.classList.contains('austa-account-page'))return;
  if(document.querySelector('dialog[open]'))return;
  if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();close();}
  else if(event.key==='Tab'&&event.target.closest?.('#austaAccountModal'))event.stopPropagation();
 },true);
 window.addEventListener('popstate',()=>{if(location.hash===ACCOUNT_HASH)showPage();else hidePage();});
 window.addEventListener('hashchange',()=>{if(location.hash===ACCOUNT_HASH)showPage();else hidePage();});
 if(location.hash===ACCOUNT_HASH)setTimeout(()=>open(false),180);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
window.AUSTA_ACCOUNT_PAGE_V415=Object.freeze({open,close,show:showPage,hide:hidePage});
})();

/* Participant-scoped Rent a Car reservations and private handover evidence. */
(function(){
'use strict';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const labels={pending:'Təsdiq gözləyir',confirmed:'Təsdiqlənib · götürülmə yoxlaması',active:'İcarədədir · qaytarılma yoxlaması',completed:'Tamamlanıb',cancelled:'Ləğv edilib'};
const selectFields='listing_id,owner_id,brand,model,year,region,district,daily_price,deposit,currency,status';
function page(){return '<section class="austa-v39-page active"><button type="button" class="austa-v39-btn austa-v39-back" data-page-open="home">← Hesabın ana səhifəsi</button><h1>İcarə rezervasiyaları</h1><p class="pa-subtitle">Rezervasiyalar, avtomobilin götürülmə/qaytarılma yoxlamaları və tərəflərin təsdiqləri hesabınızla sinxron saxlanılır.</p><div data-rental-host role="status">Yüklənir…</div></section>';}
function message(host,text,error){host.replaceChildren();const p=document.createElement('p');p.className=error?'austa-v39-empty pa-inline-error':'austa-v39-empty';p.setAttribute('role',error?'alert':'status');p.textContent=text;host.append(p);}
function actionButton(text,run,secondary=false){const b=document.createElement('button');b.type='button';b.className='austa-v39-btn'+(secondary?'':' primary');b.textContent=text;b.onclick=run;return b;}
function field(label,type,name,required=true){const l=document.createElement('label');l.className='austa-v39-rental-field';l.textContent=label;const e=document.createElement('input');e.type=type;e.name=name;e.required=required;if(type==='file'){e.accept='image/jpeg,image/png,image/webp';e.multiple=true;}l.append(e);return {label:l,input:e};}
const photoLabels={front:'Ön tərəf',rear:'Arxa tərəf',left:'Sol tərəf',right:'Sağ tərəf',interior:'Salon',damage:'Zədə',other:'Digər'};
const requiredPhotos=['front','rear','left','right','interior'];
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const rentalError=e=>e?.code==='23P01'?'Bu tarixlərdə avtomobil artıq rezerv olunub.':e?.code==='42501'?'Bu əməliyyat üçün icazə yoxdur.':e?.code==='23514'?'Tələb olunan bütün şəkilləri yoxlayın.':e?.code==='55000'?'Mərhələ dəyişib və ya təsdiqlənib. Yenilə düyməsinə basın.':'Əməliyyat tamamlanmadı. Məlumatları yoxlayıb yenidən cəhd edin.';
async function bind(root){
 const host=root.querySelector('[data-rental-host]'),client=window.AUSTA_SUPABASE;
 if(!host)return;
 if(!client?.auth){message(host,'Rezervasiya xidməti müvəqqəti əlçatan deyil.',true);return;}
 const q=new URLSearchParams(location.search);
 let focusListing=uuid.test(q.get('rental_listing')||'')?q.get('rental_listing'):null;
 let focusBooking=uuid.test(q.get('rental_booking')||'')?q.get('rental_booking'):null;
 let actor;
 try{const auth=await client.auth.getUser();if(auth.error||!auth.data?.user)throw Error();actor=auth.data.user;}
 catch{message(host,'Rezervasiyalara baxmaq üçün hesabınıza daxil olun.',true);return;}
 const textNode=(tag,value)=>{const el=document.createElement(tag);el.textContent=value;return el;};
 const checked=async query=>{const r=await query;if(r.error)throw r.error;return r.data;};
 const historyFields='id,customer_id,owner_id,listing_id,vehicle_name,pickup_at,return_at,pickup_address,return_address,daily_price,total_price,deposit_amount,currency,status,customer_note,owner_note,created_at';
 const assertSession=async()=>{const a=await client.auth.getUser();if(a.error||a.data?.user?.id!==actor.id)throw {code:'42501'};};
 const rpc=async(name,args)=>{await assertSession();return checked(client.rpc(name,args));};
 let loadSeq=0,dirty=false,refreshing=false,writing=0,lastSnapshot=null;
 // Do not discard an unfinished reservation or inspection during a remote update.
 host.addEventListener('input',()=>{dirty=true;});host.addEventListener('change',()=>{dirty=true;});
 const snapshotFields='id,status,updated_at,rental_inspections(id,stage,rental_signoffs(id,accepted,signed_at),rental_evidence(id),rental_damage_reports(id))';
 const stable=v=>Array.isArray(v)?v.map(stable).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
 async function snapshot(){
  await assertSession();
  const rows=await checked(client.from('rental_bookings').select(snapshotFields).or(`customer_id.eq.${actor.id},owner_id.eq.${actor.id}`).order('created_at',{ascending:false}).limit(100));
  if(focusBooking&&!rows.some(x=>x.id===focusBooking)){const focused=await checked(client.from('rental_bookings').select(snapshotFields).eq('id',focusBooking).maybeSingle());if(focused)rows.push(focused);}
  return JSON.stringify(stable(rows));
 }
 async function render(background=false){
  const sequence=++loadSeq;
  const [listings,history,focused]=await Promise.all([
   checked(client.from('rental_listings').select(selectFields).eq('status','active').order('daily_price').limit(100)).catch(()=>null),
   checked(client.from('rental_bookings').select(historyFields).or(`customer_id.eq.${actor.id},owner_id.eq.${actor.id}`).order('created_at',{ascending:false}).limit(100)),
   focusBooking?checked(client.from('rental_bookings').select(historyFields).eq('id',focusBooking).maybeSingle()):Promise.resolve(null)
  ]);
  const selectedListing=focusListing?await checked(client.from('rental_listings').select(selectFields).eq('listing_id',focusListing).eq('status','active').maybeSingle()).catch(()=>null):null;
  if(sequence!==loadSeq||!host.isConnected||(background&&(dirty||writing)))return false;
  dirty=false;
  const bookings=focused?[focused,...(history||[]).filter(x=>x.id!==focused.id)]:history||[];
  host.replaceChildren(actionButton('Yenilə',()=>{if(!dirty||confirm('Saxlanmamış məlumatlar silinə bilər. Yeniləyək?'))void safeRender();},true));const syncNote=textNode('p','');syncNote.setAttribute('role','status');syncNote.dataset.rentalSyncNote='';host.append(syncNote);
  const form=document.createElement('form');form.className='austa-v39-card full';form.append(textNode('h3','Avtomobil icarəsi üçün müraciət'));
  const listingLabel=textNode('label','Avtomobil');listingLabel.className='austa-v39-rental-field';const listingSelect=document.createElement('select');listingSelect.required=true;const initial=textNode('option','Avtomobil seçin');initial.value='';listingSelect.append(initial);
  const candidates=focusListing?(selectedListing?[selectedListing]:[]):listings||[];
  for(const item of candidates){if(item.owner_id===actor.id)continue;const option=textNode('option',`${item.brand||''} ${item.model||''} · ${item.year||''} · ${item.daily_price} ${item.currency||'AZN'} / gün`);option.value=item.listing_id;listingSelect.append(option);}
  if(focusListing){listingSelect.value=focusListing;listingSelect.disabled=true;if(!listingSelect.value)form.append(textNode('p','Seçilmiş avtomobil hazırda icarə üçün əlçatan deyil.'));}
  listingLabel.append(listingSelect);form.append(listingLabel);if(!focusListing&&!listings)form.append(textNode('p','İcarə elanları müvəqqəti yüklənmədi. Rezervasiya tarixçəniz aşağıdadır.'));
  const pickup=field('Götürülmə vaxtı','datetime-local','pickup'),ret=field('Qaytarılma vaxtı','datetime-local','return'),pickupAddress=field('Götürülmə ünvanı','text','pickup_address'),returnAddress=field('Qaytarılma ünvanı','text','return_address'),note=field('Qeyd','text','customer_note',false);
  form.append(pickup.label,ret.label,pickupAddress.label,returnAddress.label,note.label);
  const submit=textNode('button','Rezervasiya göndər');submit.type='submit';submit.className='austa-v39-btn primary';submit.disabled=Boolean(focusListing&&!listingSelect.value);const result=textNode('p','');result.setAttribute('role','status');form.append(submit,result);
  form.onsubmit=async event=>{event.preventDefault();submit.disabled=true;writing++;try{const from=new Date(pickup.input.value),to=new Date(ret.input.value);if(!listingSelect.value||!Number.isFinite(+from)||!Number.isFinite(+to)||to<=from||from<=new Date()){result.textContent='Avtomobili və gələcək götürülmə/qaytarılma vaxtlarını yoxlayın.';return;}
   const saved=await rpc('austa_rental_create_booking',{p_listing_id:listingSelect.value,p_pickup_at:from.toISOString(),p_return_at:to.toISOString(),p_pickup_address:pickupAddress.input.value.trim(),p_return_address:returnAddress.input.value.trim(),p_customer_note:note.input.value.trim()});
   focusBooking=saved?.id||saved?.[0]?.id||null;focusListing=null;const url=new URL(location.href);url.searchParams.delete('rental_listing');if(focusBooking)url.searchParams.set('rental_booking',focusBooking);historyReplace(url);await render();
  }catch(e){result.textContent=rentalError(e);}finally{submit.disabled=false;writing--;}};
  host.append(form);
  if(!bookings.length){host.append(textNode('p','Rezervasiya tarixçəsi boşdur.'));return;}
  const list=document.createElement('div');list.className='austa-v39-list';host.append(list);
  for(const b of bookings){
   if(sequence!==loadSeq||!host.isConnected)return;
   const card=document.createElement('article');card.className='austa-v39-listing';const owner=b.owner_id===actor.id;card.append(textNode('h3',`${b.vehicle_name||'Avtomobil'} · ${labels[b.status]||b.status}`),textNode('p',owner?'Gələn rezervasiya':'Rezervasiyam'),textNode('p',`${new Date(b.pickup_at).toLocaleString('az-AZ')} — ${new Date(b.return_at).toLocaleString('az-AZ')}`),textNode('p',`Gündəlik ${b.daily_price} ${b.currency||''} · Cəmi ${b.total_price} ${b.currency||''} · Depozit ${b.deposit_amount||0} ${b.currency||''}`),textNode('p',`Götürülmə: ${b.pickup_address} · Qaytarılma: ${b.return_address}`));
   if(b.customer_note)card.append(textNode('p','Müştəri qeydi: '+b.customer_note));if(b.owner_note)card.append(textNode('p','Sahibin qeydi: '+b.owner_note));
   const actions=document.createElement('div');actions.className='austa-v39-actions';card.append(actions);list.append(card);
   const act=async(action)=>{if(!confirm(action==='confirm'?'Rezervasiyanı təsdiqləyirsiniz?':'Rezervasiyanı ləğv edirsiniz?'))return;writing++;try{await rpc('austa_rental_booking_action',{p_booking_id:b.id,p_action:action,p_owner_note:''});await render();}catch(e){alert(rentalError(e));}finally{writing--;}};
   if(owner&&b.status==='pending')actions.append(actionButton('Təsdiqlə',()=>act('confirm')),actionButton('İmtina et',()=>act('decline'),true));
   if(['pending','confirmed'].includes(b.status))actions.append(actionButton('Ləğv et',()=>act('cancel'),true));
   const current=b.status==='confirmed'?'pickup':b.status==='active'?'return':null;
   const inspections=await checked(client.from('rental_inspections').select('id,stage,mileage_km,fuel_level_percent,notes,captured_at').eq('booking_id',b.id));
   for(const stage of ['pickup','return']){
    const inspection=(inspections||[]).find(i=>i.stage===stage);
    if(!inspection&&stage!==current)continue;
    const panel=document.createElement('section');panel.className='austa-v39-rental-inspection';panel.append(textNode('h4',stage==='pickup'?'Təhvil (götürülmə) qeydi':'Təslim (qaytarılma) qeydi'));card.append(panel);
    let evidence=[],signoffs=[],visible=[];
    if(inspection){
     panel.append(textNode('p',`${inspection.mileage_km} km · Yanacaq ${inspection.fuel_level_percent}% · ${new Date(inspection.captured_at).toLocaleString('az-AZ')}`));if(inspection.notes)panel.append(textNode('p',inspection.notes));
     const [files,signs,damages]=await Promise.all([checked(client.from('rental_evidence').select('storage_path,view_label,description').eq('inspection_id',inspection.id)),checked(client.from('rental_signoffs').select('signer_id,accepted,signed_at,comment').eq('inspection_id',inspection.id)),checked(client.from('rental_damage_reports').select('view_label,description,is_new_damage').eq('inspection_id',inspection.id))]);
     evidence=files||[];signoffs=signs||[];
     const gallery=document.createElement('div');gallery.style.cssText='display:flex;flex-wrap:wrap;gap:8px';panel.append(gallery);
     for(const row of evidence){const signed=await client.storage.from('rental-evidence').createSignedUrl(row.storage_path,900);const figure=document.createElement('figure');figure.style.margin='0';figure.append(textNode('figcaption',photoLabels[row.view_label]||row.view_label));
      if(!signed.error&&signed.data?.signedUrl){visible.push(row.view_label);const link=document.createElement('a');link.href=signed.data.signedUrl;link.target='_blank';link.rel='noopener noreferrer';const image=document.createElement('img');image.src=signed.data.signedUrl;image.alt=photoLabels[row.view_label]||'Təhvil şəkli';image.style.cssText='width:140px;height:100px;object-fit:cover;border-radius:8px';link.append(image);figure.append(link);}else figure.append(textNode('p','Şəkil açılmadı.'));gallery.append(figure);}
     for(const d of damages||[])panel.append(textNode('p',`${d.is_new_damage?'Yeni zədə':'Mövcud zədə'} · ${photoLabels[d.view_label]||d.view_label}: ${d.description}`));
     for(const id of [b.owner_id,b.customer_id]){const sign=signoffs.find(x=>x.signer_id===id);panel.append(textNode('p',`${id===b.owner_id?'Avtomobil sahibi':'Müştəri'}: ${sign?(sign.accepted?'Təsdiqləyib':'Razı deyil')+' · '+new Date(sign.signed_at).toLocaleString('az-AZ')+(sign.comment?' · '+sign.comment:''):'Təsdiq gözlənilir'}`));}
    }
    if(stage!==current)continue;
    const complete=requiredPhotos.every(k=>visible.includes(k)),locked=signoffs.some(x=>x.accepted);
    if(owner&&!locked&&!complete){
     const capture=document.createElement('form');capture.className='austa-v39-rental-inspection';
     const mileage=field('Cari yürüş (km)','number','mileage'),fuel=field('Yanacaq (%)','number','fuel'),notes=field('Qeyd və zədələr','text','notes',false);mileage.input.min='0';fuel.input.min='0';fuel.input.max='100';capture.append(mileage.label,fuel.label,notes.label);
     if(inspection){mileage.input.value=inspection.mileage_km;fuel.input.value=inspection.fuel_level_percent;notes.input.value=inspection.notes||'';for(const f of [mileage,fuel,notes])f.input.readOnly=true;}
     const fields=requiredPhotos.filter(k=>!evidence.some(x=>x.view_label===k)).map(key=>{const f=field(photoLabels[key]+' şəkli','file',key);f.input.multiple=false;f.input.setAttribute('capture','environment');capture.append(f.label);return {key,...f};});
     const damage=field('Zədə təsviri (istəyə görə)','text','damage',false),damagePhoto=field('Zədənin şəkli (istəyə görə)','file','damage_photo',false);damagePhoto.input.multiple=false;damagePhoto.input.setAttribute('capture','environment');const newDamage=document.createElement('label'),newCheck=document.createElement('input');newCheck.type='checkbox';newDamage.append(newCheck,document.createTextNode(' Yeni zədədir'));capture.append(damage.label,damagePhoto.label,newDamage);
     const send=textNode('button','Yoxlamanı və şəkilləri saxla');send.type='submit';send.className='austa-v39-btn primary';const progress=textNode('p','');progress.setAttribute('role','status');capture.append(send,progress);panel.append(capture);
     capture.onsubmit=async event=>{event.preventDefault();send.disabled=true;writing++;try{
      const data=inspection||await rpc('austa_rental_get_or_create_inspection',{p_booking_id:b.id,p_stage:stage,p_mileage_km:Number(mileage.input.value),p_fuel_level_percent:Number(fuel.input.value),p_notes:notes.input.value.trim()});const id=data?.id||data?.[0]?.id;if(!id)throw Error();
      for(const f of fields){const file=f.input.files?.[0];if(!file||file.size>10485760||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error();const path=`${b.id}/${id}/${actor.id}/${crypto.randomUUID()}-${f.key}`;await assertSession();await checked(client.storage.from('rental-evidence').upload(path,file,{upsert:false,contentType:file.type}));await rpc('austa_rental_register_evidence',{p_booking_id:b.id,p_inspection_id:id,p_storage_path:path,p_view_label:f.key,p_description:''});}
      if(damage.input.value.trim()){const file=damagePhoto.input.files?.[0];if(file){if(file.size>10485760||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error();const path=`${b.id}/${id}/${actor.id}/${crypto.randomUUID()}-damage`;await assertSession();await checked(client.storage.from('rental-evidence').upload(path,file,{upsert:false,contentType:file.type}));await rpc('austa_rental_register_evidence',{p_booking_id:b.id,p_inspection_id:id,p_storage_path:path,p_view_label:'damage',p_description:damage.input.value.trim()});}await rpc('austa_rental_add_damage',{p_booking_id:b.id,p_inspection_id:id,p_view_label:'other',p_description:damage.input.value.trim(),p_is_new_damage:newCheck.checked});}
      await render();
     }catch(e){progress.textContent=rentalError(e)+' Saxlanmış şəkilləri görmək üçün Yenilə düyməsinə basın.';}finally{send.disabled=false;writing--;}};
    }
    if(!complete){panel.append(textNode('p',owner?'Bütün beş şəkil yüklənəndən sonra təsdiq mümkün olacaq.':'Avtomobil sahibinin təhvil-təslim şəkilləri gözlənilir.'));continue;}
    const signAction=async accepted=>{const comment=accepted?'':prompt('Razı olmama səbəbi:');if(comment===null||(!accepted&&!comment.trim()))return;writing++;try{await rpc('austa_rental_signoff',{p_inspection_id:inspection.id,p_accepted:accepted,p_comment:comment});await render();}catch(e){alert(rentalError(e));}finally{writing--;}};
    panel.append(actionButton('Yoxlamanı təsdiqlə',()=>signAction(true)),actionButton('Razı deyiləm',()=>signAction(false),true));
   }
  }
 }
 function historyReplace(url){window.history.replaceState(window.history.state,'',url.href);}
 async function safeRender(){try{await render();}catch(e){message(host,rentalError(e),true);host.append(actionButton('Yenidən yoxla',()=>safeRender(),true));}}
 try{lastSnapshot=await snapshot();}catch{}
 await safeRender();
 const timer=setInterval(async()=>{
  if(!host.isConnected){clearInterval(timer);return;}
  if(document.hidden||refreshing||writing)return;
  refreshing=true;
  try{
   const next=await snapshot();
   if(next!==lastSnapshot&&!writing&&host.isConnected){
    if(dirty){const note=host.querySelector('[data-rental-sync-note]');if(note)note.textContent='Rezervasiya yenilənib. Daxil etdiyiniz məlumatı saxlayın, sonra Yenilə düyməsinə basın.';}
    else if(await render(true)!==false)lastSnapshot=next;
   }
  }catch{/* Keep the last readable reservation and allow manual refresh. */}finally{refreshing=false;}
 },15000);
}
window.AUSTA_RENTAL_ACCOUNT=Object.freeze({page,bind});
})();

/* Load the admin-only WhatsApp support inbox alongside the account runtime. */
(function(){'use strict';if(window.AUSTA_WHATSAPP_ADMIN)return;const own=document.querySelector('script[src$=\"personal-account.js\"]');if(!own?.src)return;const script=document.createElement('script');script.src=new URL('whatsapp-support-admin.js',own.src).href;script.async=true;document.head.append(script);})();

/* Load the separately maintained admin tariff panel with the Account runtime. */
(function(){
 'use strict';
 if(!document||!document.createElement||!document.querySelector||window.AUSTA_PROVIDER_TARIFFS_ADMIN)return;
 const own=document.querySelector('script[src$="personal-account.js"]');
 if(!own||!own.src)return;
 const script=document.createElement('script');
 script.src=new URL('provider-tariffs-admin.js',own.src).href;
 script.async=true;
 document.head.append(script);
})();
