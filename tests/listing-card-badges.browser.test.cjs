'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');

test('Chromium screenshot: six listing status badges match the approved image overlay design',async()=>{
 const browser=await chromium.launch({args:['--no-sandbox'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 try{
  const page=await browser.newPage({viewport:{width:1180,height:720},deviceScaleFactor:1});
  const image='data:image/webp;base64,'+fs.readFileSync(path.join(root,'assets/austa-home/avtomobiller.webp')).toString('base64');
  await page.setContent('<!doctype html><html lang="az"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><main class="qa"><h1>Elan kartı nişanları</h1><div class="qa-grid" id="cards"></div></main>');
  await page.addStyleTag({content:'*{box-sizing:border-box}body{margin:0;background:#f3f5f4;color:#25332c;font:15px Arial,sans-serif}.qa{max-width:1080px;margin:36px auto}.qa h1{font-size:20px;margin:0 0 20px}.qa-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}.austa-market-card{width:100%}'});
  await page.addScriptTag({content:`let sellerReady=false;window.AUSTA_VEHICLE_TECHNICAL={engineLabel:item=>({text:item.engine||''})};window.AUSTA_MARKETPLACE_CARD_DATA={heart:()=>'<button class="austa-favorite" aria-label="Seçilmişlər">♡</button>'};window.AUSTA_VEHICLE_VIN={valid:()=>false};window.AUSTA_SELLER_IDENTITY={hydrate:async()=>{sellerReady=true;},getForListing:({seller_profile_id})=>sellerReady&&seller_profile_id?{id:seller_profile_id,business_type:'dealer',display_name:'A-USTA Salon'}:null,label:profile=>profile?'Salon':'',isOfficial:profile=>Boolean(profile)};`});
  await page.addScriptTag({path:path.join(root,'assets/marketplace/listing-cards.js')});
  await page.addStyleTag({content:read('assets/marketplace/card-data.css')});
  await page.addStyleTag({content:read('assets/marketplace/listing-cards.css')});
  await page.evaluate(imageUrl=>{
   const now=new Date().toISOString(),end=new Date(Date.now()+7*86400000).toISOString();
   const cars=[
    {id:'premium',brand:'Avtomobil',model:'Elan',year:2025,engine:'Benzin',mileage:45000,price:45500,region:'Bakı',created_at:now,status:'active',listing_type:'sale',barter_available:true,credit_available:true,damage_condition:{accident:'accident'},promotion_type:'premium',promotion_started_at:now,promotion_until:end},
    {id:'vip',brand:'Avtomobil',model:'Elan',year:2025,engine:'Benzin',mileage:45000,price:47500,region:'Bakı',created_at:now,status:'active',listing_type:'sale',barter_available:true,credit_available:true,promotion_type:'vip',promotion_started_at:now,promotion_until:end}
   ];
   document.getElementById('cards').insertAdjacentHTML('beforeend',AUSTA_LISTING_CARDS.render('cars',{...cars[0],_austaV151Image:imageUrl},{home:true,promotion:'premium'}));
   document.getElementById('cards').insertAdjacentHTML('beforeend',AUSTA_LISTING_CARDS.render('cars',{...cars[1],_austaV151Image:imageUrl},{home:true,promotion:'vip'}));
   document.getElementById('cards').insertAdjacentHTML('beforeend',AUSTA_LISTING_CARDS.render('dealer',{...cars[0],id:'dealer-order',_source:'vehicle',damage_condition:{accident:'no_accident'},brand:'Toyota',model:'Corolla',seller_profile_id:'seller-1',dealer_name:'A-USTA Avtosalon',order_by_request:true,_austaV151Image:imageUrl},{home:true,promotion:'premium'}));
  },image);
  assert.equal(await page.locator('.austa-market-card').count(),3);
  await page.locator('.austa-card-status-badge.official').waitFor();
  assert.equal(await page.locator('.austa-card-attribute.barter').count(),3);
  assert.equal(await page.locator('.austa-card-attribute.credit').count(),3);
  assert.equal(await page.locator('.austa-card-promotion-group[aria-label="Premium"]').count(),2);
  assert.equal(await page.locator('.austa-card-promotion-group[aria-label="VIP"]').count(),1);
  assert.deepEqual(await page.locator('.austa-card-status-badge').allTextContents(),['Qəzalı','Avtosalon','Sifarişlə','Rəsmi']);
  assert.equal(await page.locator('.austa-card-status-badge svg,.austa-card-status-badge img').count(),0,'first four status badges are text only');
  const overlays=await page.locator('.austa-card-status-badge').evaluateAll(nodes=>nodes.map(node=>{const r=node.getBoundingClientRect(),m=node.closest('.austa-card-media').getBoundingClientRect();return r.top>=m.top&&r.bottom<=m.bottom;}));
  assert(overlays.every(Boolean),'all text badges stay over their listing photo');
  const positions=await page.locator('.austa-market-card').evaluateAll(cards=>cards.map(card=>{
   const media=card.querySelector('.austa-card-media').getBoundingClientRect(),upper=card.querySelector('.austa-card-upper-overlay').getBoundingClientRect(),lower=card.querySelector('.austa-card-status-badges'),promo=card.querySelector('.austa-card-promotion-group');
   const r=lower.getBoundingClientRect();
   return Math.abs(upper.top-media.top-8)<1&&Math.abs(upper.left-media.left-8)<1&&(lower.hidden||(Math.abs(media.bottom-r.bottom-8)<1&&Math.abs(r.left-media.left-8)<1&&(!promo||r.right<=promo.getBoundingClientRect().left)));
  }));
  assert(positions.every(Boolean),'credit/barter top-left; business status bottom-left, separate from promotion');
  assert.match(await page.locator('.austa-market-card').last().locator('.austa-card-content').innerText(),/Toyota Corolla/);
  assert.doesNotMatch(await page.locator('.austa-market-card').last().locator('.austa-card-content').innerText(),/A-USTA Avtosalon|A-USTA Salon/);
  assert.equal(await page.locator('.austa-card-promotion-group svg .austa-vip-letter').count(),1,'VIP uses a white V inside its red diamond');
  assert.equal(await page.locator('.austa-card-promotion-group svg .austa-crown-cutout').count(),2,'Premium crown keeps a white interior');
  assert.equal(await page.locator('.austa-card-seller-label').count(),1);
  assert.equal(await page.locator('.austa-card-status-badge.official').count(),1,'verified seller badge appears after the public identity read resolves');
  const geometry=await page.locator('.austa-card-attribute.barter').first().evaluate(node=>({width:getComputedStyle(node).width,height:getComputedStyle(node).height,background:getComputedStyle(node).backgroundColor}));
  assert.deepEqual(geometry,{width:'21px',height:'21px',background:'rgb(117, 184, 67)'});
  const credit=await page.locator('.austa-card-attribute.credit').first().evaluate(node=>({width:getComputedStyle(node).width,height:getComputedStyle(node).height,background:getComputedStyle(node).backgroundColor,percentFill:getComputedStyle(node.querySelector('svg text')).fill}));
  assert.deepEqual(credit,{width:'21px',height:'21px',background:'rgb(230, 172, 71)',percentFill:'rgb(255, 255, 255)'});
  const output=process.env.AUSTA_V411_SCREENSHOTS||path.join(os.tmpdir(),'austa-v411-listing-card-screenshots');
  fs.mkdirSync(output,{recursive:true});
  await page.screenshot({path:path.join(output,'listing-card-status-badges-1180.png'),fullPage:true});
 }finally{await browser.close();}
});
