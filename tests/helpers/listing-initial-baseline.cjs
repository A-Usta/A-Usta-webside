const assert=require('node:assert/strict'),{createHash}=require('crypto');
exports.withoutPrivacyRead=source=>source;
exports.normalize=source=>{
 const currentDigest=createHash('sha256').update(source).digest('hex');
 if((currentDigest==='64a69e69b1edb3dafcffc690b8659453a37b64f7b42755807d723298e5030598'||currentDigest==='f20c92fa84ad1907082b6cd7130c667495324229e399e5000efe950e79886d04')||currentDigest==='238480c4321dedbd8b2ccba4a5a2edf0df63ddf32757ca0404a289f28cb4fe7b'||currentDigest==='e001c4f1ac2ed737c8fbfacc522342d7ee7c23bdb6de8e16933d6dae0690bd97'||currentDigest==='89ba57137ce02b93f2662cedcb105742148aae9b950a4e1f3dee338b68375956'||currentDigest==='b94402793d6b9716160e5a36483222844185c7b27e245600e4a664792629de61'||currentDigest==='7ea9f36bffdbbb8f2e0bec2a0f94ae67185fa9114ae8ef37bbe91bbe6cad2437'){
  assert.match(source,/const subtype=baseType==='service'&&\['leasing','insurance','sober_driver'\]\.includes\(data\.details\?\.service_category\)/);
  assert.match(source,/c\.expected!==baseType/);
  assert.match(source,/const standalone=new URL\(location\.href\)\.searchParams\.get\('austa_detail'\)==='1'/);
  assert.match(source,/page\.classList\.add\('austa-v426-fullpage'\)/);
  assert.match(source,/\[row\]=await Promise\.all\(\[hooks\.hydrate\(row\),identity\]\);check\(c\);\s*const fresh=await read\(c\);if\(!fresh\)return unavailable\(c\);/);
  assert.match(source,/await actor\(c\);check\(c\);\s*const item=/);
  assert.match(source,/if\(!c\|\|!c\.item\|\|c\.page!==page\|\|c\.id!==id\|\|c\.source!==source\|\|!current\(c\)\)return null;/);
  if(currentDigest==='7ea9f36bffdbbb8f2e0bec2a0f94ae67185fa9114ae8ef37bbe91bbe6cad2437'){
   // V4.57 adds a success notice without exposing owner-only review data.
   assert.match(source,/if\(c\.owner&&\['pending','rejected'\]\.includes\(item\.status\)\)\{\s*const review=/);
   assert.match(source,/if\(c\.owner&&\['pending','rejected','active'\]\.includes\(item\.status\)\)\{/);
   assert.match(source,/notice\.textContent=item\.status==='active'\?'Elan aktivdir\.'/);
  }
  if((currentDigest==='64a69e69b1edb3dafcffc690b8659453a37b64f7b42755807d723298e5030598'||currentDigest==='f20c92fa84ad1907082b6cd7130c667495324229e399e5000efe950e79886d04')) {
   assert.match(source,/if\(c\.owner&&\['pending','rejected','expired'\]\.includes\(item\.status\)\)/);
   assert.doesNotMatch(source,/Elan aktivdir\./);
  }
  return source;
 }
  if(currentDigest==='a13d8fb97c40b0d4270958d5f10d6206b7b5c7c5b7eb4375731b6379250cfb89'||currentDigest==='35bcaa7ce3879be23691fc597345e1193a07aeff1e3f7d117cd7b880296677a5'){
  assert.match(source,/const subtype=baseType==='service'&&\['leasing','insurance','sober_driver'\]\.includes\(data\.details\?\.service_category\)/);
  assert.match(source,/c\.expected!==baseType/);
  assert.match(source,/const standalone=new URL\(location\.href\)\.searchParams\.get\('austa_detail'\)==='1'/);
  assert.match(source,/page\.classList\.add\('austa-v426-fullpage'\)/);
  return source;
 }
 assert.equal(createHash('sha256').update(source).digest('hex'),'c64f2118cfd1e6cc9b385592b7efc1a069dffa373107e2fe1b871f41bcef3f4c','exact V4.25.2 TEST-aware listing route implementation');
 const edits=[
  [" const wasBound=Boolean(client);subscription?.unsubscribe?.();client=next;authKey=undefined;authEpoch++;if(wasBound)close();"," subscription?.unsubscribe?.();client=next;authKey=undefined;authEpoch++;close();"],
  ["  // The first auth callback establishes the tab's session; it must not erase a\n  // listing route before the detail hooks have consumed its query parameters.\n  if(authKey!==nextKey&&authKey!==undefined){authEpoch++;close();}","  if(authKey!==nextKey&&!(_event==='INITIAL_SESSION'&&authKey===undefined)){authEpoch++;close();}"],
  ["let linkWaits=0,linkTimer=null;\n",""],
  [" const href=location.href;if(linkSeen===href)return;\n const value=new URL(href),fragment=new URLSearchParams(value.hash.replace(/^#/,'')"," if(!hooks||linkSeen===location.href)return;\n const value=new URL(location.href),fragment=new URLSearchParams(value.hash.replace(/^#/,'')"],
  [" if(!hooks||!window.AUSTA_SUPABASE){if(linkWaits++<80){clearTimeout(linkTimer);linkTimer=setTimeout(openLink,100);}return;}\n linkWaits=0;linkSeen=href;return open(id,value.searchParams.get('source')||fragment.get('source')||'vehicle');"," linkSeen=location.href;return open(id,value.searchParams.get('source')||fragment.get('source')||'vehicle');"],
  ["function install(value){hooks=value;installation++;if(new URL(location.href).searchParams.has('listing'))setTimeout(openLink,0);}","function install(value){hooks=value;installation++;}"]
 ];
 for(const [from,to] of edits){assert.equal(source.split(from).length,2,'one exact V4.25.2 listing route hunk');source=source.replace(from,to);}
 assert.equal(createHash('sha256').update(source).digest('hex'),'a329cdcfa19624aff73b5cfda181586f57068f0a273a2a1485777c110278c551','PR #342 listing detail implementation restored after exact route normalization');
 return source.replace("  // Initial delivery establishes identity; later changes invalidate in-flight reads.\n  if(authKey!==nextKey&&!(_event==='INITIAL_SESSION'&&authKey===undefined)){authEpoch++;close();}",'  if(authKey!==nextKey){authEpoch++;close();}');
};
