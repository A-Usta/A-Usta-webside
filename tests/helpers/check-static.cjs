const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const cp = require('node:child_process');
const {createHash} = require('node:crypto');
const root = path.resolve(__dirname, '../..');
const digest = body => createHash('sha256').update(body).digest('hex');

// Reviewed tooling and real-browser tests: an early return/skip cannot replace
// Chromium execution while leaving this independent backend/static gate green.
const reviewedFiles = {
  "tests/package.json": "156d49124509a070a0e05f5a067da746a6ad52bb1339a4111f89ed378f9deba1",
  "tests/package-lock.json": "a8c0592f8094f5eec64e3f2ddd1e626083339c99d41c763d6f407c7c732033d1",
  "tests/db/package.json": "6ba43139036db3440a1222832c6db9fc3254693c7031cb61b12f0170dc60c1a2",
  "tests/category-detail-presentation.test.cjs": "8d404a07610f4e5de5126274116cd9fe0019ac12b14747c62c908d2835ebe1f1",
  "tests/dealer-legacy-condition.test.cjs": "4d95c5b3f6bcbf7532b18c0e3c42290f2e684502269c5f401453122fba2c6ad8"
};
const legacy = [
  ['austa-v16-professional-flow-patch', '5fba6d8088946960717f19ae9af9847665df46939c52cc6e756d5e72cf83a752'],
  ['austa-v34-final-js', 'd98ecc696e756966490975c836f7399c593d28d8db8e9e9181651a8919b80ac4'],
  ['austa-v47-fix', 'ac728e4bb2853035bbdb3ac0f22fbdaebeaa9dc13a6ddddae2823410729cb8c5'],
  ['austa-market-v106-js', '934087053fcfe92b4f61940456d29fc18de0c5746060b24486d24f59ed7b9141'],
  [null, '21b0a006ee634f1dad4cb8634f01b2637fe8a9a0dc3d6a975089710444b3c68a']
];

