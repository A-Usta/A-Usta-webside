const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),source=fs.readFileSync(path.join(root,'assets/runtime/environment.js'),'utf8');
const uuid='00000000-0000-4000-8000-000000000001',url='https://txpgtst.kapitalbank.az/flex?id=123&password=synthetic';
function runtime({search='?austa_env=test',receipt={test:true,amount_minor:149,state:'pending',checkout_url:url},confirm=true}={}){
 const calls=[],navigations=[];
 const context={window:{},URL,URLSearchParams,location:{search,assign:u=>navigations.push(u)},document:{createElement:()=>({dataset:{},style:{},append(){}}),addEventListener(){}},sessionStorage:{getItem:()=>''},confirm:()=>confirm,alert(){},fetch:async(u,init)=>{calls.push({u,init});return {ok:true,json:async()=>receipt};}};
 vm.runInNewContext(source,context);
 const client={auth:{getSession:async()=>({data:{session:{access_token:'fixture-token'}}})}};
 return {api:context.window.AUSTA_ENVIRONMENT,client,calls,navigations};
}
test('web TEST checkout requires explicit confirmation, authenticated request and exact bank URL',async()=>{
 const x=runtime();await x.api.kapitalTestCheckout(x.client,'promotion',uuid,null,149);
 assert.equal(x.calls.length,1);assert.equal(x.calls[0].u,'https://austa-v40-m7-test-api.onrender.com/payments/kapital/test-checkout');
 assert.equal(x.calls[0].init.headers.Authorization,'Bearer fixture-token');assert.equal(x.calls[0].init.redirect,'error');
 assert.deepEqual(JSON.parse(x.calls[0].init.body),{kind:'promotion',subject_id:uuid,wallet_minor:null,expected_minor:149});
 assert.deepEqual(x.navigations,[url]);
 const cancelled=runtime({confirm:false});await cancelled.api.kapitalTestCheckout(cancelled.client,'promotion',uuid,null,149);assert.equal(cancelled.calls.length,0);
 const prod=runtime({search:''});await assert.rejects(prod.api.kapitalTestCheckout(prod.client,'promotion',uuid,null,149),/TEST/);assert.equal(prod.calls.length,0);
});
test('web never opens mismatched amounts, unsafe destinations or unconfirmed receipts',async()=>{
 for(const receipt of [
 {test:false,amount_minor:149,state:'pending',checkout_url:url},
 {test:true,amount_minor:150,state:'pending',checkout_url:url},
 {test:true,amount_minor:149,state:'pending',checkout_url:'https://txpgtst.kapitalbank.az.evil.invalid/flex?id=123&password=x'},
 {test:true,amount_minor:149,state:'pending',checkout_url:'https://txpgtst.kapitalbank.az/flex?id=123&id=456&password=x'},
 {test:true,amount_minor:149,state:'failed',checkout_url:url}
 ]){const x=runtime({receipt});await assert.rejects(x.api.kapitalTestCheckout(x.client,'promotion',uuid,null,149));assert.equal(x.navigations.length,0);}
});
