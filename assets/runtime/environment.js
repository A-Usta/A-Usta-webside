/* TEST-only runtime switch. Production remains the default; TEST never falls back to Production. */
(function(){
  'use strict';
  const TEST_URL='https://xnhxneziasqthkhhntkv.supabase.co';
  const TEST_API='https://austa-v40-m7-test-api.onrender.com';
  const TEST_REF='xnhxneziasqthkhhntkv';
  const mode=()=>new URLSearchParams(location.search).get('austa_env')==='test'?'test':'production';
  function claims(key){try{return JSON.parse(atob(String(key||'').split('.')[1]||''));}catch{return null;}}
  function validKey(key,ref){const c=claims(key);return Boolean(c&&c.ref===ref&&c.role==='anon'&&Number(c.exp)*1000>Date.now());}
  function resolve(productionUrl,productionKey){
    if(mode()==='test'){
      const key=sessionStorage.getItem('austa:test:anon-key:v1')||'';
      if(!validKey(key,TEST_REF))return null;
      return Object.freeze({environment:'test',url:TEST_URL,key,apiBase:TEST_API});
    }
    const parsed=new URL(productionUrl);
    // Cutover target is the verified owner-controlled alias for this exact Production project.
    const canonical='https://yafpnqcoyvoclmxdlxxc.supabase.co';
    const vanity='https://a-usta.supabase.co';
    const isProductionAlias=[canonical,canonical+'/',vanity,vanity+'/'].includes(productionUrl);
    const ref=isProductionAlias?'yafpnqcoyvoclmxdlxxc':parsed.hostname.split('.')[0];
    if(!validKey(productionKey,ref))return null;
    return Object.freeze({environment:'production',url:isProductionAlias?vanity:productionUrl,key:productionKey,apiBase:'https://a-usta-webside.onrender.com'});
  }
  function enterTest(){
    const key=prompt('A-USTA-TEST Supabase public anon key daxil edin. Service-role/secret key istifadə etməyin.');
    if(key===null)return false;
    if(!validKey(key.trim(),TEST_REF)){alert('TEST açarı rədd edildi: yalnız xnhxneziasqthkhhntkv layihəsinin anon açarı qəbul olunur.');return false;}
    sessionStorage.setItem('austa:test:anon-key:v1',key.trim());
    const u=new URL(location.href);u.searchParams.set('austa_env','test');location.assign(u.href);return true;
  }
  function banner(){
    const test=mode()==='test';
    const node=document.createElement('div');node.id='austa-runtime-env';
    node.dataset.runtimeEnvironment=test?'test':'production';
    node.style.cssText='position:fixed;z-index:2147483000;left:8px;bottom:8px;background:'+(test?'#b42318':'#176244')+';color:white;padding:8px 12px;border-radius:9px;font:700 12px system-ui;box-shadow:0 2px 9px #0005'+(test?'':'display:none!important;');
    node.textContent=test?'TEST mühiti':'Production';
    if(test){if(!validKey(sessionStorage.getItem('austa:test:anon-key:v1')||'',TEST_REF)){const connect=document.createElement('button');connect.textContent='TEST-ə qoşul';connect.style.cssText='margin-left:10px';connect.onclick=enterTest;node.append(connect);}const leave=document.createElement('button');leave.textContent='TEST-dən çıx';leave.style.cssText='margin-left:10px';leave.onclick=()=>{sessionStorage.removeItem('austa:test:anon-key:v1');const u=new URL(location.href);u.searchParams.delete('austa_env');location.assign(u.href);};node.append(leave);}
    else{node.style.cursor='pointer';node.title='TEST mühitini aç';node.onclick=enterTest;}
    document.addEventListener('DOMContentLoaded',()=>document.body.append(node),{once:true});
  }
  async function kapitalTestCheckout(client,kind,subjectId,walletMinor,expectedMinor){
    if(mode()!=='test'||!Number.isSafeInteger(expectedMinor)||expectedMinor<1)throw new Error('TEST ödəniş məlumatları düzgün deyil.');
    const {data,error}=await client.auth.getSession();
    if(error||!data?.session?.access_token)throw new Error('Hesabınıza daxil olun.');
    if(!confirm('Kapital Bank TEST · '+(expectedMinor/100).toFixed(2)+' AZN. Yalnız bankın TEST kartından istifadə edin. '+(kind==='card'?'Bankda TEST kartının tokeninin saxlanmasına razılıq verirsiniz. Avtomatik ödəniş aktiv deyil. ':'')+'Real balans və xidmət dəyişməyəcək. Davam edilsin?'))return;
    const response=await fetch(TEST_API+'/payments/kapital/test-checkout',{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+data.session.access_token,'Content-Type':'application/json'},body:JSON.stringify({kind,subject_id:subjectId,wallet_minor:walletMinor,expected_minor:expectedMinor,...(kind==='card'?{card_consent:true}:{})})});
    const receipt=await response.json();
    if(!response.ok||receipt.test!==true||receipt.amount_minor!==expectedMinor)throw new Error('TEST ödəniş sorğusu bank tərəfindən açılmadı.');
    if(receipt.state==='paid'){alert('Bank TEST ödənişini artıq təsdiqləyib; real xidmət dəyişməyib.');return;}
    if(receipt.state!=='pending'||typeof receipt.checkout_url!=='string')throw new Error('TEST ödənişi hazır deyil.');
    const u=new URL(receipt.checkout_url);
    if(u.origin!=='https://txpgtst.kapitalbank.az'||u.pathname!=='/flex'||u.username||u.password||u.hash||[...u.searchParams.keys()].length!==2||!/^\d+$/.test(u.searchParams.get('id')||'')||!u.searchParams.get('password'))throw new Error('Bank TEST ünvanı təsdiqlənmədi.');
    location.assign(u.href);
  }
  async function kapitalTestRequest(client,path,body){
    if(mode()!=='test'||!['test-subjects','test-ad-request','test-quote','test-account'].includes(path)&&!/^test-status\/[0-9a-f-]{36}$/i.test(path))throw new Error('TEST sorğusu düzgün deyil.');
    const {data,error}=await client.auth.getSession();
    if(error||!data?.session?.access_token)throw new Error('Hesabınıza daxil olun.');
    const response=await fetch(TEST_API+'/payments/kapital/'+path,{method:body?'POST':'GET',redirect:'error',headers:{Authorization:'Bearer '+data.session.access_token,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
    const result=await response.json();
    if(!response.ok)throw new Error(result.message||'TEST sorğusu açılmadı.');
    return result;
  }
  async function kapitalTestPaySubject(client,kind,referenceId){
    const result=await kapitalTestRequest(client,'test-subjects');
    const row=result.payable.find(item=>item.kind===kind&&item.reference_subject_id===referenceId);
    if(!row)throw new Error('Təsdiqlənmiş TEST hesabı yoxdur.');
    return kapitalTestCheckout(client,kind,row.subject_id,null,row.amount_minor);
  }
  function mountKapitalTestSubjects(client,host){
    if(mode()!=='test')return;
    const el=(tag,txt)=>{const n=document.createElement(tag);if(txt)n.textContent=txt;return n;};
    const section=el('section');section.className='pa-payment-status';
    const heading=el('h3','Xidmətlər, elektrik şarjı və reklam · TEST'),notice=el('p','Yalnız TEST kartı. Reklam yayımlanmır, sifariş və real balans dəyişmir.');notice.setAttribute('role','status');
    const rows=el('div');section.append(heading,notice,rows);host.append(section);
    const button=(title,fn)=>{const b=el('button',title);b.type='button';b.className='austa-v39-btn';b.onclick=async()=>{if(b.disabled)return;b.disabled=true;try{await fn();}catch(e){notice.textContent=e.message||'TEST əməliyyatı tamamlanmadı.';}finally{b.disabled=false;}};return b;};
    const field=(parent,label,input)=>{const l=el('label',label);l.append(input);parent.append(l);return input;};
    const amountInput=()=>{const n=el('input');n.type='text';n.inputMode='decimal';return n;};
    const minorOf=n=>{const raw=n.value.trim().replace(',','.');const minor=/^\d{1,7}(\.\d{1,2})?$/.test(raw)?Math.round(Number(raw)*100):0;if(minor<1||minor>100000000)throw new Error('Düzgün AZN məbləği daxil edin.');return minor;};
    const ad=el('div');ad.append(el('h4','Reklam yerləşdir'));
    const placement=el('select');for(const [value,title] of [['top','Yuxarı banner'],['left','Sol banner'],['right','Sağ banner']]){const option=el('option',title);option.value=value;placement.append(option);}field(ad,'Reklam sahəsi',placement);
    const days=el('input');days.type='number';days.min='1';days.max='90';days.value='7';field(ad,'Gün sayı',days);
    const desc=el('textarea');desc.maxLength=1000;field(ad,'Reklam haqqında məlumat',desc);
    let requestId='',requestSignature='';
    ad.append(button('Qiymət təklifi istə (TEST)',async()=>{
      const data={placement:placement.value,days:Number(days.value),description:desc.value.trim()};
      if(data.description.length<3||!Number.isInteger(data.days)||data.days<1||data.days>90)throw new Error('Reklam məlumatını və gün sayını düzgün daxil edin.');
      const signature=JSON.stringify(data);if(signature!==requestSignature){requestId=crypto.randomUUID();requestSignature=signature;}
      await kapitalTestRequest(client,'test-ad-request',{...data,request_id:requestId});
      notice.textContent='Müraciət qeydə alındı. Təsdiqlənmiş qiymət burada görünəcək.';await reload();
    }));section.append(ad);
    const render=async()=>{const data=await kapitalTestRequest(client,'test-subjects');rows.replaceChildren();
      if(!data.payable.length)rows.append(el('p','Hazırda təsdiqlənmiş ödəniş yoxdur.'));
      for(const row of data.payable){const card=el('article');card.className='austa-v39-card full';card.append(el('strong',row.kind==='ad'?'Reklam · '+row.description:row.description),el('p',(row.amount_minor/100).toFixed(2)+' AZN · '+row.subject_id));
        if(row.state==='paid')card.append(el('p','TEST bank ödənişi təsdiqlənib. Real xidmət dəyişməyib.'));
        else if(!row.state||row.state==='pending')card.append(button('Kapital Bank TEST ödənişi',()=>kapitalTestCheckout(client,row.kind,row.subject_id,null,row.amount_minor)));
        if(row.receipt_id)card.append(button('Bank statusunu yoxla',async()=>{const r=await kapitalTestRequest(client,'test-status/'+row.receipt_id);notice.textContent=r.state==='paid'?'TEST ödənişi təsdiqləndi.':r.state==='failed'?'Bank TEST ödənişi uğursuzdur.':'Bank nəticəsi gözlənilir.';await reload();}));
        rows.append(card);
      }
      for(const q of data.ad_requests.filter(q=>q.amount_minor===null))rows.append(el('p','Reklam: '+q.description+' · '+q.days+' gün · qiymət təklifi gözlənilir.'));
      if(data.admin){const box=el('section');box.append(el('h4','TEST qiymət təsdiqi · administrator'));
        for(const q of data.ad_queue){const card=el('article');card.append(el('p',q.description+' · '+q.placement+' · '+q.days+' gün'));const amount=field(card,'AZN',amountInput()),reference=field(card,'Təsdiqlənmiş təklif istinadı',el('input'));card.append(button('Reklam qiymətini təsdiqlə',async()=>{if(!confirm('Reklam təklifinin məbləği və istinadı yoxlanılıb?'))return;await kapitalTestRequest(client,'test-quote',{kind:'ad',subject_id:q.id,amount_minor:minorOf(amount),reference:reference.value.trim()});await reload();}));box.append(card);}
        const bill=el('div');bill.append(el('p','Yalnız tamamlanmış rezervasiya və yoxlanmış faktiki şarj hesabı.'));const id=field(bill,'Rezervasiya ID-si',el('input')),amount=field(bill,'Təsdiqlənmiş AZN',amountInput()),ref=field(bill,'Yoxlanmış hesabın istinadı',el('input'));bill.append(button('Şarj hesabını təsdiqlə',async()=>{if(!confirm('Faktiki şarj hesabı yoxlanılıb?'))return;await kapitalTestRequest(client,'test-quote',{kind:'charging_session',subject_id:id.value.trim(),amount_minor:minorOf(amount),reference:ref.value.trim()});notice.textContent='TEST şarj hesabı qeydə alındı.';await reload();}));box.append(bill);rows.append(box);
      }
    };
    const reload=async()=>{try{await render();}catch(e){notice.textContent=e.message||'Ödənişlər yüklənmədi.';}};
    section.append(button('Ödənişləri yenilə',reload));void reload();
  }
  async function kapitalChargingRequest(client,companyId,code,type){
    const existing=await client.from('charging_subscription_requests').select('id,requested_plan_code,request_type').eq('company_id',companyId).eq('status','pending').maybeSingle();
    if(existing.error)throw existing.error;
    if(existing.data){if(existing.data.requested_plan_code!==code||existing.data.request_type!==type)throw new Error('Başqa paket sorğusu gözləyir.');return existing.data.id;}
    const result=await client.rpc('request_charging_plan_change',{p_company_id:companyId,p_plan_code:code,p_request_type:type});
    if(result.error)throw result.error;return result.data;
  }
  window.AUSTA_ENVIRONMENT=Object.freeze({mode,resolve,kapitalTestCheckout,kapitalTestRequest,kapitalTestPaySubject,mountKapitalTestSubjects,kapitalChargingRequest,apiBase:()=>mode()==='test'?TEST_API:'https://a-usta-webside.onrender.com',enterTest,validKey,TEST_URL,TEST_API});
  banner();
})();
