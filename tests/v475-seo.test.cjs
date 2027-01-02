const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const script=read('assets/seo/metadata.js');
function metadata(href){
 const elements=[];
 vm.runInNewContext(script,{URL,window:{location:{href}},document:{createElement:tag=>({tag}),head:{appendChild:el=>elements.push(el)}}});
 return elements;
}
test('canonical production pages and www/utm normalization',()=>{
 for(const [url,canonical] of [['https://a-usta.az/','/'],['https://www.a-usta.az/index.html?utm_source=test','/'],['https://a-usta.az/info/index.html#faq','/info/']]){
  assert.deepEqual(JSON.parse(JSON.stringify(metadata(url))),[{tag:'link',rel:'canonical',href:'https://a-usta.az'+canonical}]);
 }
});
test('TEST, private query, preview and unknown paths never declare canonical',()=>{
 for(const url of ['https://edge-web-test.a-usta.az/','https://edge-test.a-usta.az/info/','https://austa-v472-edge-web-test.onrender.com/','http://a-usta.az/','https://a-usta.az.evil.example/','https://a-usta.az/?listing=secret&source=vehicle','https://a-usta.az/?austa_detail=1','https://a-usta.az/?code=secret','https://a-usta.az/#access_token=secret','https://a-usta.az/#listing=secret','https://a-usta.az/info/data-deletion.html']){
  assert.deepEqual(JSON.parse(JSON.stringify(metadata(url))),[{tag:'meta',name:'robots',content:'noindex,follow'}]);
 }
});
test('sitemap exact public routes, valid canonical metadata and no draft/private routes',()=>{
 const sitemap=read('sitemap.xml'), robots=read('robots.txt');
 assert.match(sitemap,/<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
 assert.deepEqual([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(x=>x[1]),['https://a-usta.az/','https://a-usta.az/info/']);
 assert.match(robots,/^Sitemap: https:\/\/a-usta\.az\/sitemap\.xml$/m);
 assert.doesNotMatch(robots,/^Disallow:\s*\/\s*$/m);
 for(const p of ['index.html','info/index.html']){
  const html=read(p).split('</head>')[0];
  assert.equal((html.match(/<script src="\/assets\/seo\/metadata\.js"><\/script>/g)||[]).length,1);
  assert.match(html,/<meta[^>]+(?:name="description"|name='description')[^>]*>/);
  assert.doesNotMatch(html,/<meta[^>]+name="robots"[^>]*noindex/);
  assert.match(html,/<meta property="og:title"/);
 }
 for(const p of ['info/privacy.html','info/terms.html','info/data-deletion.html'])assert.match(read(p),/name="robots" content="noindex,nofollow"/);
 const json=JSON.parse(read('index.html').match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1]);
 assert.equal(json['@type'],'WebSite');assert.equal(json.url,'https://a-usta.az/');assert.equal(json.inLanguage,'az');
});
