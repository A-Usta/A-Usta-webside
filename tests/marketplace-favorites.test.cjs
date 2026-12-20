'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'assets/marketplace/card-data.js'),'utf8');
const css=fs.readFileSync(path.join(root,'assets/marketplace/listing-cards.css'),'utf8');
function setup({signedIn=true,saved=false,failMutation=false,staleSession=false,authFailure=false}={}){
 let clickHandler,authOpens=0,navigations=0,stored=saved,currentSignIn=signedIn;
 const attrs=new Map();
 const button={dataset:{favoriteSource:'vehicle',favoriteId:'listing-1'},textContent:'♡',disabled:false,setAttribute:(k,v)=>attrs.set(k,String(v)),getAttribute:k=>attrs.get(k),closest(selector){return selector==='button[data-favorite-source]'?this:null;}};
 const auth={getSession:async()=>({data:{session:currentSignIn&&!staleSession?{user:{id:'user-1'}}:null},error:null}),getUser:async()=>authFailure?{data:{user:null},error:{name:'AuthRetryableFetchError'}}:({data:{user:currentSignIn?{id:'user-1'}:null},error:null}),onAuthStateChange:()=>({unsubscribe(){}})};
 const client={auth,from(table){assert.equal(table,'listing_favorites');return{
  select(){const q={count:0,eq(){this.count++;return this;},in(){return Promise.resolve({data:stored?[{listing_id:'listing-1'}]:[],error:null});}};return q;},
  insert:async()=>{if(failMutation)return{error:{message:'TEST failure'}};stored=true;return{error:null};},
  delete(){const q={count:0,eq(){this.count++;if(this.count===3){if(failMutation)return Promise.resolve({error:{message:'TEST failure'}});stored=false;return Promise.resolve({error:null});}return this;}};return q;}
 };}};
 const document={readyState:'loading',body:{},addEventListener(type,fn){if(type==='DOMContentLoaded')this.ready=fn;},querySelectorAll(selector){return selector==='button[data-favorite-source][data-favorite-id]'?[button]:[];}};
 const window={AUSTA_SUPABASE:client,AUSTA_ACCOUNT_FEEDBACK:{openAuth(){authOpens++;}},addEventListener(type,fn){if(type==='click')clickHandler=fn;},location:{assign(){navigations++;}},alert(){}};
 class MutationObserver{observe(){}}
 vm.runInNewContext(source,{window,document,MutationObserver,setTimeout:()=>1,clearTimeout(){},console});
 document.ready();
 const click=async()=>{let prevented=false,stopped=false;clickHandler({target:{closest:()=>button},preventDefault(){prevented=true;},stopImmediatePropagation(){stopped=true;}});await new Promise(resolve=>setImmediate(resolve));return{prevented,stopped};};
 return{button,attrs,click,signIn(){currentSignIn=true;},get authOpens(){return authOpens;},get navigations(){return navigations;},get stored(){return stored;},window};
}
test('authenticated favorite toggles in place using the shared listing_favorites table',async()=>{
 const h=setup(),first=await h.click();
 assert.deepEqual(first,{prevented:true,stopped:true});assert.equal(h.stored,true);assert.equal(h.attrs.get('aria-pressed'),'true');assert.equal(h.button.disabled,false);assert.equal(h.attrs.get('aria-busy'),'false');
 await h.click();assert.equal(h.stored,false);assert.equal(h.attrs.get('aria-pressed'),'false');assert.equal(h.authOpens,0);assert.equal(h.navigations,0);
});
test('guest favorite click stays on the page and opens the existing sign-in modal',async()=>{
 const h=setup({signedIn:false}),r=await h.click();
 assert.equal(r.prevented,true);assert.equal(r.stopped,true);assert.equal(h.authOpens,1);assert.equal(h.navigations,0);assert.equal(h.stored,false);
});
test('restored authenticated session supersedes the initial signed-out snapshot',async()=>{
 const h=setup({signedIn:false});await h.click();assert.equal(h.authOpens,1);
 h.signIn();await h.click();assert.equal(h.authOpens,1);assert.equal(h.stored,true);assert.equal(h.navigations,0);
});
test('a failed favorite write restores its previous server state and has no blue busy lock',async()=>{
 const h=setup({failMutation:true});
 await h.click();assert.equal(h.stored,false);assert.equal(h.attrs.get('aria-pressed'),'false');assert.equal(h.button.disabled,false);assert.equal(h.attrs.get('aria-busy'),'false');
});
test('favorite button remains a real button and uses the requested orange filled heart',()=>{
 const api=harnessCardApi();const html=api.heart('cars',{id:'listing-1'});
 assert.match(html,/<button type="button" class="austa-favorite"/);assert.match(html,/aria-pressed="false"/);assert.match(html,/<svg[^>]*aria-hidden="true"/);assert.match(css,/aria-pressed="true"\] svg\{fill:#F28C28/);assert.match(css,/\.austa-market-card \.austa-favorite\{[^}]*background:#fff/);assert.match(css,/\.austa-market-card \.austa-favorite svg\{[^}]*fill:none;stroke:#25342b/);
});
function harnessCardApi(){const window={};vm.runInNewContext(source,{window,document:{readyState:'loading',addEventListener(){}}});return window.AUSTA_MARKETPLACE_CARD_DATA;}

test('verified user supersedes a stale guest snapshot; network auth failures never mutate or route',async()=>{
 const h=setup({staleSession:true});await h.click();assert.equal(h.stored,true);assert.equal(h.authOpens,0);assert.equal(h.navigations,0);
 const failed=setup({authFailure:true});await failed.click();assert.equal(failed.stored,false);assert.equal(failed.authOpens,0);assert.equal(failed.navigations,0);
});
test('all 17 categories use the same real server-backed favorite control and correct source',()=>{
 const api=harnessCardApi(),sources={cars:'vehicle',rent:'vehicle',dealer:'auto_dealer',service:'service_provider',usta:'service_provider',leasing:'service_provider',insurance:'service_provider',sober_driver:'service_provider',parts:'marketplace',accessories:'marketplace',moto:'marketplace',special:'marketplace',bus:'marketplace',water:'marketplace',caravan:'marketplace',trailer:'marketplace',plate:'marketplace'};
 assert.equal(Object.keys(sources).length,17);
 for(const [category,source] of Object.entries(sources))assert.match(api.heart(category,{id:'fixture'}),new RegExp('data-favorite-source="'+source+'" data-favorite-id="fixture"'));
});
