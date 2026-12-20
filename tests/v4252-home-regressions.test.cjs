'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');

test('WEB video feed discovers real media independently of has_video and uses the public active feed',()=>{
 const html=read('index.html');
 const match=html.match(/<script id="austa-v159-real-home-videos">([\s\S]*?)<\/script>/);
 assert(match,'existing real home video loader remains present');
 const loader=match[1];
 assert.match(loader,/from\('listing_media'\)[\s\S]*?\.eq\('media_type','video'\)/);
 assert.match(loader,/from\('austa_public_listing_feed'\)[\s\S]*?\.eq\('source','vehicle'\)/);
 assert.doesNotMatch(loader,/\.eq\(['"]has_video['"]/);
 assert.match(loader,/createSignedUrls\(videoPaths,3600\)/);
 assert.match(loader,/dataset\.v48Source='vehicle'/);
 const mobile=read('mobile/src/lib/marketplace.ts');
 assert.match(mobile,/source:'vehicle'[\s\S]*?mediaTable:'listing_media'/);
 assert.match(mobile,/from\(source\.mediaTable\)[\s\S]*?from\('austa_public_listing_feed'\)/);
 assert.match(mobile,/source:'auto_dealer'[\s\S]*?mediaTable:'auto_dealer_media'/);
});

test('WEB video likes and comments use shared RPCs; legacy browser-local social state is absent',()=>{
 const html=read('index.html'),adapter=read('assets/homepage/v48-homepage.js');
 const match=html.match(/<script id="austa-v159-real-home-videos">([\s\S]*?)<\/script>/);
 assert(match);
 assert.match(adapter,/austa_toggle_video_like/);
 assert.match(adapter,/austa_list_video_comments/);
 assert.match(adapter,/austa_add_video_comment/);
 assert.match(adapter,/#austaV159RealViewer \.austa-v159-viewer-card/);
 assert.doesNotMatch(match[1],/austa-v164-liked-videos|austa-v164-video-comments|socialKeys\.(like|comments)/);
 assert.match(match[1],/document\.getElementById\('v48VideoComments'\)\?\.remove\(\)/);
});

test('new listing tabs retain only the TEST anon key and first auth delivery preserves the listing route',()=>{
 const cards=read('assets/marketplace/listing-cards.js'),detail=read('assets/marketplace/listing-detail.js');
 assert.match(cards,/searchParams\.get\('austa_env'\)==='test'/);
 assert.match(cards,/sessionStorage\.getItem\('austa:test:anon-key:v1'\)/);
 assert.match(cards,/target\.sessionStorage\.setItem\('austa:test:anon-key:v1',key\)/);
 assert.match(cards,/target\.opener=null/);
 // Keep the old bounded modal retry and the longer standalone pending route.
 assert.match(detail,/if\(!hooks\|\|!window\.AUSTA_SUPABASE\)\{if\(linkWaits\+\+<\(routePending\(\)\?250:80\)\)\{clearTimeout\(linkTimer\);linkTimer=setTimeout\(openLink,100\);\}return;\}/);
 assert.match(detail,/return params\.get\('austa_detail'\)==='1'&&Boolean\(params\.get\('listing'\)\)/);
 assert.match(detail,/revision\+\+;active=null;linkSeen=location\.href;clearTimeout\(linkTimer\)/);
 assert.match(detail,/},25000\);/);
 assert.match(detail,/if\(authKey!==nextKey&&authKey!==undefined\)\{authEpoch\+\+;close\(\);\}/);
 assert.match(detail,/if\(new URL\(location\.href\)\.searchParams\.has\('listing'\)\)setTimeout\(openLink,0\)/);
});

test('homepage continues to load the existing Premium, VIP and ordinary server feeds automatically',()=>{
 const html=read('index.html'),home=read('assets/homepage/premium-homepage.js');
 assert.match(html,/austaV151PremiumGrid/);
 assert.match(html,/austaV151VipGrid/);
 assert.match(html,/austaV151NormalGrid/);
 assert.match(html,/loadNextHomeBatch\(\)/);
 assert.match(home,/PREMİUM/);
 assert.doesNotMatch(home,/sortListings|promotionRank/);
});

test('V4.35 standalone route avoids Home contention and Home cards paint before media signing',()=>{
 const html=read('index.html'),start=html.indexOf('async function loadNextHomeBatch(){'),end=html.indexOf('function startHomeFeedWhenAvailable()',start);
 const loader=html.slice(start,end);
 assert.match(loader,/searchParams\.get\("austa_detail"\)==="1"/);
 assert(loader.indexOf('appendHomeItems(eligible)')<loader.indexOf('await Promise.allSettled([attachImages'),'public listing cards paint without waiting for media');
 assert.match(html,/id="austa-v435-detail-first-paint"/);
});
test('V4.35 authorized detail media signs all photos in one request and preserves cover ordering',async()=>{
 const vm=require('node:vm'),html=read('index.html'),start=html.indexOf('async function hydrateSupabaseListingMedia(item)'),end=html.indexOf('\nfunction imagePaths(item)',start);
 const rows=[{listing_id:'x',storage_path:'a.png',media_type:'image',is_cover:false},{listing_id:'x',storage_path:'b.png',media_type:'image',is_cover:true},{listing_id:'other',storage_path:'private.png',media_type:'image'}];
 let calls=0;const query={select(){return this},eq(){return this},order(){return this},then(resolve){resolve({data:rows,error:null})}};
 const sb={from:()=>query,storage:{from:()=>({createSignedUrls:async paths=>{calls++;assert.deepEqual(Array.from(paths),['a.png','b.png']);return {data:paths.map(path=>({path,signedUrl:'https://example.test/'+path})),error:null}}})}};
 const ctx=vm.createContext({window:{AUSTA_SUPABASE:sb},console});
 vm.runInContext(html.slice(start,end),ctx);
 const result=await ctx.hydrateSupabaseListingMedia({id:'x',_austaSupabase:true,__austa_table:'vehicle_listings'});
 assert.equal(calls,1);assert.deepEqual(Array.from(result.image_paths),['https://example.test/b.png','https://example.test/a.png']);
});
test('V4.35 Home signs only selected cover paths with one batch per storage bucket',async()=>{
 const vm=require('node:vm'),html=read('index.html'),start=html.indexOf('async function attachImages('),end=html.indexOf('/* =========================================================\n   CARD',start);
 const rows=[{listing_id:'a',storage_path:'a1.png'},{listing_id:'a',storage_path:'cover.png',is_cover:true},{listing_id:'b',storage_path:'b.png'}];
 const query={select(){return this},in(){return this},eq(){return this},order(){return this},then(resolve){resolve({data:rows,error:null})}};
 let calls=0;const sb={from:()=>query,storage:{from:()=>({createSignedUrls:async paths=>{calls++;assert.deepEqual(Array.from(paths),['cover.png','b.png']);return {data:paths.map(path=>({path,signedUrl:'https://example.test/'+path})),error:null}}})}};
 const ctx=vm.createContext({console,MEDIA_BUCKET:'listing-media',mediaUrlCache:new Map()});
 vm.runInContext(html.slice(start,end),ctx);
 const items=[{id:'a'},{id:'b'}];await ctx.attachImages(sb,items);
 assert.equal(calls,1);assert.equal(items[0]._austaV151Image,'https://example.test/cover.png');assert.equal(items[1]._austaV151Image,'https://example.test/b.png');
});
