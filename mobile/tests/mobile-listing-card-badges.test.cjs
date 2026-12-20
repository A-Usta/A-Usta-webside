'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const screen=read('src/components/MarketplaceScreens.tsx');
const marketplace=read('src/lib/marketplace.ts');
const webCss=read('../assets/marketplace/listing-cards.css');

test('mobile listing status badges use verified public seller data and real listing flags',()=>{
 assert.match(marketplace,/seller_profiles'\)\.select\('id,business_type,status,verification_status,official_status'\)/);
 assert.match(marketplace,/row\.status==='active'&&row\.verification_status==='verified'/);
 assert.match(screen,/sellerIdentity\?\.official_status==='approved'/);
 assert.match(screen,/sellerIdentity\?\.business_type==='dealer'/);
 assert.match(screen,/damage_accident\?\?item\.damage_accident/);
 assert.match(screen,/\{key:'damaged',label:'Qəzalı'\}/);
 assert.match(marketplace,/export function hydratePublicSellerIdentities/);
 assert.match(marketplace,/cachedPublicSellerIdentity\(raw\.slice\(0,pageSize\)/);
 assert.doesNotMatch(marketplace,/items=await attachPublicSellerIdentity/,'optional seller identity reads do not block the listing feed');
 assert.match(screen,/newlyVisible=updated\.slice\(limit,nextLimit\)[\s\S]*?hydratePublicSellerIdentities\(sb,newlyVisible\)/,'new pagination rows get the same verified status badges after appearing');
});

test('mobile puts all six badges on the image and matches WEB badge colors and spacing',()=>{
 for(const name of ['Avtosalon','Sifarişlə','Rəsmi','Qəzalı'])assert(screen.includes(`label:'${name}'`),`${name} badge`);
 assert.match(screen,/mediaStatusBadges/);assert.match(screen,/mediaPromoBadges/);
 assert.match(screen,/premium\|\|vip/);assert.match(screen,/styles\.promoBadge/);
 for(const color of ['#2563EB','#EAB308','#2563EB','#E00000'])assert(screen.includes(color),`mobile status color ${color}`);
 for(const color of ['#2563eb','#eab308','#2563eb','#e00000'])assert(webCss.includes(color),`web status color ${color}`);
 assert.match(screen,/statusBadge:\{minHeight:19,paddingHorizontal:6,paddingVertical:3,borderRadius:4/);
 assert.match(webCss,/\.austa-card-status-badge\{[^}]*min-height:19px;border-radius:4px;padding:3px 6px/);assert.match(webCss,/status-badge\.order\{background:#eab308\}/);assert.match(webCss,/status-badge\.damaged\{background:#e00000\}/);
 assert.match(screen,/vipDiamond:\{width:16,height:16,backgroundColor:'#DF2638'/);
 assert.match(screen,/vipLetter:\{color:'#fff'/);
 assert.match(screen,/name="crown" size=\{size\} color="#EAB308"/);assert.match(screen,/name="crown" size=\{Math.max\(8,size\*\.56\)\} color="#fff"/);
 assert.match(screen,/promoBadge:\{width:24,height:22,borderRadius:4/);
 assert.match(webCss,/\.austa-card-promotion\.vip\{color:#df2638\}/);
 assert.match(webCss,/\.austa-card-promotion \.austa-vip-letter\{fill:#fff/);
 assert.match(webCss,/\.austa-card-promotion \.austa-crown-cutout\{fill:#fff/);
});
