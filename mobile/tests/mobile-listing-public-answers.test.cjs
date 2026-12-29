const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const ts=require(path.resolve(__dirname,'../node_modules/typescript'));
const root=path.resolve(__dirname,'../..'),webSource=fs.readFileSync(path.join(root,'assets/marketplace/listing-attributes.js'),'utf8');
const mobileSource=fs.readFileSync(path.join(root,'mobile/src/lib/listing-public-answers.ts'),'utf8'),screen=fs.readFileSync(path.join(root,'mobile/src/components/MarketplaceScreens.tsx'),'utf8');
const window={},document={readyState:'loading',addEventListener(){}};
vm.runInNewContext(webSource,{window,document});
const web=window.AUSTA_LISTING_ATTRIBUTES,mod={exports:{}};
vm.runInNewContext(ts.transpile(mobileSource,{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}),{exports:mod.exports,module:mod});
const mobile=mod.exports;
const normalize=x=>JSON.parse(JSON.stringify(x));
for(const [type,allQuestions] of Object.entries(web.catalog))test(type+' WEB/MOBILE public answers retain exact labels and values in both directions',()=>{
 const questions=allQuestions.filter(f=>!['order_type','official','insurance_present','inspection_present','insurance'].includes(f[0]));
 assert.deepEqual(normalize(mobile.publicQuestions(type)),normalize(questions));
 const values={description:'Real description'};
 for(const f of questions)values['v429_'+f[0]]=f[2]==='number'?'12':f[2]==='date'?'2026-12-15':f[2]==='select'?f[3][0]:'Real answer';
 const mobileSaved=mobile.preparePublicAnswers(type,values),provider=['dealer','service','usta'].includes(type),webField=provider?'about':'description';
 const webSaved=web.prepare(type,{...values,[webField]:'Real description'});
 assert.equal(mobileSaved.description,webSaved[webField]);
 assert.equal(mobile.publicAnswerRows(type,webSaved[webField]).length,questions.length);
 assert.equal(mobile.hydratePublicAnswers(type,webSaved[webField]).description,'Real description');
 const hydrated=mobile.hydratePublicAnswers(type,mobileSaved.description);
 for(const f of questions)assert.equal(hydrated['v429_'+f[0]],values['v429_'+f[0]]);
 assert.equal(mobile.preparePublicAnswers(type,hydrated).description,mobileSaved.description);
 for(const f of questions)hydrated['v429_'+f[0]]='';
 assert.equal(mobile.preparePublicAnswers(type,hydrated).description,'Real description');
 assert.equal(mobile.publicAnswerRows(type,'Old text').length,0);
});
test('invalid values fail before saving; absent/malformed legacy fields are not invented or removed',()=>{
 for(const value of ['-1','1e900','NaN','1\nPrivate: secret'])assert.throws(()=>mobile.preparePublicAnswers('moto',{description:'Existing',v429_engine_cc:value}));
 assert.throws(()=>mobile.preparePublicAnswers('moto',{description:'Existing',v429_fuel:'invalid'}));
 const old='Old\n\nA-USTA xüsusiyyətləri (v1):\nPrivate: secret';assert.equal(mobile.parsePublicAnswers('moto',old).text,old);
 assert.equal(mobile.preparePublicAnswers('moto',{description:old}).description,old);
});
test('mobile integration renders the same form questions, restores either source and persists on each save route',()=>{
 assert.match(screen,/publicQuestions\(key\)\.map/);
 assert.match(screen,/hydratePublicAnswers\(draftCategory,/);
 assert.match(screen,/hydratePublicAnswers\(key,/);
 assert.equal((screen.match(/parentPayload\(category,preparePublicAnswers\(key,values\),/g)||[]).length,3);
 assert.match(screen,/publicAnswerRows\(item\._category,answerText\)/);
 assert.match(screen,/answerRows\.map\(\(\[label,value\]\)/);
});

test('V4.56 invalid insurance expiry is rejected in mobile and web',()=>{for(const adapter of [mobile,web]){const prepare=adapter.preparePublicAnswers||adapter.prepare;assert.throws(()=>prepare('cars',{description:'Real',v429_insurance_expires:'2026-02-30'}));}});

test('legacy insurance/inspection yes-no answers are not disclosed as public rows or newly persisted',()=>{
 const legacy='Old text\n\nA-USTA xüsusiyyətləri (v1):\nSığorta mövcuddur: Bəli\nTexniki baxış mövcuddur: Xeyr';
 assert.deepEqual(normalize(mobile.publicAnswerRows('cars',legacy)),[]);
 const input={description:'Old',v429_insurance_present:'Bəli',v429_inspection_present:'Xeyr',v429_insurance_expires:'2027-01-01'};
 const result=web.prepare('cars',input).description;
 assert.equal(mobile.preparePublicAnswers('cars',input).description,result);
 assert.doesNotMatch(result,/mövcuddur/);
 assert.match(result,/2027-01-01/);
});
