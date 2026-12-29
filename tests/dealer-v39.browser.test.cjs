'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const path=require('node:path');
const root=path.resolve(__dirname,'..');

for(const width of [1366,390])test(`Dealer order status badge renders over the listing image on Chromium ${width}px`,async()=>{
 const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const page=await browser.newPage({viewport:{width,height:900}});
  await page.setContent('<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>*{box-sizing:border-box}body{margin:0;padding:12px;font:14px Arial}#cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}</style></head><body><main id="cards"></main></body></html>');
  await page.addStyleTag({path:path.join(root,'assets/marketplace/listing-cards.css')});
  await page.evaluate(()=>{window.AUSTA_MARKETPLACE_CARD_DATA={heart:()=>''};window.AUSTA_VEHICLE_VIN={valid:()=>false};window.AUSTA_SELLER_IDENTITY={getForListing:({seller_profile_id})=>seller_profile_id==='approved'?{id:'approved',business_type:'dealer',display_name:'Salon'}:null,label:p=>p?'Avtosalon':'',isOfficial:()=>false};});
  await page.addScriptTag({path:path.join(root,'assets/marketplace/listing-cards.js')});
  await page.evaluate(()=>{
   const api=window.AUSTA_LISTING_CARDS,grid=document.getElementById('cards');
   grid.innerHTML=api.render('dealer',{id:'order',seller_profile_id:'approved',dealer_name:'Sifarişli salon',details:{order_type:'order'},_austaV151Image:'https://example.test/order.jpg'},{home:true,promotion:'premium'})+
    api.render('dealer',{id:'sale',seller_profile_id:'approved',dealer_name:'Adi satış salonu',details:{order_type:'sale'},_austaV151Image:'https://example.test/sale.jpg'},{home:true,promotion:'premium'})+api.render('dealer',{id:'unverified',details:{order_type:'order'}},{home:true});
  });
  const badges=page.locator('.austa-card-status-badge.order');
  assert.equal(await badges.count(),1);
  assert.equal(await badges.textContent(),'Sifarişlə');
  const geometry=await badges.evaluate(node=>{const b=node.getBoundingClientRect(),m=node.closest('.austa-card-media').getBoundingClientRect();return {left:b.left-m.left,right:b.right-m.right,top:b.top-m.top,bottom:b.bottom-m.bottom,containerLeft:node.parentElement.getBoundingClientRect().left-m.left,position:getComputedStyle(node).position,containerPosition:getComputedStyle(node.parentElement).position,icons:node.querySelectorAll('svg,img').length};});
  assert.equal(geometry.position,'static');assert.equal(geometry.containerPosition,'absolute');assert.ok(Math.abs(geometry.containerLeft-8)<=1);assert.ok(geometry.left>=0&&geometry.right<=0);assert.ok(geometry.top>=0);assert.ok(Math.abs(geometry.bottom+8)<=1,"order badge is anchored to the bottom-left of the image");assert.equal(geometry.icons,0);
 }finally{await browser.close();}
});
