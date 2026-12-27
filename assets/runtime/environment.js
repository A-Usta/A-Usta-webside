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
    if(!confirm('Kapital Bank TEST · '+(expectedMinor/100).toFixed(2)+' AZN. Yalnız bankın TEST kartından istifadə edin. Real balans və xidmət dəyişməyəcək. Davam edilsin?'))return;
    const response=await fetch(TEST_API+'/payments/kapital/test-checkout',{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+data.session.access_token,'Content-Type':'application/json'},body:JSON.stringify({kind,subject_id:subjectId,wallet_minor:walletMinor,expected_minor:expectedMinor})});
    const receipt=await response.json();
    if(!response.ok||receipt.test!==true||receipt.amount_minor!==expectedMinor)throw new Error('TEST ödəniş sorğusu bank tərəfindən açılmadı.');
    if(receipt.state==='paid'){alert('Bank TEST ödənişini artıq təsdiqləyib; real xidmət dəyişməyib.');return;}
    if(receipt.state!=='pending'||typeof receipt.checkout_url!=='string')throw new Error('TEST ödənişi hazır deyil.');
    const u=new URL(receipt.checkout_url);
    if(u.origin!=='https://txpgtst.kapitalbank.az'||u.pathname!=='/flex'||u.username||u.password||u.hash||[...u.searchParams.keys()].length!==2||!/^\d+$/.test(u.searchParams.get('id')||'')||!u.searchParams.get('password'))throw new Error('Bank TEST ünvanı təsdiqlənmədi.');
    location.assign(u.href);
  }
  async function kapitalChargingRequest(client,companyId,code,type){
    const existing=await client.from('charging_subscription_requests').select('id,requested_plan_code,request_type').eq('company_id',companyId).eq('status','pending').maybeSingle();
    if(existing.error)throw existing.error;
    if(existing.data){if(existing.data.requested_plan_code!==code||existing.data.request_type!==type)throw new Error('Başqa paket sorğusu gözləyir.');return existing.data.id;}
    const result=await client.rpc('request_charging_plan_change',{p_company_id:companyId,p_plan_code:code,p_request_type:type});
    if(result.error)throw result.error;return result.data;
  }
  window.AUSTA_ENVIRONMENT=Object.freeze({mode,resolve,kapitalTestCheckout,kapitalChargingRequest,apiBase:()=>mode()==='test'?TEST_API:'https://a-usta-webside.onrender.com',enterTest,validKey,TEST_URL,TEST_API});
  banner();
})();
