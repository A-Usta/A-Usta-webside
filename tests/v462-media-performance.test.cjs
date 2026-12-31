'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../assets/marketplace/seller-page.js'),'utf8');
function fixture(storage,media){
 const window={addEventListener(){},AUSTA_SUPABASE:{from(){return {select(){return this},in(){return this},eq(){return this},order(){return this},then(resolve){return Promise.resolve({data:media,error:null}).then(resolve)}}},storage:{from(){return storage}}}};
 const document={readyState:'loading',addEventListener(){}};
 vm.runInNewContext(source,{window,document});
 return window.AUSTA_SELLER_PAGE;
}
test('business cards batch exact authorized image paths, omit denied or unrelated paths',async()=>{
 const items=Array.from({length:40},(_,i)=>({id:String(i),_source:'marketplace'}));
 const media=items.map(item=>({listing_id:item.id,storage_path:'cover/'+item.id}));
 media.push({listing_id:'foreign',storage_path:'private/foreign'},{listing_id:'0',storage_path:'extra/0'});
 let calls=0;
 const api=fixture({async createSignedUrls(paths,ttl){calls++;assert.equal(ttl,600);assert.equal(paths.length,40);assert.ok(!paths.includes('private/foreign')&&!paths.includes('extra/0'));return {data:paths.map(path=>({path,signedUrl:'https://example.invalid/'+path,error:path==='cover/1'?'denied':null}))};}},media);
 await api.hydrateCards(items);
 assert.equal(calls,1);assert.equal(items[0]._austaV151Image,'https://example.invalid/cover/0');assert.equal(items[1]._austaV151Image,undefined);
 console.log('Synthetic WEB signing calls: 40 -> 1');
});
test('older web adapters keep at most four individual signing requests in flight',async()=>{
 const items=Array.from({length:40},(_,i)=>({id:String(i),_source:'auto_dealer'}));let active=0,peak=0;
 const api=fixture({async createSignedUrl(path){peak=Math.max(peak,++active);await new Promise(resolve=>setImmediate(resolve));active--;return {data:{signedUrl:'https://example.invalid/'+path}};}},items.map(item=>({listing_id:item.id,storage_path:'cover/'+item.id})));
 await api.hydrateCards(items);
 assert.equal(peak,4);assert.ok(items.every(row=>row._austaV151Image));
});
