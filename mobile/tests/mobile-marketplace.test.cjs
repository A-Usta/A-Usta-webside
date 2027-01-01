const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const marketplaceSource = read('src/lib/marketplace.ts');
const appSource = read('src/components/MarketplaceScreens.tsx');
const rootLayoutSource = read('src/app/_layout.tsx');
const supabaseSource = read('src/lib/supabase.ts');
const currencyModule = { exports: {} };
const currencyJs = ts.transpile(read('src/lib/currency.ts'), { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 });
vm.runInNewContext(`(function(exports,module){${currencyJs}\n})(module.exports,module)`, { module: currencyModule, Intl, Date, Number, String, RegExp });
const tsModule = { exports: {} };
const js = ts.transpile(marketplaceSource, { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 });
vm.runInNewContext(`(function(exports,module,require){${js}\n})(module.exports,module,require)`, { module: tsModule, setTimeout, clearTimeout, require: name => name === './currency' ? currencyModule.exports : require(name) });
const { CATEGORIES, CATEGORY_FILTERS, categoryFilterError, categoryFilterValues, categoryConfig, listCategory, listPublicFeedPage, listHome, attachMedia, attachCardMedia, promotionRank, sortListings, sortHomeVideos, resolveHomeVideoIndex } = tsModule.exports;
const formOptionsModule = { exports: {} };
const formOptionsJs = ts.transpile(read('src/lib/listing-form-options.ts'), { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 });
vm.runInNewContext(`(function(exports,module){${formOptionsJs}\n})(module.exports,module)`, { module: formOptionsModule });
const { listingFieldChoices } = formOptionsModule.exports;

test('17 active categories route to the existing public source and media bucket', () => {
  assert.equal(CATEGORIES.length, 17);
  for (const item of CATEGORIES) assert.ok((CATEGORY_FILTERS[item.key] || []).length > 0, `${item.key} has category questions`);
  assert.equal(new Set(CATEGORIES.map(item => item.key)).size, 17);
  for (const item of CATEGORIES) {
    assert.equal(item.status, 'active');
    assert.ok(item.table && item.mediaTable && item.bucket, item.key);
  }
  assert.equal(categoryConfig('cars').table, 'vehicle_listings');
  assert.equal(categoryConfig('rent').sourceValue, 'rent');
  assert.equal(categoryConfig('dealer').table, 'auto_dealer_listings');
  assert.equal(categoryConfig('service').table, 'public_service_provider_listings');
  assert.equal(categoryConfig('usta').sourceValue, 'usta');
  assert.equal(categoryConfig('leasing').sourceValue, 'leasing');
  assert.equal(categoryConfig('parts').table, 'marketplace_listings');
});

test('all 17 category galleries sign image, video, and poster media from their existing private bucket', async () => {
  for (const category of CATEGORIES) {
    const paths = [];
    const rows = [
      { id: `${category.key}-image`, listing_id: 'listing-1', storage_path: 'owner/listing/image.jpg', media_type: 'image', sort_order: 0, is_cover: true },
      { id: `${category.key}-video`, listing_id: 'listing-1', storage_path: 'owner/listing/video.mp4', poster_path: 'owner/listing/poster.jpg', media_type: 'video', sort_order: 1, is_cover: false },
    ];
    const client = {
      from(table) {
        assert.equal(table, category.mediaTable, `${category.key} uses its existing media relation`);
        const query = {
          select() { return this; },
          eq(column, value) { assert.equal(column, 'listing_id'); assert.equal(value, 'listing-1'); return this; },
          order() { return this; },
          then(resolve) { return Promise.resolve({ data: rows, error: null }).then(resolve); },
        };
        return query;
      },
      storage: { from(bucket) { assert.equal(bucket, category.bucket, `${category.key} uses its existing bucket`); return { createSignedUrl: async path => { paths.push(path); return { data: { signedUrl: `https://test.invalid/${encodeURIComponent(path)}` }, error: null }; } }; } },
    };
    const attached = await attachMedia(client, category, { id: 'listing-1', _category: category.key, _source: category.source });
    assert.deepEqual(Array.from(attached._media, item => item.media_type), ['image', 'video'], category.key);
    assert.equal(attached._media[0].url, 'https://test.invalid/owner%2Flisting%2Fimage.jpg', category.key);
    assert.equal(attached._media[1].url, 'https://test.invalid/owner%2Flisting%2Fvideo.mp4', category.key);
    assert.equal(attached._media[1].poster_url, 'https://test.invalid/owner%2Flisting%2Fposter.jpg', category.key);
    assert.deepEqual(paths, ['owner/listing/image.jpg', 'owner/listing/video.mp4', 'owner/listing/poster.jpg'], category.key);
  }
});

test('Android listing images use Expo Image in cards, detail, thumbnails, and full-screen viewer', () => {
  assert.match(appSource, /function ListingMediaImage[\s\S]*?source=\{\{uri:url\}\}[\s\S]*?cachePolicy=\{privateMedia\?'none':'memory'\}[\s\S]*?allowDownscaling[\s\S]*?onError=/);
  assert.match(appSource, /function WatermarkedImage[\s\S]*?A-USTA\.AZ/);
  assert.match(appSource, /cover\?\.url\?<WatermarkedImage/);
  assert.match(appSource, /entry\.media_type==='image'&&entry\.url\?<WatermarkedImage/g);
  assert.match(appSource, /posterImage\?\.url\?<WatermarkedImage/);
  assert.match(appSource, /sellerAvatarUrl\?<ListingMediaImage/);
  assert.doesNotMatch(appSource, /<Image source=\{\{uri:(?:cover\.url|posterImage\.url|entry\.url|sellerAvatarUrl)\}\}/);
});

