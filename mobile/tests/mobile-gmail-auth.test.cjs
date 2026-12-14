const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const ts=require('typescript');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'src/lib/gmail-auth.ts'),'utf8');
const emitted=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const box={exports:{}};
vm.runInNewContext(emitted,{exports:box.exports,module:{exports:box.exports}});

test('signup helper accepts normalized addresses across valid email domains',()=>{
  const normalize=box.exports.normalizeEmailForSignup;
  assert.equal(normalize('  Name+tag@GMAIL.com '),'name+tag@gmail.com');
  assert.equal(normalize('name@example.com'),'name@example.com');
  assert.equal(normalize('name@outlook.com'),'name@outlook.com');
  assert.equal(normalize('person@@example.com'),null);
  assert.equal(normalize('not an email@gmail.com'),null);
  assert.equal(normalize('name@gmail..com'),null);
  assert.equal(normalize(''),null);
});

test('all mobile email signup surfaces use common email policy; OAuth callback accepts only app callback URI',()=>{
  for(const file of ['src/components/AccountScreens.tsx','src/components/ServiceScreens.tsx','src/components/MarketplaceScreens.tsx','src/components/ChargingScreen.tsx']){
    const text=fs.readFileSync(path.join(root,file),'utf8');
    assert.match(text,/normalizeEmailForSignup/,`${file} gates signup`);
  }
  const callback=fs.readFileSync(path.join(root,'src/app/_layout.tsx'),'utf8');
  assert.match(callback,/callback\.protocol !== 'austa:'/);
  assert.match(callback,/callback\.hostname !== 'auth'/);
  assert.match(callback,/exchangeCodeForSession\(code\)/);
});