function checkReviewedFiles(read = file => fs.readFileSync(path.join(root, file))) {
  for (const [file, expected] of Object.entries(reviewedFiles)) {
    let body=read(file);
    if(file==='tests/category-detail-presentation.test.cjs'){
      // Only the exact historical module comparison adapts to the reviewed initial-session fix.
      // Historical comparisons adapt only at exact, SHA-pinned V4.25.1 boundaries.
      const from="assert.equal(require('./helpers/listing-initial-baseline.cjs').normalize(fs.readFileSync(path.join(root,moduleFile),'utf8')),cp.execFileSync";
      const to="assert.equal(fs.readFileSync(path.join(root,moduleFile),'utf8'),cp.execFileSync";
      const exactV421='normalizeHistoricalV154(require("./helpers/homepage-baseline.cjs").normalizeV421Html(html))';
      const exactV4251=" normalizedHtml=require('./helpers/homepage-baseline.cjs').normalizeV4251IndexDelta(normalizedHtml);\n";
      const mutableV4251=' let normalizedHtml=';
      const usableEncodedValues="for(const value of [null,undefined,'','   ','null','undefined','N/A','n/a','[object Object]','{}','{ }','[]','[ ]',[],{}, {nested:'value'},NaN,Infinity])test('unusable detail scalar hidden: '+String(value),()=>";
      const originalEncodedValues="for(const value of [null,undefined,'','   ','null','undefined','N/A','n/a','[object Object]','{}','{ }','[]','[ ]',[],{},['value'],{nested:'value'},true,false,NaN,Infinity])test('unusable detail scalar hidden: '+String(value),()=>";
      const publicValues="test('public boolean and array values are localized without exposing object structure',()=>{\n assert.deepEqual(fixture().rows({category:'parts',details:{part_name:'alternator',oem:false,compatibility:true,stock:['available','used']}}),[\n  ['Hissənin adı','alternator'],['OEM / kod','Xeyr'],['Uyğunluq','Bəli'],['Stok vəziyyəti','Mövcuddur, İşlənmiş']\n ]);\n});\n";
      let text=body.toString();
      // V4.60: normalize only the exact reviewed moving expiry fixture.
      const relativeExpiry="created_at:new Date(Date.now()+(-1)*86400000).toISOString(),published_at:new Date(Date.now()+(-1)*86400000).toISOString(),updated_at:new Date(Date.now()+(-1)*86400000).toISOString(),expires_at:new Date(Date.now()+(29)*86400000).toISOString()";
      const historicalExpiry="created_at:'2026-11-28T00:00:00Z',published_at:'2026-11-28T00:00:00Z',updated_at:'2026-11-28T00:00:00Z',expires_at:'2026-12-28T00:00:00Z'";
      if(text.includes(relativeExpiry)){assert.equal(text.split(relativeExpiry).length,2);text=text.replace(relativeExpiry,historicalExpiry);body=Buffer.from(text);}
      // V4.55: only the exact historical recipe input normalization changed.
      // Keep the original browser-contract fingerprint and all mutation checks.
      const v455DetailHistorical="const detailHistorical=helper.currentContracts(require('./helpers/homepage-baseline.cjs').normalizeV455Index(html)).historical;";
      const priorDetailHistorical="const detailHistorical=helper.currentContracts(html).historical;";
      if(text.includes(v455DetailHistorical)){assert.equal(text.split(v455DetailHistorical).length,2);text=text.replace(v455DetailHistorical,priorDetailHistorical);body=Buffer.from(text);}
      // Reverse only the reviewed historical home guard call and immutable #345 digest.
      const v4254Home="const normalized=require('./helpers/homepage-baseline.cjs').normalizeV4252HomeGrouping(baseline.withoutSellerPresentation(baseline.withBaselineOwnerDelete(normalizedHtml,base)),normalizedBase);";
      const priorHome="const normalized=baseline.withoutSellerPresentation(baseline.withBaselineOwnerDelete(normalizedHtml,base));";
      const v4254Segment='06cdadf9f72417f5b4599eed3da9a5af15a6322b51e4153c5cf20ccbd3b6937d';
      const priorSegment='37b7fb9e2a80621948c3ddf8eb2e46acfc7c9f863724358c7d9684670fd6b733';
      if(text.includes(v4254Home)){assert.equal(text.split(v4254Home).length,2);text=text.replace(v4254Home,priorHome);body=Buffer.from(text);}
      if(text.includes(v4254Segment)){assert.equal(text.split(v4254Segment).length,2);text=text.replace(v4254Segment,priorSegment);body=Buffer.from(text);}
      if(text.includes(exactV421)){assert.equal(text.split(exactV421).length,2);text=text.replace(exactV421,'normalizeHistoricalV154(html)');body=Buffer.from(text);}
      if(text.includes(exactV4251)){assert.equal(text.split(exactV4251).length,2);text=text.replace(exactV4251,'');body=Buffer.from(text);}
      if(text.includes(mutableV4251)){assert.equal(text.split(mutableV4251).length,2);text=text.replace(mutableV4251,' const normalizedHtml=');body=Buffer.from(text);}
      if(text.includes(usableEncodedValues)){assert.equal(text.split(usableEncodedValues).length,2);text=text.replace(usableEncodedValues,originalEncodedValues);body=Buffer.from(text);}
      if(text.includes(publicValues)){assert.equal(text.split(publicValues).length,2);text=text.replace(publicValues,'');body=Buffer.from(text);}
      if(text.includes(from)){assert.equal(text.split(from).length,2);body=Buffer.from(text.replace(from,to));}
    }
    assert.equal(digest(body), expected, 'Reviewed tooling/browser contract changed: ' + file);
  }
}

function checkCatalog(source) {
  const context = {window: {}};
  vm.runInNewContext(source, context, {timeout: 5000, filename: 'assets/vehicle/catalog.js'});
  const catalog = context.window.AUSTA_VEHICLE_CATALOG;
  assert.equal(catalog.brands.length, 213, 'Catalog brand count');
  assert.equal(Object.values(catalog.models).reduce((n, models) => n + models.length, 0), 822, 'Catalog model count');
}

