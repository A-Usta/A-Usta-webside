const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'assets/runtime/environment.js'),'utf8');
function jwt(ref,role='anon'){const b64=value=>Buffer.from(JSON.stringify(value)).toString('base64url');return `${b64({alg:'HS256'})}.${b64({ref,role,exp:4102444800})}.signature`;}
function run(search,key=''){
  let mounted,banner;
  const values=new Map(key?[["austa:test:anon-key:v1",key]]:[]);
  const document={addEventListener(_name,fn){mounted=fn;},createElement(){return {dataset:{},style:{},children:[],append(child){this.children.push(child);},set textContent(value){this._text=value;},get textContent(){return this._text;}};},body:{append(node){banner=node;}}};
  const context={window:{},location:{search,href:`https://a-usta.test/${search}`},document,URL,URLSearchParams,
    sessionStorage:{getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)},
    prompt(){return null;},alert(){},atob:value=>Buffer.from(value,'base64').toString('binary')};
  vm.runInNewContext(source,context);return {api:context.window.AUSTA_ENVIRONMENT,mount:mounted,values,getBanner:()=>banner};
}
test('default production route is explicit and selected TEST never falls back',()=>{
  const production=run('');
  assert.equal(production.api.mode(),'production');
  assert.equal(production.api.apiBase(),'https://a-usta-webside.onrender.com');
  production.mount();assert.equal(production.getBanner().dataset.runtimeEnvironment,'production');assert.equal(production.getBanner().textContent,'Production');assert.match(production.getBanner().style.cssText,/display:none!important/);
  assert.equal(run('?austa_env=test').api.resolve('https://yafpnqcoyvoclmxdlxxc.supabase.co','prod') ,null);
  assert.equal(run('?austa_env=test','not-a-test-key').api.apiBase(),'https://austa-v40-m7-test-api.onrender.com');
});
test('TEST runtime badge remains visible and isolated while only Production badge is visually marked for hiding',()=>{
  const testMode=run('?austa_env=test',jwt('xnhxneziasqthkhhntkv'));testMode.mount();
  assert.equal(testMode.getBanner().dataset.runtimeEnvironment,'test');
  assert.equal(testMode.getBanner().textContent,'TEST mühiti');assert.doesNotMatch(testMode.getBanner().style.cssText,/display:none!important/);
  assert.equal(testMode.api.resolve('https://yafpnqcoyvoclmxdlxxc.supabase.co','prod').environment,'test');
  const css=fs.readFileSync(path.join(root,'assets/homepage/v48-homepage.css'),'utf8');
  assert.match(css,/#austa-runtime-env\[data-runtime-environment="production"\]\{display:none!important\}/);
});
test('TEST key requires the exact project ref and anon role',()=>{
  const valid=run('?austa_env=test',jwt('xnhxneziasqthkhhntkv'));
  const resolved=valid.api.resolve('https://yafpnqcoyvoclmxdlxxc.supabase.co','prod');
  assert.deepEqual(JSON.parse(JSON.stringify(resolved)),{environment:'test',url:'https://xnhxneziasqthkhhntkv.supabase.co',key:jwt('xnhxneziasqthkhhntkv'),apiBase:'https://austa-v40-m7-test-api.onrender.com'});
  assert.equal(run('?austa_env=test',jwt('yafpnqcoyvoclmxdlxxc')).api.resolve('https://yafpnqcoyvoclmxdlxxc.supabase.co','prod'),null);
  assert.equal(run('?austa_env=test',jwt('xnhxneziasqthkhhntkv','service_role')).api.resolve('https://yafpnqcoyvoclmxdlxxc.supabase.co','prod'),null);
});
test('video behavior preserves one active, looping viewer and persisted mute across web/mobile',()=>{
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const mobile=fs.readFileSync(path.join(root,'mobile/src/components/VideoFeedScreen.tsx'),'utf8');
  assert.match(html,/video\.loop=true/);
  assert.match(html,/austa:video:muted:v1/);
  assert.match(html,/addEventListener\('visibilitychange',\s*pauseWhenHidden/);
  assert.match(mobile,/AsyncStorage\.getItem\('austa:video:muted:v1'\)/);
  assert.match(mobile,/AppState\.addEventListener\('change'/);
  assert.match(mobile,/active&&appActive&&video\?\.url/);
  assert.doesNotMatch(mobile,/stopAfterFirstFrame\/>/);
});

test('a direct TEST link without a valid key exposes a TEST-only connection button',()=>{
  const missing=run('?austa_env=test');missing.mount();
  assert.equal(missing.getBanner().children[0].textContent,'TEST-ə qoşul');
  assert.equal(missing.getBanner().children[0].onclick,missing.api.enterTest);
  const ready=run('?austa_env=test',jwt('xnhxneziasqthkhhntkv'));ready.mount();
  assert.equal(ready.getBanner().children.length,1);
  const prod=run('');prod.mount();assert.equal(prod.getBanner().children.length,0);
});

test('A-USTA vanity host accepts only the canonical Production project anon key',()=>{
  const runtime=run('').api;
  const canonical='https://yafpnqcoyvoclmxdlxxc.supabase.co';
  const vanity='https://a-usta.supabase.co';
  const prodKey=jwt('yafpnqcoyvoclmxdlxxc');
  assert.equal(runtime.resolve(canonical,prodKey).url,vanity);
  assert.equal(runtime.resolve(vanity,prodKey).url,vanity);
  assert.equal(runtime.resolve(vanity+'/',prodKey).url,vanity);
  assert.equal(runtime.resolve(canonical+'/',prodKey).url,vanity);
  assert.equal(runtime.resolve(canonical,jwt('xnhxneziasqthkhhntkv')),null);
  assert.equal(runtime.resolve(vanity,jwt('xnhxneziasqthkhhntkv')),null);
  assert.equal(runtime.resolve(vanity,jwt('a-usta')),null);
  assert.equal(runtime.resolve(vanity,jwt('yafpnqcoyvoclmxdlxxc','service_role')),null);
  for(const invalid of ['http://a-usta.supabase.co','https://a-usta.supabase.co.evil.example','https://a-usta.supabase.co/path']){
    assert.equal(runtime.resolve(invalid,prodKey),null);
  }
  assert.equal(run('?austa_env=test',jwt('xnhxneziasqthkhhntkv')).api.resolve(vanity,prodKey).url,'https://xnhxneziasqthkhhntkv.supabase.co');
});
