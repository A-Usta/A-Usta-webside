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
  window.AUSTA_ENVIRONMENT=Object.freeze({mode,resolve,apiBase:()=>mode()==='test'?TEST_API:'https://a-usta-webside.onrender.com',enterTest,validKey,TEST_URL,TEST_API});
  banner();
})();
