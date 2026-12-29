'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../assets/marketplace/listing-review-admin.js'),'utf8');

test('admin boot ignores incomplete auth clients without queue access or uncaught errors',()=>{
 let reads=0,observed=0;
 const window={AUSTA_SUPABASE:{auth:{getUser:async()=>{reads++;}},from(){reads++;},rpc(){reads++;}}};
 const document={readyState:'complete',body:{},getElementById(){return {};}};
 vm.runInNewContext(source,{window,document,MutationObserver:class{observe(){observed++;}},setTimeout(){throw Error('unexpected retry');}});
 assert.equal(observed,1);assert.equal(reads,0);assert.equal(typeof window.AUSTA_LISTING_REVIEW_ADMIN.clear,'function');
});
