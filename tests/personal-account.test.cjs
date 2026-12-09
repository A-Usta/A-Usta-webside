const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{createHash}=require('node:crypto');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'assets/account/personal-account.js'),'utf8');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
function fixture(){
 const name={},email={},entry={},avatar={dataset:{},replaceChildren(){},append(){}};
 const elements={'[data-pa-name]':name,'[data-pa-email]':email,'[data-pa-avatar]':avatar};
 const document={getElementById:id=>id==='austaAccountModal'?({querySelector:s=>elements[s],querySelectorAll:()=>[entry]}):null,querySelector:()=>null,createElement:()=>({})};
 const window={AUSTA_MY_VEHICLES:{shell:()=>'<div data-my-vehicles></div>',mount(){}}},timers=[];const context={window,document,URL,setTimeout:fn=>timers.push(fn)};
 vm.runInNewContext(source,context);return {window,document,timers,name,email,entry,api:window.AUSTA_PERSONAL_ACCOUNT};
}
test('role normalization handles server roles and rejects unknown/prototype keys',()=>{
 const {api}=fixture();for(const [input,expected] of Object.entries({customer:'customer',provider:'provider',mechanic:'mechanic',shop:'mechanic',tow:'mechanic',cargo:'mechanic',store:'store',partner:'partner',admin:'admin',unknown:'customer',__proto__:'customer',constructor:'customer',toString:'customer'}))assert.equal(api.normalizeRole(input),expected);
 assert.equal(api.normalizeRole('__proto__'),'customer');assert.equal(api.normalizeRole(null),'customer');
});
test('Account dashboard keeps four primary tabs and all existing modules in the compact Other menu',()=>{
 const {api}=fixture();const expected=['orders','vehicles','reminders','charging-reservations','rental-reservations','favorites','messages','ratings','registration','kyc','business','wallet','notifications','whatsapp-admin','security','app-settings'];
 assert.deepEqual([...api.items].map(([id])=>id),expected);
 assert.match(source,/const accountCategories=\[\['cars','Avtomobillər'\],[\s\S]*?\['sober_driver','Ayıq sürücü'\]\]/);assert.match(source,/accountCategoryNav\.append\(button\)/);assert.match(source,/window\.AUSTA_V151_MARKETPLACE\?\.openCategory\?\.\(key\)/);assert.match(source,/previousHelpLabel/);
 assert.match(source,/if\(window\.AUSTA_SELLER_MESSAGING\?\.mountInbox\)window\.AUSTA_SELLER_MESSAGING\.mountInbox\(host\)/);const messageHandler=source.split('function bi