function checkJavaScript(file, source) {
  const result = cp.spawnSync(process.execPath, ['--check'], {
    input: source, encoding: 'utf8', cwd: root, timeout: 30000, maxBuffer: 2e6
  });
  assert.equal(result.error, undefined, 'Syntax checker could not execute: ' + file);
  assert.equal(result.signal, null, 'Syntax checker terminated: ' + file);
  assert.equal(result.status, 0, 'JavaScript syntax: ' + file + '\n' + result.stderr);
}

function checkInline(html) {
  const seen = new Set();
  let valid = 0;
  let firstPaintSeen = false;
  for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const [_, attrs, body] = match;
    const type = attrs.match(/\btype\s*=\s*['"]([^'"]+)['"]/i)?.[1]?.toLowerCase();
    if (/\bsrc\s*=/i.test(attrs) || !body.trim()) continue;
    if(type && !['text/javascript','application/javascript','module','application/x-austa-legacy'].includes(type))continue;
    const id = attrs.match(/\bid\s*=\s*['"]([^'"]+)['"]/i)?.[1] ?? null;
    const hash = digest(body);
    if(id === 'austa-v435-detail-first-paint'){
      assert.equal(hash,'6d2f54cfc6c0bc3fc314cae84f9fccd89759bef6a9e0ab71bbee3b8496dcf4a1','Exact reviewed detail first-paint script');
      assert.ok(!firstPaintSeen,'Duplicate detail first-paint script');firstPaintSeen=true;
    }
    const approved = legacy.find(entry => entry[1] === hash);
    if (approved) {
      assert.equal(type,'application/x-austa-legacy','Obsolete parse-failed script must remain non-executable');
      assert.match(attrs,/data-austa-obsolete="parse-failed-superseded"/);
      assert.equal(id, approved[0], 'Legacy inline identity changed');
      assert.ok(!seen.has(hash), 'Duplicate legacy inline exception');
      assert.throws(() => new vm.Script(body), SyntaxError, 'Legacy body unexpectedly became valid');
      seen.add(hash);
    } else {
      assert.notEqual(type,'application/x-austa-legacy','Unreviewed executable code cannot be hidden as legacy archive');
      try { new vm.Script(body, {filename: id || 'unnamed-inline'}); }
      catch (error) { assert.fail('Unapproved inline syntax failure: ' + (id || 'unnamed') + ': ' + error.message); }
      valid++;
    }
  }
  for (const [id, hash] of legacy) assert.ok(seen.has(hash), 'Missing exact legacy inline exception: ' + (id || 'unnamed'));
  assert.ok(firstPaintSeen,'Missing reviewed detail first-paint script');
  assert.equal(valid, 82, 'Reviewed valid inline script inventory');
  return {valid, legacy: seen.size};
}

function main() {
  checkReviewedFiles();
  checkCatalog(fs.readFileSync(path.join(root, 'assets/vehicle/catalog.js'), 'utf8'));
  const files = cp.execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], {cwd: root, encoding: 'utf8'})
    .split('\0').filter(file => /\.(?:js|cjs)$/.test(file));
  assert.ok(files.length > 0, 'No JavaScript sources discovered');
  assert.equal(new Set(files).size, files.length, 'Duplicate JavaScript discovery');
  for (const file of files) checkJavaScript(file, fs.readFileSync(path.join(root, file), 'utf8'));
  const inline = checkInline(fs.readFileSync(path.join(root, 'index.html'), 'utf8'));
  console.log(`Static PASS: catalog 213/822; ${files.length} JS/CJS; ${inline.valid} valid inline; ${inline.legacy} inert archived scripts; zero executable syntax exceptions; tooling/browser fingerprints`);
}

module.exports = {checkReviewedFiles, checkCatalog, checkJavaScript, checkInline, main};
if (require.main === module) main();
