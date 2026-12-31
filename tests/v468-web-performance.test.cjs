'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const source=read('assets/homepage/v48-homepage.js');
test('Home clipped and far-offscreen videos defer metadata, posters and background reads; later visible videos work',()=>{
 const calls=[];
 const state={document:{hidden:false},innerHeight:800,innerWidth:1200,scheduleRefresh:card=>calls.push(card.id)};
 const start=source.indexOf('function nearHomeViewport('),end=source.indexOf('// Legacy layout scripts',start);
 vm.runInNewContext(source.slice(start,end)+'\nthis.near=nearHomeViewport;this.priority=prioritizePreview;',state);
 const create=id=>{const video={paused:true,preload:'none',dataset:{v468Poster:'fixture/'+id},poster:'',src:'signed/'+id};return {id,inert:false,video,querySelector:()=>video};};
 const first=create(1),clipped=create(2);clipped.inert=true;
 assert.equal(state.near({width:800,height:380,top:1300,bottom:1680,left:0,right:800}),false);
 state.priority(first,false);state.priority(clipped,true);assert.equal(first.video.preload,'none');assert.equal(clipped.video.poster,'');assert.deepEqual(calls,[]);
 state.priority(first,true);state.priority(first,true);assert.equal(first.video.preload,'metadata');assert.equal(first.video.poster,'fixture/1');assert.deepEqual(calls,[1]);
 first.video.paused=false;state.priority(first,false);assert.equal(first.video.preload,'metadata','never interrupt playing media');
 first.video.paused=true;state.priority(first,false);assert.equal(first.video.preload,'none');assert.equal(first.video.src,'signed/1');assert.equal(first.video.poster,'fixture/1');
 clipped.inert=false;state.priority(clipped,true);assert.equal(clipped.video.preload,'metadata');assert.equal(clipped.video.src,'signed/2');assert.deepEqual(calls,[1,2]);
 state.document.hidden=true;assert.equal(state.near({width:800,height:380,top:100,bottom:480,left:0,right:800}),false);
});
test('Both sources set preload before URL; viewer only preloads active slide, without removing access to any listing',()=>{
 const index=read('index.html');
 assert.match(index,/video\.preload='none';if\(item\.poster\)video\.dataset\.v468Poster=item\.poster;video\.src=item\.video/);
 assert.match(source,/player\.preload='none';if\(poster\)player\.dataset\.v468Poster=poster;player\.src=videoUrl/);
 assert.match(index,/video\.preload=index===startIndex\?'metadata':'none';\s*video\.src=source\.querySelector\('video'\)\.src/);
 assert.match(index,/sources\.forEach\(\(source,index\)=>/);
 assert.match(source,/new IntersectionObserver\(fit,\{rootMargin:'200px 0px'\}\)\.observe\(root\)/);
});
test('Admin code split downloads exactly once when the admin page is actually mounted and can retry after a failed load',()=>{
 let admin=null,callback,disconnects=0;const added=[];
 const make=()=>({children:[],isConnected:true,append(...items){this.children.push(...items)},setAttribute(){},remove(){this.removed=true}});
 const document={currentScript:{src:'https://fixture.invalid/assets/marketplace/listing-review-loader.js'},readyState:'complete',body:{},head:{append(s){added.push(s)}},getElementById:id=>id==='austa-admin-kyc'?admin:null,createElement:make};
 const window={};
 const context={document,window,URL,MutationObserver:class{constructor(fn){callback=fn}observe(){}disconnect(){disconnects++}}};
 vm.runInNewContext(read('assets/marketplace/listing-review-loader.js'),context);
 callback();assert.equal(added.length,0);
 admin=make();callback();callback();assert.equal(added.length,1);assert.match(added[0].src,/\/listing-review-admin\.js\?v=/);
 added[0].onerror();callback();assert.equal(added.length,1);admin.children[0].children[0].onclick();assert.equal(added.length,2);
 window.AUSTA_LISTING_REVIEW_ADMIN={mount(){}};added[1].onload();assert.equal(disconnects,1);
});
test('Responsive local WEBP preview preserves the original and cuts small-screen bytes',()=>{
 const html=read('assets/homepage/homepage.js');
 assert.match(html,/mobile-preview-288\.webp/);assert.match(html,/mobile-preview-576\.webp/);assert.match(html,/720w" sizes="/);
 assert.match(html,/width="720" height="1520"/);
 const bytes=file=>fs.statSync(path.join(__dirname,'../assets/homepage',file)).size;
 assert.ok(bytes('mobile-preview-288.webp')<bytes('mobile-preview.webp')*.5);
 assert.ok(bytes('mobile-preview-576.webp')<bytes('mobile-preview.webp'));
 console.log('Public preview bytes:',bytes('mobile-preview.webp'),'->',bytes('mobile-preview-288.webp'));
});