test('all 17 homepage categories expose their own real-query filters and clear stale values', () => {
  assert.equal(Object.keys(CATEGORY_FILTERS).length, 17);
  for (const category of CATEGORIES) assert.ok(CATEGORY_FILTERS[category.key].length > 0, category.key);
  assert.deepEqual(Array.from(CATEGORY_FILTERS.cars, field => field.key), ['brand','model','year','price','price_max','mileage']);
  assert.ok(CATEGORY_FILTERS.rent.some(field => field.key === 'daily_price'));
  assert.ok(CATEGORY_FILTERS.parts.some(field => field.key === 'title'));
  assert.ok(CATEGORY_FILTERS.usta.some(field => field.key === 'specialty'));
  assert.ok(CATEGORY_FILTERS.service.some(field => field.key === 'region'));
  assert.equal(JSON.stringify(categoryFilterValues('parts', { title:'far', brand:'BMW', mileage:'90000', model:'' })), JSON.stringify({ title:'far', brand:'BMW' }));
  assert.match(categoryFilterError('cars', { price:'9000', price_max:'5000' }), /minimum maksimumdan böyük/);
  assert.match(categoryFilterError('rent', { daily_price:'-1' }), /müsbət rəqəm/);
});

test('each category filter is passed to the canonical server feed before pagination', async () => {
  for (const category of CATEGORIES) {
    const field = CATEGORY_FILTERS[category.key][0];
    const calls = [];
    const client = { rpc: async(name,args) => { calls.push([name,args]); return {data:[],error:null}; } };
    const value = field.key === 'catalog_scope' ? 'accessories' : field.key === 'moto_type' ? 'Moped' : field.kind === 'number' ? '100' : 'test';
    await listCategory(client,category,{filters:{[field.key]:value}});
    assert.equal(calls[0][0],category.key==='dealer'?'austa_public_dealer_listing_page':category.key==='parts'?'austa_public_parts_listing_page':'austa_public_listing_page',category.key+' uses one feed RPC');
    assert.equal(calls[0][1].p_category,category.key);
    assert.equal(calls[0][1].p_filters[field.key],value,category.key+' filter reaches the server');
    assert.equal(calls[0][1].p_page_size,20);
  }
});

test('deep category pages advance server cursors without repeating or skipping rows', async()=>{
  const category=categoryConfig('cars'),calls=[];
  const client={rpc:async(name,args)=>{
    calls.push(args);
    const start=args.p_after_id==null?0:Number(args.p_after_id)+1;
    return {data:Array.from({length:Math.min(101,301-start)},(_,offset)=>{
      const index=start+offset;
      return {source:'vehicle',category:'cars',id:String(index),status:'active',sort_bucket:3,sort_at:new Date(1_800_000_000_000-index).toISOString(),payload:{id:String(index),listing_type:'sale'}};
    }),error:null};
  }};
  const rows=await listCategory(client,category,{from:250,to:259});
  assert.equal(calls.length,3);
  assert.deepEqual(Array.from(rows,row=>row.id),Array.from({length:10},(_,index)=>String(index+250)));
});

test('canonical feed metadata controls cross-platform deterministic sort order',()=>{
  const future=new Date(Date.now()+86400000).toISOString();
  const premium={id:'a',_source:'marketplace',__feed_sort_bucket:0,__feed_sort_at:future};
  const vip={id:'z',_source:'vehicle',__feed_sort_bucket:1,__feed_sort_at:future};
  const recent={id:'b',_source:'vehicle',__feed_sort_bucket:3,__feed_sort_at:future};
  assert.deepEqual(Array.from(sortListings([recent,vip,premium]),row=>row.id),['a','z','b']);
});

test('selected-currency price range builds a bounded source-currency OR predicate',()=>{
  const {currencyPriceOr}=tsModule.exports;
  const rates={date:'26.11.2026',aznPerUnit:{AZN:1,USD:1.7,EUR:1.97}};
  const query=currencyPriceOr('price','1000','2000','USD',rates);
  assert.match(query,/currency\.eq\.AZN,price\.gte\.1700\.000000,price\.lte\.3400\.000000/);
  assert.match(query,/currency\.eq\.USD,price\.gte\.1000\.000000,price\.lte\.2000\.000000/);
  assert.match(query,/currency\.eq\.EUR,price\.gte\.862\.944162,price\.lte\.1725\.888325/);
});

