'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'assets/marketplace/listing-cards.js'),'utf8');
const css=fs.readFileSync(path.join(root,'assets/marketplace/listing-cards.css'),'utf8');
function api(now='2026-12-11T10:00:00Z'){
 class FixedDate extends Date{static now(){return Date.parse(now);}}
 const window={AUSTA_VEHICLE_TECHNICAL:{engineLabel(item){return {text:item.engine||'',fuelIncluded:false};}},AUSTA_MARKETPLACE_CARD_DATA:{heart:()=>''},AUSTA_VEHICLE_VIN:{valid:()=>false},AUSTA_SELLER_IDENTITY:{getForListing:row=>row.seller_profile_id==='verified-dealer'?{business_type:'dealer'}:null,label:profile=>profile?'Avtosalon':'',isOfficial:()=>false}};
 vm.runInNewContext(source,{window,Date:FixedDate,document:{readyState:'loading',addEventListener(){}}});
 return window.AUSTA_LISTING_CARDS;
}
const examples=[
 ['cars','cars',{listing_type:'sale',brand:'Mercedes-Benz',model:'E-Class',year:2023,engine:'2.0 L / 184 a.g. / Benzin',engine_volume:'2.0',fuel_type:'petrol',horsepower:184,mileage:45000,price:35000,region:'Bakı',created_at:'2026-11-19T02:42:00Z'},['2023','2.0 L','45 000 km']],
 ['rent','rent',{listing_type:'rent',brand:'Toyota',model:'Camry',year:2022,engine:'2.5 L',mileage:50000,daily_price:80,rental_type:'Günlük',deposit:300,region:'Bakı',created_at:'2026-11-19T02:42:00Z'},['2022','Günlük','300 AZN depozit','50 000 km']],
 ['parts','parts',{title:'Ön fara',price:150,condition:'used',details:{part_name:'Ön fara',compatibility:'Toyota Camry 2020–2023',oem:'81150-06A30',stock:'Anbarda'},region:'Bakı',created_at:'2026-11-19T02:42:00Z'},['Toyota Camry 2020–2023','OEM 81150-06A30','İşlənmiş','Anbarda']],
 ['accessories','accessories',{title:'Döşəmə örtüyü',price:70,brand:'Toyota',model:'Camry',condition:'new',details:{stock:'Anbarda'},region:'Bakı',created_at:'2026-11-19T02:42:00Z'},['Toyota Camry','Yeni','Anbarda']],
 ['moto','moto',{title:'Yamaha NMAX',year:2024,price:7000,condition:'used',details:{moto_type:'Skuter',mileage:8000},region:'Bakı',created_at:'2026-11-19T02:42:00Z'},['Skuter','2024','8000','İşlənmiş']],
 ['special','special',{title:'Mini ekskavator',year:2021,price:25000,details:{special_type:'Ekskavator',work_hours:1200,sale_rent:'Satış'},region:'Bakı',created_at:'2026-11-19T02:42:00Z'},['Ekskavator','2021','1200','Satış']],
 ['bus','bus',{title:'Yol avtobusu',year:2020,price:90000,details:{capacity:45,sale_rent:'Satış'},region:'Bakı',created_at:'2026-11-19T02:42:00Z'},['2020','45','Satış']],
 ['water','water',{title:'Motorlu qayıq',year:2022,price:18000,condition:'used',details:{water_type:'Qayıq',engine:'90 hp'},region:'Bakı',created_at:'2026-11-19T02:42:00Z'},['Qayıq','2022','90 hp','İşlənmiş']],
 ['caravan','caravan',{title:'Səyahət karavanı',year:2023,price:22000,details:{caravan_type:'Karavan',beds:4,sale_rent:'Satış'},region:'Bakı',created_at:'2026-11-19T02:42:00Z'},['Karavan','2023','4','Satış']],
 ['trailer','trailer',{title:'Yük qoşqusu',year:2021,price:6000,condition:'used',details:{trailer_type:'Qoşqu',load_capacity:1500},region:'Bakı',created_at:'2026-11-19T02:42:00Z'},['Qoşqu','2021','1500','İşlənmiş']],
 ['plate','plate',{title:'10-AA-100',price:12000,details:{plate_number:'10-AA-100',plate_series:'10 AA',document_status:'Sənədlər qaydasında'},region:'Bakı',created_at:'2026-11-19T02:42:00Z'},['10 AA','Sənədlər qaydasında']],
 ['service','service',{name:'Servis Mərkəzi',specialty:'Mühərrik təmiri',experience:'12 il',working_hours:'09:00–18:00',price:50,region:'Bakı',created_at:'2026-11-19T02:42:00Z',details:{price_policy:'Diaqnostika 50 AZN'}},[]],
 ['usta','usta',{name:'Usta Rauf',specialty:'Avtoelektrik',experience:'8 il',working_hours:'09:00–18:00',region:'Gəncə',created_at:'2026-11-19T02:42:00Z'},['Avtoelektrik','8 il','09:00–18:00']],
 ['dealer','dealer',{dealer_name:'A-USTA Avtosalon',details:{brands:'Toyota / Lexus',working_hours:'10:00–19:00',vehicle_condition:'Yeni və işlənmiş',credit_available:true},region:'Bakı',created_at:'2026-11-19T02:42:00Z'},[]]
];
for(const [name,type,item,expected] of examples){
 test(`${name}: canonical card content renders its real category fields`,()=>{
  const card=api().content(type,item);
  assert.equal(card.title,name==='cars'?'Mercedes-Benz E-Class':card.title);
  for(const value of expected)assert(card.summary.includes(value),`${name} missing ${value}: ${card.summary.join(' | ')}`);
  assert(card.price||['usta','dealer'].includes(name),'real price or price-policy data is present');
  assert.doesNotMatch(JSON.stringify(card),/undefined|null|\[object Object\]/i);
 });
 test(`${name}: card markup follows price, title, summary, location and time`,()=>{
  const markup=api().render(name,item),price=markup.indexOf('austa-card-price'),title=markup.indexOf('austa-card-title'),summary=markup.indexOf('austa-card-summary'),location=markup.indexOf('austa-card-location-time');
  if(item.price||item.daily_price||item.details?.price_policy)assert(price>=0&&price<title,`${name} price must precede title`);
  assert(title>=0&&title<location&&(expected.length?title<summary&&summary<location:summary===-1),`${name} order: ${price}, ${title}, ${summary}, ${location}`);
  assert(markup.includes('austa-card-location-separator'),'city and post time share one left-aligned row');
 });
}
test('mechanic legacy type uses the canonical usta card contract',()=>{
 const rendered=api().render('mechanic',{name:'Mexanik',specialty:'Asqı sistemi',experience:'10 il',region:'Şəki'});
 assert(rendered.includes('Asqı sistemi'));assert(rendered.includes('10 il'));assert(rendered.includes('Şəki'));
});
test('card typography stays left-aligned, summary wraps without truncating, mobile columns remain safe',()=>{
 assert.match(css,/\.austa-card-title\{[^}]*text-align:left/);
 assert.match(css,/\.austa-card-summary\{[^}]*white-space:normal/);
 assert.match(css,/\.austa-card-location-time\{[^}]*text-align:left/);
 assert.match(css,/@media\(max-width:480px\)/);
 assert.doesNotMatch(css,/card-content-business \.austa-card-price/);
});
test('missing optional data never fabricates a price, feature or posted timestamp',()=>{
 const card=api().content('parts',{title:'Filtr',details:{}});
 assert.equal(card.price,'');assert.deepEqual(Array.from(card.summary),[]);
 assert.equal(api().locationRow({region:'Bakı'}).includes('austa-card-posted'),false);
 assert.equal(api().locationRow({created_at:'2026-11-19T02:42:00Z'}).includes('austa-card-city'),false);
});
test('dealer order status badge appears only on order listings over the media',()=>{
 const cards=api();
 const order=cards.render('dealer',{id:'order',seller_profile_id:'verified-dealer',dealer_name:'Salon',status:'active',details:{order_type:'order'},promotion_type:'premium',promotion_started_at:'2026-01-01T00:00:00Z',promotion_until:'2027-01-01T00:00:00Z'},{home:true,promotion:'premium'});
 const regular=cards.render('dealer',{id:'sale',dealer_name:'Salon',details:{order_type:'sale'}});
 assert.match(order,/Sifarişlə/);assert.match(order,/order-by-request/);assert.match(order,/austa-card-promotion premium/);assert.match(order,/austa-card-status-badge order/);
 assert.doesNotMatch(regular,/Sifarişlə|order-by-request/);
 assert.doesNotMatch(cards.render('cars',{id:'personal-order',listing_type:'sale',order_by_request:true}),/Sifarişlə|order-by-request/);
 assert.match(css,/\.austa-card-status-badges\{position:absolute/);assert.match(css,/\.austa-card-status-badge\.order\{background:#eab308\}/);
});
test('listing card badges use compact reference icons while preserving order and seller labels',()=>{
 const cards=api(),base={id:'badge-card',status:'active',listing_type:'sale',brand:'Changan',model:'Qiyuan',barter_available:true,credit_available:true,promotion_type:'premium',promotion_started_at:'2026-01-01T00:00:00Z',promotion_until:'2027-01-01T00:00:00Z'};
 const trade=cards.render('cars',base,{home:true,promotion:'premium'}),vip=cards.render('cars',{...base,promotion_type:'vip'},{home:true,promotion:'vip'});
 assert.match(trade,/austa-card-attribute barter[^>]*aria-label="Barter mümkündür"/);
 assert.match(trade,/austa-card-attribute credit[^>]*aria-label="Kredit mümkündür"/);
 assert.match(trade,/austa-card-promotion-group[^>]*aria-label="Premium"/);
 assert.match(trade,/<svg viewBox="0 0 20 18"/);assert.match(vip,/austa-card-promotion-group[^>]*aria-label="VIP"/);assert.match(vip,/<svg viewBox="0 0 18 18"/);
 assert.doesNotMatch(trade,/⇄|>Premium<|>VIP</);
 assert.match(css,/\.austa-card-attribute\{[^}]*width:21px;height:21px;border-radius:50%;background:#75B843;color:#fff/);
 assert.match(css,/\.austa-card-attribute\.credit\{background:#E6AC47;color:#fff/);
 assert.match(css,/\.austa-card-promotion\.vip\{color:#df2638\}/);
 assert.match(css,/\.austa-card-promotion \.austa-crown-cutout\{fill:#fff/);
 assert.match(css,/\.austa-card-promotion \.austa-vip-letter\{fill:#fff/);
 assert.doesNotMatch(cards.render('cars',{...base,promotion_type:'standard'},{home:true,promotion:'premium'}),/austa-card-promotion-group/,'promotion badges require the listing’s actual active promotion type');
 assert.doesNotMatch(cards.render('cars',{...base,status:'inactive'},{home:true,promotion:'premium'}),/austa-card-promotion-group/,'inactive listings never show active promotion badges');
});

test('V4.25 listing cards open independent details and show only city',()=>{
 const window={AUSTA_VEHICLE_TECHNICAL:{engineLabel(item){return {text:item.engine||'',fuelIncluded:false};}},AUSTA_MARKETPLACE_CARD_DATA:{heart:()=>'',source:()=> 'vehicle'},AUSTA_VEHICLE_VIN:{valid:()=>false},AUSTA_LISTING_DETAIL:{url:(id,source)=>'https://example.test/?listing='+id+'&source='+source}};
 vm.runInNewContext(source,{URL,window,document:{readyState:'loading',addEventListener(){}}});
 const rendered=window.AUSTA_LISTING_CARDS.render('cars',{id:'qa',listing_type:'sale',brand:'Toyota',model:'Camry',region:'Bakı',district:'Xətai',price:15000});
 assert.match(rendered,/href="https:\/\/example\.test\/\?listing=qa&amp;source=vehicle&amp;austa_detail=1" target="_blank" rel="noopener"/);
 assert.match(rendered,/Bakı/);assert.doesNotMatch(rendered,/Xətai/);assert.doesNotMatch(window.AUSTA_LISTING_CARDS.locationRow({district:'Xətai'}),/Xətai/);
});
test('V4.25.2 public listing cards have no watermark; only fullscreen main media shows it',()=>{
 assert.doesNotMatch(css,/\.austa-card-media::after\{content:'A-USTA\.AZ'/);
 const detailCss=fs.readFileSync(path.join(root,'assets/marketplace/listing-detail-v36.css'),'utf8'),detailJs=fs.readFileSync(path.join(root,'assets/marketplace/listing-detail-v36.js'),'utf8');
 assert.match(detailCss,/\.austa-v425-gallery-open \.austa-v425-watermarked::after\{opacity:\.72\}/);
 assert.doesNotMatch(detailCss,/austa-final-thumbs \.austa-v425-watermarked::after/);
 // Only thumbnails carrying the watermark need mutation; this also avoids a MutationObserver loop.
 assert.match(detailJs,/gallery\.querySelectorAll\('\.austa-final-thumbs button\.austa-v425-watermarked'\)\.forEach\(thumb=>thumb\.classList\.remove\('austa-v425-watermarked'\)\)/);
});

test('V4.25.4 card fields use DD.MM.YYYY, normalized engine volume and city-only location',()=>{
 const cards=api();
 for(const [input,expected] of [['6L','6.0 L'],['2L','2.0 L'],['1.6L','1.6 L'],['3L','3.0 L']]){
  const card=cards.content('cars',{brand:'Mercedes-Benz',model:'G-Class',year:2026,engine:input,mileage:6000,fuel_type:'petrol',horsepower:585});
  assert(card.summary.includes(expected),`missing normalized engine ${expected}`);
  assert(!card.summary.some(value=>/petrol|585|a\.g\./i.test(value)),'fuel and horsepower remain absent from vehicle card');
 }
 assert.equal(cards.publication({created_at:'2026-12-09T14:53:00Z'}),'09.12.2026, 18:53');
 assert.equal(cards.locationRow({city:'Bakı',region:'Bakı, Yasamal',district:'Yasamal',created_at:'2026-12-09T14:53:00Z'}).includes('Bakı'),true);
 assert.doesNotMatch(cards.locationRow({city:'Bakı',region:'Bakı, Yasamal',district:'Yasamal',created_at:'2026-12-09T14:53:00Z'}),/Yasamal/);
});
test('all 17 marketplace categories share readable city/date rows without fabricated vehicle metadata',()=>{
 const categories=['cars','dealer','service','rent','parts','accessories','moto','special','bus','water','caravan','trailer','plate','usta','leasing','insurance','sober_driver'];
 for(const category of categories){
  const markup=api().render(category,{id:'real-shape',title:'Elan',city:'Bakı',region:'Bakı, Yasamal',district:'Yasamal',created_at:'2026-12-09T14:53:00Z'});
  assert.match(markup,/class="[^"]*austa-market-card/,`${category} uses shared marketplace card`);
  assert.match(markup,/09\.12\.2026, 18:53/,`${category} uses the real dated card field`);
  assert.doesNotMatch(markup,/Yasamal/,`${category} omits district data`);
  if(category!=='cars'&&category!=='rent')assert.doesNotMatch(markup,/\b\d+(?:\.\d+)? L\b|km/,`${category} does not invent vehicle details`);
 }
});
test('V4.25.9 shared card typography preserves sizes and applies four-level hierarchy',()=>{
 assert.match(css,/\.austa-card-price\{color:#000000;font-weight:700\}/);
 assert.match(css,/\.austa-card-title\{color:#374151;font-weight:600\}/);
 assert.match(css,/\.austa-card-summary\{[^}]*color:#374151[^}]*font-weight:550/);
 assert.match(css,/\.austa-card-location-time\{color:#4B5563;font-size:13px;font-weight:500/);
 assert.match(css,/\.austa-card-location-time\{font-size:10px;font-weight:500;gap:3px/);
});

test('Baku calendar rollover, publication/update precedence, missing/invalid server times',()=>{
 const cards=api('2026-12-10T22:30:00Z'); // Dec 11, 02:30 in Baku, not UTC.
 assert.equal(cards.publication({created_at:'2026-12-10T20:00:00Z'}),'bugün 00:00');
 assert.equal(cards.publication({created_at:'2026-12-10T19:59:00Z'}),'dünən 23:59');
 assert.equal(cards.publication({created_at:'2026-12-09T12:25:00Z',published_at:'2026-12-09T12:30:00Z',updated_at:'2026-12-10T22:12:00Z'}),'bugün 02:12');
 assert.equal(cards.publication({published_at:'2026-12-09T12:25:00Z',updated_at:'2026-12-08T12:00:00Z'}),'09.12.2026, 16:25');
 assert.equal(cards.publication({created_at:'invalid',updated_at:null}),'');
 assert.equal(cards.publication({created_at:'2026-12-10',updated_at:'2026-12-10T12:00:00'}),'');
 assert.match(cards.locationRow({city:'Bakı',published_at:'2026-12-10T20:00:00Z'}),/Bakı<\/span><span class="austa-card-location-separator" aria-hidden="true">,<\/span><span class="austa-card-posted">bugün 00:00/);
});

test('V4.38 dealer category canonical vehicle uses automotive card rather than company card',()=>{
 const html=api().render('dealer',{id:'canonical',seller_profile_id:'verified-dealer',_source:'vehicle',listing_type:'sale',brand:'Toyota',model:'Corolla',year:2025,price:34000,mileage:0,credit_available:true,order_by_request:true});
 assert.match(html,/data-card-category="cars"/);assert.match(html,/Toyota Corolla/);assert.match(html,/Sifarişlə/);assert.match(html,/0 km/);assert.match(html,/Kredit mümkündür/);
});

test('V4.38.1 homepage shows vehicle information, not company dossier, with separate photo badges',()=>{
 const cards=api();
 const company=cards.render('dealer',{id:'legacy',dealer_name:'Legacy salon',description:'Company description',working_hours:'09:00-20:00',phone:'0125555555',details:{brands:'Company brands',order_type:'order'}},{home:true});
 assert.doesNotMatch(company,/Company description|09:00-20:00|0125555555|Company brands/);
 const car=cards.render('dealer',{id:'vehicle',seller_profile_id:'verified-dealer',_source:'vehicle',listing_type:'sale',brand:'Toyota',model:'Corolla',year:2025,mileage:12000,price:34500,credit_available:true,barter_available:true,order_by_request:true,dealer_name:'Company name'},{home:true});
 assert.match(car,/austa-card-upper-overlay[^\n]*austa-card-attribute credit[^\n]*austa-card-attribute barter/);
 assert.match(car,/austa-card-status-badge order/);
 assert.match(car,/Toyota Corolla/);
 assert.doesNotMatch(car,/Company name/);
 assert.match(css,/\.austa-card-upper-overlay\{position:absolute;top:8px;left:8px/);
 assert.match(css,/\.austa-card-status-badges\{position:absolute;bottom:8px;left:8px/);
});

test('V4.39 company listings never expose dossier fields in category or homepage cards and VIN is in the lower left badge group',()=>{
 const cards=api();
 for(const home of [false,true]){
  const legacy=cards.render('dealer',{id:'legacy',dealer_name:'Private salon name',brands:'BRAND-LIST',working_hours:'HOURS-LIST',about:'DOSSIER',details:{brands:'BRAND-LIST',working_hours:'HOURS-LIST'}},{home});
  assert.match(legacy,/Avtomobil satış təklifi/);assert.doesNotMatch(legacy,/Private salon name|BRAND-LIST|HOURS-LIST|DOSSIER|austa-card-price/);
  const service=cards.render('service',{id:'s',title:'Yağ dəyişimi',name:'Company name',working_hours:'HOURS-LIST',services:'DOSSIER',price:35},{home});assert.match(service,/Yağ dəyişimi/);assert.doesNotMatch(service,/Company name|HOURS-LIST|DOSSIER/);
  for(const category of ['leasing','insurance','sober_driver']){
   const html=cards.render(category,{id:'x',title:'Xidmət təklifi',details:{company_name:'Company name',website:'DOSSIER',working_hours:'HOURS-LIST',service_area:'PRIVATE-AREA'}},{home});
   assert.match(html,/Xidmət təklifi/);assert.doesNotMatch(html,/Company name|DOSSIER|HOURS-LIST|PRIVATE-AREA/);
  }
  const car=cards.render('cars',{id:'a',listing_type:'sale',vin_available:true,brand:'Toyota',model:'Corolla',price:23000,year:2025,credit_available:true,barter_available:true,region:'Bakı',created_at:'2026-12-19T10:00:00Z'},{home});
  assert.match(car,/austa-card-upper-overlay[^\n]*austa-card-attribute credit[^\n]*austa-card-attribute barter/);
  assert.match(car,/austa-card-status-badges[^>]*>[^\n]*austa-card-vin/);
  assert.doesNotMatch(car,/<div class="austa-card-upper-overlay">[^<]*(?:<span class="austa-card-vin")/);
 }
});

test('rental card omits zero or invalid deposits but keeps real positive amounts',()=>{
 const cards=api(),item={id:'rent',listing_type:'rent',brand:'Toyota',model:'Camry',daily_price:80};
 for(const deposit of [0,'0','0.00',-1,null,undefined,'','oops',Infinity])assert.doesNotMatch(cards.render('rent',{...item,deposit}),/AZN depozit/);
 assert.match(cards.render('rent',{...item,deposit:300}),/300 AZN depozit/);
});

test('Qəzalı shows for all transport categories, retains the VIN slot and does not label undamaged or non-transport items',()=>{const cards=api();for(const type of ['cars','rent','moto','special','bus','water','caravan','trailer']){const item={id:'id',listing_type:type==='rent'?'rent':'sale',damage_condition:{accident:'vuruğu var'},vin_available:true};const rendered=cards.render(type,item);assert.match(rendered,/data-card-damaged="true"/);assert.match(rendered,/>Qəzalı</);assert.doesNotMatch(cards.render(type,{...item,damage_condition:{accident:'no_accident'}}),/>Qəzalı</);}assert.doesNotMatch(cards.render('parts',{damage_condition:{accident:true}}),/>Qəzalı</);});
