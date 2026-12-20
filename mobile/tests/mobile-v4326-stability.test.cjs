const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

const root=path.resolve(__dirname,'..');
const source=(file)=>fs.readFileSync(path.join(root,file),'utf8');

test('bare austa scheme resolves to the registered home tab instead of unmatched route',()=>{
  const route=source('src/app/index.tsx');
  assert.match(route,/<Redirect href="\/\(drawer\)\/\(tabs\)"\s*\/>/);
  const layout=source('src/app/_layout.tsx');
  assert.match(layout,/<Stack\.Screen name="\(drawer\)"/);
  assert.match(layout,/router\.replace\('\/\(drawer\)\/\(tabs\)'\)/);
});

test('Android back delegates to native stack, returns to home, then double-press exits without signing out',()=>{
  const layout=source('src/app/_layout.tsx');
  assert.match(layout,/BackHandler\.addEventListener\('hardwareBackPress'/);
  assert.match(layout,/if \(!isHome && router\.canGoBack\(\)\) return false/);
  assert.match(layout,/now - lastHomeBackAt\.current <= 2000/);
  assert.match(layout,/ToastAndroid\.show\('Çıxmaq üçün bir daha basın'/);
  assert.match(layout,/BackHandler\.exitApp\(\)/);
  assert.doesNotMatch(layout,/auth\.signOut|signOut\(/);
});

test('home and category filter states consume Android back before route handling',()=>{
  const screens=source('src/components/MarketplaceScreens.tsx');
  assert.equal((screens.match(/if\(!filtersOpen\)return;const subscription=BackHandler\.addEventListener/g)||[]).length,2);
});

test('marketplace renders feed rows before optional cards/media finish and ignores stale responses',()=>{
  const screens=source('src/components/MarketplaceScreens.tsx');
  assert.match(screens,/const sequence=\+\+loadSequence\.current/);
  assert.match(screens,/setRows\(previous=>retainCardMedia\(previous,selected\.slice\(0,12\)\)\);setLoading\(false\)/);
  assert.match(screens,/const cardMedia=withListingTimeout\(attachCardMedia[\s\S]*?then\(items=>\{if\(current\(\)\)setRows\(previous=>mergeMedia\(previous,items\)\);\}\)/);
  assert.match(screens,/const loadVideos=useCallback\(async\(\)=>\{[\s\S]*?withListingTimeout\(listHomeVideos\(sb\),12000\)/);
  assert.match(screens,/const loadPromotions=useCallback\(async\(\)=>\{[\s\S]*?withListingTimeout\(listHome\(sb,querySearch,true\),10000\)/);
  assert.match(screens,/const sequence=\+\+categoryLoadSequence\.current/);
  assert.match(screens,/setRows\(previous=>retainCardMedia\(previous,sorted\)\);setLimit\(Math\.min\(20,sorted\.length\)\);[\s\S]*?setLoading\(false\);void hydratePublicSellerIdentities\(sb,sorted\)[\s\S]*?void getFavoriteKeys\(sb\)\.then\(favorites=>\{if\(current\(\)\)setFavoriteKeys\(favorites\);\}\)\.catch\(\(\)=>\{\}\);const visibleMedia/);
});


test('category and detail screens reveal primary listing data before optional reads finish',()=>{
  const screens=source('src/components/MarketplaceScreens.tsx');
  assert.match(screens,/const page=await withListingTimeout\(listPublicFeedPage\(sb,category\.key,\{pageSize:40,[^}]*promotionsOnly:Boolean\(promotion\)/);
  assert.doesNotMatch(screens,/promotion\?listCategory/);
  assert.match(screens,/setRows\(previous=>retainCardMedia\(previous,sorted\)\);setLimit\(Math\.min\(20,sorted\.length\)\);[\s\S]*?setLoading\(false\);void hydratePublicSellerIdentities\(sb,sorted\)[\s\S]*?void getFavoriteKeys\(sb\)\.then\(favorites=>\{if\(current\(\)\)setFavoriteKeys\(favorites\);\}\)\.catch\(\(\)=>\{\}\);const visibleMedia/);
  assert.match(screens,/setItem\(found\);listingReady=true;setLoading\(false\);setSellerProfile\(null\)/);
});