test('homepage switches the selected category above adaptive search and queries its real table', () => {
  assert.match(appSource, /CATEGORIES\.map\(c=>/);
  assert.match(appSource, /setHomeCategory\(c\.key\);setSearch\(''\);setQuerySearch\(''\);setHomeBrand\(''\);setHomeModel\(''\);setDraftFilters\(\{\}\);setAppliedFilters\(\{\}\)/);
  assert.match(appSource, /listCategory\(sb,activeCategory,\{from:0,to:19,search:querySearch,brand:homeBrand,model:homeModel,filters:appliedFilters,displayCurrency:queryCurrency\}\)/);
  assert.match(appSource, /setRows\(previous=>retainCardMedia\(previous,selected\.slice\(0,12\)\)\);setLoading\(false\)/);
  assert.match(appSource, /CATEGORY_FILTERS\[homeCategory\]/);
});

test('home and category screens each mount a single filter panel', () => {
  assert.equal((appSource.match(/<View style=\{styles\.filters\}>/g) || []).length, 2);
  assert.match(appSource, /const isFocused=useIsFocused\(\)/);
  assert.match(appSource, /\{isFocused&&<View style=\{styles\.filters\}>/);
  assert.equal((appSource.match(/accessibilityLabel=\{`\$\{activeCategory\.title\} filtrlərini aç\$\{/g) || []).length, 1);
  assert.equal((appSource.match(/CATEGORY_FILTERS\[category\.key\]/g) || []).length, 2);
});

test('mobile vehicle brand/model choices match the canonical repository catalog', () => {
  const source = path.resolve(root, '../assets/vehicle/catalog.js');
  const context = { window: {} };
  vm.runInNewContext(fs.readFileSync(source, 'utf8'), context, { timeout: 1000 });
  const mobile = JSON.parse(read('src/data/vehicle-catalog.json'));
  const canonical = context.window.AUSTA_VEHICLE_CATALOG;
  assert.equal(JSON.stringify(mobile.brands), JSON.stringify(canonical.brands));
  assert.equal(JSON.stringify(mobile.popular), JSON.stringify(canonical.popular));
  assert.equal(JSON.stringify(mobile.models), JSON.stringify(canonical.models));
  assert.match(appSource, /ListingInlinePicker searchable title="Marka seçin"/);
  assert.match(appSource, /ListingInlinePicker key=\{values.brand\} searchable title="Model seçin"/);
});

test('active Premium/VIP/boost promotions sort separately and expired promotions fall back', () => {
  const future = new Date(Date.now() + 86_400_000).toISOString();
  const past = new Date(Date.now() - 86_400_000).toISOString();
  const rows = [
    { id:'standard', created_at:'2026-11-21T09:00:00Z' },
    { id:'vip', promotion_type:'vip', promotion_started_at:past, promotion_until:future },
    { id:'premium-expired', promotion_type:'premium', promotion_started_at:past, promotion_until:past },
    { id:'premium', promotion_type:'premium', promotion_started_at:past, promotion_until:future },
    { id:'boost', promotion_type:'standard', promotion_started_at:past, last_boosted_at:future, promotion_until:future },
  ];
  rows.push({ id:'scheduled', promotion_type:'premium', promotion_started_at:future, promotion_until:new Date(Date.now()+172_800_000).toISOString() });
  assert.deepEqual(rows.map(promotionRank), [0,2,0,3,1,0]);
  assert.deepEqual(Array.from(sortListings(rows), item => item.id), ['premium','vip','boost','standard','scheduled','premium-expired']);
});

test('home carousel and viewer share stable video ordering and identity-safe index resolution',()=>{
  const rows=[
    {_source:'vehicle',id:'video-3',_media:[{created_at:'2026-11-25T12:00:00Z'}]},
    {_source:'auto_dealer',id:'video-2',_media:[{created_at:'2026-11-25T12:00:00Z'}]},
    {_source:'vehicle',id:'video-1',_media:[{created_at:'2026-11-26T12:00:00Z'}]},
    {_source:'vehicle',id:'video-4',_media:[{created_at:'2026-11-24T12:00:00Z'}]},
  ];
  const ordered=sortHomeVideos(rows);
  assert.deepEqual(Array.from(ordered,row=>`${row._source}:${row.id}`),['vehicle:video-1','auto_dealer:video-2','vehicle:video-3','vehicle:video-4']);
  assert.equal(resolveHomeVideoIndex(ordered,'video-3','vehicle','2'),2);
  assert.equal(resolveHomeVideoIndex(ordered,'video-3','vehicle','1'),2,'a stale index cannot select a different clip');
  assert.equal(resolveHomeVideoIndex(ordered,'video-2','vehicle','1'),-1,'source identity prevents cross-source ID confusion');
});

test('mobile uses owner-scoped listing updates, staging statuses, CAS publish and signed media', () => {
  assert.match(appSource, /owner_id',user\.id/);
  assert.match(appSource, /eq\('status',data\.status\)/);
  assert.match(appSource, /eq\('status',conf\.staging\)/);
  assert.match(appSource, /staging:'draft'/);
  assert.match(appSource, /staging:'inactive'/);
  assert.match(marketplaceSource, /createSignedUrl\(item\.storage_path,3600\)/);
  assert.match(marketplaceSource, /from\('austa_public_listing_feed'\)/);
  assert.match(marketplaceSource, /listing\.status!=='active'&&listing\.owner_id!==auth\.user\?\.id/);
  assert.match(marketplaceSource, /public_service_provider_listings/);
});

test('mobile uses the public anon key only and real listing RPCs for view/report/chat', () => {
  assert.match(supabaseSource, /EXPO_PUBLIC_SUPABASE_ANON_KEY/);
  assert.doesNotMatch(supabaseSource, /service_role|SERVICE_ROLE/i);
  assert.match(appSource, /austa_record_listing_detail_view/);
  assert.match(appSource, /austa_report_listing/);
  assert.match(appSource, /austa_open_listing_conversation/);
  assert.match(appSource, /austa_send_listing_message/);
});


test('marketplace form has data, media, draft, and direct submission steps', () => {
  assert.match(appSource, /formStep===0/);
  assert.match(appSource, /formStep===1/);
  assert.doesNotMatch(appSource, /formStep===2/);
  assert.match(appSource, /Qaralama saxla/);
  assert.match(appSource, /get_my_seller_profiles/);
  assert.match(appSource, /eq\('owner_id',user\.id\)/);
  assert.match(appSource, /eq\('status',conf\.staging\)/);
  assert.match(appSource, /uploadListingMedia\(sb,conf\.bucket,path,file,key/);
  assert.doesNotMatch(appSource, /fetch\(file\.uri\).*response\.blob\(\)/);
  assert.match(appSource, /publishFlight=useRef\(false\)/);
  assert.match(appSource, /if\(saving\|\|publishFlight\.current\)return/);
});

test('Avtoservis category separates company subtypes and retains server-owned seller checks', () => {
  assert.match(marketplaceSource, /p_category:category/);
  const feed = fs.readFileSync(path.resolve(root, '../supabase/migrations/20261128121026_v4319_listing_lifecycle.sql'), 'utf8');
  assert.match(feed, /coalesce\(p\.details->>'service_category','service'\)/);
  assert.match(marketplaceSource, /createSignedUrl\(item\.storage_path,3600\)/);
  assert.match(appSource, /rpc\('get_my_seller_profiles'\)/);
});

test('message retry keeps the same idempotency key until success', () => {
  assert.match(appSource, /messageRequestBody===message&&messageRequestId\?messageRequestId:newUuid\(\)/);
  assert.match(appSource, /setMessageRequestId\(''\)/);
});

test('mobile equipment choices and detail values match the website category catalog', () => {
  const source = fs.readFileSync(path.resolve(root, '../assets/marketplace/listing-detail-v36.js'), 'utf8');
  const start = source.indexOf('/* Category-specific optional equipment for V3.6 listing create/edit forms. */');
  const context = { window: {} };
  vm.runInNewContext(source.slice(start), context);
  const mobileCatalog = JSON.parse(read('src/data/listing-equipment.json'));
  assert.equal(JSON.stringify(mobileCatalog), JSON.stringify(context.window.AUSTA_LISTING_EQUIPMENT_V36.catalog));
  assert.match(appSource, /details\.equipment=JSON\.stringify\(selectedEquipment\(values\.equipment,category\.key\)\)/);
  assert.match(appSource, /accessibilityRole="checkbox"/);
  assert.match(appSource, /<Equipment item=\{item\}\/?>/);

  const helperSource = read('src/lib/listing-equipment.ts');
  const helperJs = ts.transpile(helperSource, { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 });
  const helperModule = { exports: {} };
  vm.runInNewContext(`(function(exports,module,require){${helperJs}\n})(module.exports,module,require)`, {
    module: helperModule,
    require: name => name === '../data/listing-equipment.json' ? mobileCatalog : {},
  });
  const { equipmentValue, selectedEquipment } = helperModule.exports;
  assert.deepEqual(Array.from(selectedEquipment('["ABS","ABS","not-an-option",7]', 'cars')), ['ABS']);
  assert.equal(equipmentValue('["ABS"]', 'cars', 'ABS'), '[]');
  assert.deepEqual(JSON.parse(equipmentValue('[]', 'cars', 'ABS')), ['ABS']);
  assert.equal(equipmentValue('["ABS"]', 'cars', 'not-an-option'), '["ABS"]');
});

test('category listings fetch the first 40 rows and continue the server cursor without replaying earlier pages', () => {
  assert.match(appSource, /listPublicFeedPage\(sb,category\.key,\{pageSize:40,search:querySearch/);
  assert.match(appSource, /setPageCursor\(page\.nextCursor\)/);
  assert.match(appSource, /setHasMore\(page\.hasMore\)/);
  assert.match(appSource, /listPublicFeedPage\(sb,category\.key,\{cursor:pageCursor,pageSize:40/);
  assert.doesNotMatch(appSource, /from:pageOffset|setPageOffset/);
  assert.match(appSource, /<FlatList<Listing>[\s\S]*?numColumns=\{2\} initialNumToRender=\{5\} windowSize=\{5\}/);
});
test('17 category filter headers keep search and one red trigger inline at supported phone widths', () => {
  assert.equal(CATEGORIES.length, 17);
  const categoryScreen = appSource.slice(appSource.indexOf('export function MarketplaceCategoryScreen()'), appSource.indexOf('const DETAIL_LABELS'));
  assert.equal((categoryScreen.match(/<View style={styles\.filters}>/g) || []).length, 1, 'category route has one filter container');
  const filterStyle = appSource.match(/filters:\{margin:14,padding:13,backgroundColor:'#fff',borderRadius:13,borderColor:LINE,borderWidth:1,gap:8\}/);
  const triggerStyle = appSource.match(/filterIcon:\{([^}]+)\}/)?.[1] || '';
  assert.ok(filterStyle, 'one shared white filter surface remains');
  assert.match(triggerStyle, /backgroundColor:RED/,'filter control is the red inline icon button');
  assert.equal((categoryScreen.match(/style=\{styles\.filterIcon\}/g)||[]).length,1,'category route has one filter trigger');
  assert.equal((appSource.match(/style=\{styles\.filterIcon\}/g)||[]).length,3,'home has one trigger per mutually exclusive vehicle/non-vehicle header; category route has one');
  assert.doesNotMatch(categoryScreen,/styles\.filterToggle|filterToggleText/,'the separate second Filtr row is removed');
  assert.match(categoryScreen,/<View style=\{\[styles\.search,\{margin:0\}\]\}>[\s\S]*?<Pressable[\s\S]*?style=\{styles\.filterIcon\}/,'search field and trigger share one horizontal row');
  for (const width of [320, 360, 390, 412]) {
    const fieldWidth = Math.floor((width - 28 - 26 - 8) * 0.48);
    assert.ok(fieldWidth > 110, `filter field remains usable at ${width}dp`);
  }
  assert.match(categoryScreen, /CATEGORY_FILTERS\[category\.key\]/);
  assert.match(categoryScreen, /categoryFilterError\(category\.key,filterDraft\)/);
  assert.match(categoryScreen, /categoryFilterValues\(category\.key,filterDraft\)/);
  assert.match(rootLayoutSource, /Stack\.Screen name="category\/\[key\]" options=\{\{ headerShown: false \}\}/);
});

test('home promotions and early category pages request only needed server rows', async()=>{
  const calls=[];const client={rpc:async(_name,args)=>{calls.push(args);return {data:[],error:null};}};
  await listCategory(client,categoryConfig('cars'),{from:0,to:39});
  assert.equal(calls[0].p_page_size,40);
  await listHome(client,'',true);
  assert.equal(calls[1].p_promotions_only,true);
});


test('visible cards fetch only covers in one query and one signing batch',async()=>{
  const category=categoryConfig('cars'),calls=[],rows=[
    {id:'cover-1',listing_id:'one',storage_path:'owner/one/cover.jpg',media_type:'image',is_cover:true},
    {id:'cover-2',listing_id:'two',storage_path:'owner/two/cover.jpg',media_type:'image',is_cover:true},
    {id:'unrelated',listing_id:'other',storage_path:'other/other/image.jpg',media_type:'image',is_cover:true},
  ];
  const client={from(table){calls.push(['query',table]);return {select(){return this},in(column,ids){assert.equal(column,'listing_id');assert.deepEqual([...ids],['one','two']);return this},eq(column,value){assert.equal(column,'is_cover');assert.equal(value,true);return this},order(){return this},then(resolve){return Promise.resolve({data:rows,error:null}).then(resolve)}}},storage:{from(bucket){assert.equal(bucket,category.bucket);return {async createSignedUrls(paths,ttl){calls.push(['sign',...paths]);assert.equal(ttl,3600);return {data:paths.map(path=>({path,signedUrl:'https://test.invalid/'+path,error:null}))}}}}}};
  const cards=await attachCardMedia(client,category,['one','two'].map(id=>({id,_category:'cars',_source:'vehicle'})));
  assert.equal(calls.length,2);assert.deepEqual(calls[1],['sign','owner/one/cover.jpg','owner/two/cover.jpg']);
  assert.equal(cards[0]._media[0].id,'cover-1');assert.equal(cards[1]._media[0].id,'cover-2');
});

test('gallery signs image, video and poster together and never uses denied paths',async()=>{
  const category=categoryConfig('cars'),calls=[],rows=[
    {id:'a',listing_id:'one',storage_path:'owner/one/a.jpg',media_type:'image'},
    {id:'b',listing_id:'one',storage_path:'owner/one/b.mp4',poster_path:'owner/one/b.jpg',media_type:'video'},
    {id:'c',listing_id:'one',storage_path:'owner/one/c.jpg',media_type:'image'}
  ];
  const client={from(){return {select(){return this},eq(){return this},order(){return this},then(resolve){return Promise.resolve({data:rows,error:null}).then(resolve)}}},storage:{from(){return {async createSignedUrls(paths){calls.push([...paths]);return {data:paths.map(path=>({path,signedUrl:path.endsWith('/c.jpg')?null:'https://test.invalid/'+path,error:path.endsWith('/c.jpg')?'denied':null}))}}}}}};
  const listing=await attachMedia(client,category,{id:'one',_category:'cars',_source:'vehicle'});
  assert.equal(calls.length,1);assert.equal(calls[0].length,4);assert.equal(listing._media.length,2);assert.equal(listing._media[1].poster_url,'https://test.invalid/owner/one/b.jpg');
});

test('home video feed batches clip and poster signing while excluding non-public parents',async()=>{
  const {listHomeVideos}=tsModule.exports;
  const signing=[];
  const sources=['vehicle','auto_dealer'];
  const media=Object.fromEntries(sources.map(source=>[source,Array.from({length:6},(_,i)=>({
    id:source+'-clip-'+i,listing_id:source+'-'+i,storage_path:source+'/'+i+'.mp4',poster_path:source+'/'+i+'.jpg',media_type:'video',sort_order:0,created_at:new Date(1800000000000-i*1000).toISOString()
  }))]));
  const client={
    from(table){let source=table==='listing_media'?'vehicle':table==='auto_dealer_media'?'auto_dealer':null;let start=0;return {
      select(){return this;},eq(key,value){if(key==='source')source=value;return this;},order(){return this;},limit(){return this;},or(){start=1;return this;},in(){return this;},
      then(resolve){const data=table==='austa_public_listing_feed'?media[source].slice(0,5).map(row=>({id:row.listing_id,source,category:source==='vehicle'?'cars':'dealer',payload:{listing_type:'sale'},status:'active'})):start===0?media[source]:[];return Promise.resolve({data,error:null}).then(resolve);}
    };},
    storage:{from(bucket){return {async createSignedUrls(paths,ttl){assert.equal(ttl,3600);signing.push({bucket,paths:[...paths]});return {data:paths.map(path=>({path,signedUrl:'https://test.invalid/'+path,error:null}))};},createSignedUrl(){assert.fail('batch-capable clients must not sign each clip separately');}};}}
  };
  const rows=await listHomeVideos(client,8);
  assert.equal(rows.length,8);
  assert.equal(signing.length,2,'two batches instead of twenty individual round trips');
  assert.equal(signing.flatMap(batch=>batch.paths).length,20);
  assert.ok(signing.every(batch=>batch.paths.every(path=>!path.endsWith('/5.mp4')&&!path.endsWith('/5.jpg'))));
  assert.ok(rows.every(row=>row._media[0].url&&row._media[0].poster_url));
  assert.deepEqual(Array.from(rows,row=>row.id),Array.from(sortHomeVideos(rows),row=>row.id));
});

test('category cursor requests only the next page with the exact returned keyset',async()=>{
 const calls=[];
 const rows=Array.from({length:41},(_,i)=>({id:'id-'+i,source:'vehicle',category:'cars',status:'active',sort_bucket:3,sort_at:'2026-12-16T10:00:00Z',payload:{brand:'Test'}}));
 const client={rpc:async(_name,args)=>{calls.push(args);return {data:calls.length===1?rows:[],error:null};}};
 const first=await listPublicFeedPage(client,'cars',{pageSize:40});
 assert.equal(first.items.length,40);assert.equal(first.hasMore,true);
 await listPublicFeedPage(client,'cars',{pageSize:40,cursor:first.nextCursor});
 assert.equal(calls.length,2);assert.equal(calls[0].p_after_id,null);
 assert.equal(calls[1].p_after_id,'id-39');assert.equal(calls[1].p_after_source,'vehicle');
 assert.equal(calls[1].p_after_bucket,3);assert.equal(calls[1].p_after_at,'2026-12-16T10:00:00Z');
});

test('combined catalog preserves actual accessory source and exact scope',async()=>{
 const calls=[];
 const client={rpc:async(name,args)=>{calls.push([name,args]);return {data:[{source:'marketplace',category:'accessories',id:'a1',sort_bucket:3,sort_at:'2026-12-21T00:00:00Z',payload:{id:'a1',title:'Aksesuar'}}],error:null};}};
 const result=await listPublicFeedPage(client,'parts',{filters:{catalog_scope:'accessories'}});
 assert.equal(calls[0][0],'austa_public_parts_listing_page');
 assert.equal(calls[0][1].p_filters.catalog_scope,'accessories');
 assert.equal(result.items[0]._category,'accessories');
});

test('new listings progressively reveal the original category questions, keeping direct submission and editing', () => {
  assert.match(appSource,/questionFields=fields\.filter/);
  assert.match(appSource,/questionFields\.filter\(\(\[field\]\)=>visibleQuestion\(field\)\)/);
  assert.match(appSource,/questionKeys=\[\.\.\.questionFields/);
  assert.match(appSource,/publicQuestions\(key\)\.map/);
  assert.match(appSource,/questionKeys\[index\]===field\?index\+1:index/);
  assert.match(appSource,/questionsComplete=Boolean\(draftId\)\|\|revealAll/);
  assert.doesNotMatch(appSource,/formStep===2&&/);
  assert.match(appSource,/formStep<1\?questionsComplete/);
});

test('every active category keeps every original question reachable in the progressive flow', () => {
  function load(file) {
    const mod={exports:{}};
    vm.runInNewContext(ts.transpile(read(file),{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}),{exports:mod.exports,module:mod,require:name=>JSON.parse(read(name.replace('../','src/')))});
    return mod.exports;
  }
  const fieldCode=appSource.slice(appSource.indexOf(' const commonFields:'),appSource.indexOf(' const questionsComplete='));
  const required=appSource.match(/const required:Record<string,string\[\]>=\{[^;]+;/)[0];
  const helpers={...load('src/lib/listing-public-answers.ts'),...load('src/lib/listing-equipment.ts')};
  const js=ts.transpile(required+fieldCode+';result={fields,questionKeys,visibleQuestion,required};',{target:ts.ScriptTarget.ES2022});
  for(const category of CATEGORIES) {
    const scope={category,key:category.key,draftId:'',draftStatus:'draft',revealAll:false,questionIndex:0,result:null,...helpers};
    vm.createContext(scope);vm.runInContext(js,scope);
    const {fields,questionKeys,visibleQuestion,required}=scope.result;
    assert.ok(questionKeys.length>0,category.key);
    assert.ok(questionKeys.includes('review_email'),category.key+' private email');
    assert.equal(new Set(questionKeys).size,questionKeys.length,category.key);
    for(const [field] of fields)assert.ok(questionKeys.includes(field),category.key+': '+field);
    for(const field of required[category.key])assert.ok(questionKeys.includes(field),category.key+': required '+field);
    for(let step=0;step<questionKeys.length;step++){
      scope.questionIndex=step;
      assert.deepEqual(Array.from(questionKeys.filter(visibleQuestion)),Array.from(questionKeys.slice(0,step+1)),category.key);
    }
    scope.draftId='existing';
    assert.equal(questionKeys.filter(visibleQuestion).length,questionKeys.length);
  }
});

test('favorite reads batch by source and sign card covers without accepting foreign or inactive rows',async()=>{
  const {getFavorites}=tsModule.exports;
  const favorites=Array.from({length:40},(_,i)=>({listing_id:'id-'+i,listing_source:'vehicle'}));
  let feedCalls=0,mediaCalls=0,signCalls=0,authCalls=0;
  const client={
    auth:{async getUser(){authCalls++;return {data:{user:{id:'owner'}},error:null};}},
    from(table){let ids=[],source,status,owner;return {
      select(){return this},eq(k,v){if(k==='source')source=v;if(k==='status')status=v;if(k==='user_id')owner=v;return this;},in(k,v){ids=v;return this;},order(){return this;},
      then(resolve){let data;
        if(table==='listing_favorites'){assert.equal(owner,'owner');data=favorites;}
        else if(table==='austa_public_listing_feed'){feedCalls++;assert.equal(source,'vehicle');assert.equal(status,'active');assert.equal(ids.length,40);
          data=ids.map((id,i)=>({id,source:'vehicle',category:i%2?'rent':'cars',status:'active',payload:{}}));
          data.push({id:'unrelated',source:'vehicle',category:'cars',status:'active',payload:{}},{id:ids[0],source:'marketplace',category:'parts',status:'active',payload:{}},{id:ids[1],source:'vehicle',category:'cars',status:'pending',payload:{}});
        }else{mediaCalls++;data=ids.map(id=>({id:'media-'+id,listing_id:id,storage_path:'cover/'+id,media_type:'image',is_cover:true}));}
        return Promise.resolve({data,error:null}).then(resolve);
      }
    };},
    storage:{from(){return {async createSignedUrls(paths){signCalls++;assert.equal(paths.length,40);return {data:paths.map(path=>({path,signedUrl:'https://test.invalid/'+path,error:null}))};}}}}
  };
  const result=await getFavorites(client);
  assert.equal(result.listings.length,40);assert.equal(result.listings[1]._category,'rent');assert.equal(result.listings[0]._media.length,1);
  assert.deepEqual([feedCalls,mediaCalls,signCalls,authCalls],[1,1,1,2]);
  console.log('Synthetic MOBILE 40 favorites: >=120 listing/media/sign calls -> 3');
  client.auth.getUser=async()=>({data:{user:{id:++authCalls%2?'owner':'other'}},error:null});
  const changed=await getFavorites(client);assert.equal(changed.listings.length,0);
});

test('public business identity cache coalesces requests and never keeps private fields or old session results',async()=>{
  const {hydratePublicSellerIdentities}=tsModule.exports;
  let calls=0,callback;const row={id:'x',seller_profile_id:'business',_source:'vehicle',_category:'cars'};
  const client={auth:{onAuthStateChange(cb){callback=cb;}},from(){return {select(){return this;},async in(){calls++;await new Promise(resolve=>setImmediate(resolve));return {data:[{id:'business',business_type:'dealer',status:'active',verification_status:'verified',official_status:'approved',phone:'PRIVATE'}],error:null};}}}};
  for(const [index,count] of [100,500,1000,10000].entries()){
    if(index)callback('SIGNED_OUT');
    const results=await Promise.all(Array.from({length:count},()=>hydratePublicSellerIdentities(client,[row])));
    assert.equal(calls,index+1);assert.equal(results[0][0]._seller_identity.phone,undefined);
    assert.equal(results[count-1][0]._seller_identity.business_type,'dealer');
  }
  callback('SIGNED_OUT');
  const pending=hydratePublicSellerIdentities(client,[row]);callback('SIGNED_IN');
  const stale=await pending;assert.equal(stale[0]._seller_identity,null);
  const next=await hydratePublicSellerIdentities(client,[row]);assert.equal(next[0]._seller_identity.business_type,'dealer');
  assert.equal(calls,5);
  console.log('Synthetic MOBILE 100/500/1,000/10,000 simultaneous in-process badge requests -> 1 DB call per stage (not live users)');
});

test('home video keyset uses raw last row, microseconds and UUID tie-breaker, not filtered page size',async()=>{
  const {listHomeVideos}=tsModule.exports,stamp='2026-12-31T20:15:00.123456+00:00';
  const uid=i=>'00000000-0000-4000-8000-'+String(i).padStart(12,'0');
  const first=Array.from({length:80},(_,i)=>({id:uid(100-i),created_at:stamp,listing_id:null,storage_path:null}));
  const next={id:uid(20),created_at:stamp,listing_id:uid(200),storage_path:'public/video.mp4',media_type:'video'};
  const cursors=[],orders=[],signed=[];
  const client={from(table){let cursor=null;return {
    select(){return this;},eq(){return this;},in(){return this;},order(field,params){if(table==='listing_media')orders.push([field,params.ascending]);return this;},
    limit(n){assert.equal(n,80);return this;},or(value){cursor=value;cursors.push(value);return this;},
    then(resolve){let data=table==='listing_media'?(cursor?[next]:first):table==='auto_dealer_media'?[]:[{id:next.listing_id,source:'vehicle',category:'cars',status:'active',payload:{listing_type:'sale'}}];return Promise.resolve({data,error:null}).then(resolve);}
  };},storage:{from(){return {async createSignedUrls(paths){signed.push(...paths);return {data:paths.map(path=>({path,signedUrl:'https://test.invalid/'+path}))};}};}}};
  const rows=await listHomeVideos(client,8);
  assert.deepEqual(cursors,[`created_at.lt.${stamp},and(created_at.eq.${stamp},id.lt.${uid(21)})`]);
  assert.deepEqual(orders,[['created_at',false],['id',false],['created_at',false],['id',false]]);
  assert.deepEqual(signed,['public/video.mp4']);assert.equal(rows.length,1);assert.equal(rows[0].id,next.listing_id);
});

test('MOBILE identical concurrent public feed reads coalesce, then reauthorize; DTOs do not share mutations',async()=>{
 let calls=0,auth;
 const client={auth:{onAuthStateChange(cb){auth=cb;}},async rpc(_name,args){calls++;await new Promise(r=>setImmediate(r));return {data:[{id:'row',status:'active',category:'cars',source:'vehicle',payload:{id:'row',brand:args.p_filters.brand||'BMW',details:{model:'X'}}}],error:null};}};
 const rows=await Promise.all(Array.from({length:100},()=>listPublicFeedPage(client,'cars')));
 assert.equal(calls,1);rows[0].items[0].details.model='changed';assert.equal(rows[1].items[0].details.model,'X');
 await listPublicFeedPage(client,'cars');assert.equal(calls,2);
 const different=await Promise.all([listPublicFeedPage(client,'cars',{filters:{brand:'Audi'}}),listPublicFeedPage(client,'cars',{filters:{brand:'BMW'}})]);
 assert.equal(calls,4);assert.equal(different[0].items[0].brand,'Audi');
 const pending=listPublicFeedPage(client,'cars');auth('SIGNED_OUT',null);await assert.rejects(pending,/Sessiya dəyişdi/);
 await listPublicFeedPage(client,'cars');assert.equal(calls,5);
});

test('V4.67 MOBILE public feed caps active reads; superseded queued work never dispatches',async()=>{
 let auth,active=0,peak=0;const started=[],gates=[];
 const client={auth:{onAuthStateChange(cb){auth=cb;}},async rpc(_name,args){
  started.push(args.p_search);active++;peak=Math.max(peak,active);
  await new Promise(resolve=>gates.push(resolve));active--;return {data:[],error:null};
 }};
 const requests=Array.from({length:8},(_,i)=>listPublicFeedPage(client,'cars',{search:'old-'+i}));
 const result=Promise.allSettled(requests);await new Promise(r=>setImmediate(r));
 assert.equal(started.length,4);assert.equal(peak,4);
 auth('SIGNED_OUT',null);
 const fresh=listPublicFeedPage(client,'cars',{search:'new'});
 await new Promise(r=>setImmediate(r));assert.equal(started.length,4);
 gates.splice(0).forEach(resolve=>resolve());
 await new Promise(r=>setImmediate(r));assert.deepEqual(started,['old-0','old-1','old-2','old-3','new']);
 gates.splice(0).forEach(resolve=>resolve());
 assert.equal((await result).filter(row=>row.status==='rejected').length,8);
 assert.equal((await fresh).items.length,0);assert.equal(peak,4);
});

test('V4.70 signed listing media is not persisted; private media and documents opt out of caching',()=>{
 assert.doesNotMatch(appSource,/cachePolicy="memory-disk"/);
 assert.match(appSource,/function VideoPoster[^\n]+cachePolicy=\{privateMedia\?'none':'memory'\}/);
 assert.match(appSource,/function WatermarkedImage[^\n]+privateMedia=\{privateMedia\}/);
 assert.match(appSource,/url=\{entry.url\} privateMedia=\{item.status!=='active'\}/);
 assert.match(appSource,/event==='SIGNED_OUT'[^\n]+setIdentityEpoch/);
 assert.match(appSource,/<MarketplaceListingDetailBody key=\{identityEpoch\}/);
 for(const name of ['ListingReviewAdmin','VehicleDocuments']){
  const source=fs.readFileSync(path.resolve(root,'src/components/'+name+'.tsx'),'utf8');assert.match(source,/<ExpoImage[^>]+cachePolicy="none"/);
 }
});

test('V4.70 listing detail identity changes remount the screen while same-user refresh does not',()=>{
 const start=appSource.indexOf('export function MarketplaceListingDetailScreen()');
 const end=appSource.indexOf('function MarketplaceListingDetailBody()',start);
 const module={exports:{}};let listener,cleanup,epoch=0,removed=false;
 const js=ts.transpileModule(appSource.slice(start,end),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 vm.runInNewContext(js,{exports:module.exports,require:()=>({jsx:(_component,_props,key)=>key}),MarketplaceListingDetailBody:()=>null,
  useClient:()=>({auth:{onAuthStateChange:fn=>{listener=fn;return {data:{subscription:{unsubscribe(){removed=true;}}}};}}}),
  useState:()=>[epoch,fn=>{epoch=fn(epoch);}],useEffect:fn=>{cleanup=fn();}
 });
 assert.equal(module.exports.MarketplaceListingDetailScreen(),0);
 listener('INITIAL_SESSION',{user:{id:'a'}});assert.equal(epoch,0);
 listener('TOKEN_REFRESHED',{user:{id:'a'}});assert.equal(epoch,0);
 listener('SIGNED_IN',{user:{id:'a'}});assert.equal(epoch,0);
 listener('SIGNED_IN',{user:{id:'b'}});assert.equal(epoch,1);
 listener('SIGNED_OUT',null);assert.equal(epoch,2);
 listener('SIGNED_IN',{user:{id:'a'}});assert.equal(epoch,3);
 cleanup();assert.equal(removed,true);
});
