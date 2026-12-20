const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const web=file=>{
 const context={window:{},document:{createElement(){return {};},head:{append(){}}}};
 vm.runInNewContext(read(file).replace(/\}\)\(\);\s*$/,'window.formatError=cabinetError;})();'),context);
 return context.window.formatError;
};
const formatters=[
 ['WEB business',web('assets/marketplace/business-cabinet.js')],
 ['WEB professional',web('assets/account/provider-cabinet.js')],
 ['MOBILE',require('../mobile/src/lib/cabinet-errors.ts').cabinetError]
];
for(const [name,format] of formatters)test(name+' translates contract errors and never exposes unknown technical text',()=>{
 assert.equal(format({code:'PGRST202',message:'Could not find function public.secret_name'}),'Bölmə müvəqqəti əlçatan deyil. Bir az sonra yenidən yoxlayın.');
 assert.equal(format({code:'23505',message:'An open application already exists for this sector'}),'Bu fəaliyyət sahəsi üzrə açıq müraciətiniz var. Mövcud kabinetə daxil olun.');
 assert.equal(format({code:'40001',message:'Application already submitted or approved'}),'Müraciət artıq göndərilib və ya təsdiqlənib. Statusu yeniləyin.');
 assert.equal(format({code:'22023',message:'Invalid provider registration or missing private document'}),'Qeydiyyat məlumatlarını və şəxsiyyət sənədini yoxlayın.');
 assert.equal(format({code:'42501',message:'permission denied for table private_data'}),'Bu əməliyyata hesabınız üçün icazə verilmir. Dəstəyə müraciət edin.');
 assert.equal(format({code:'PGRST301'}),'Sessiya bitib. Hesabınıza yenidən daxil olun.');
 assert.equal(format(new Error('Şəkil faylının məzmunu uyğun deyil.')),'Şəkil faylının məzmunu uyğun deyil.');
 for(const error of [null,undefined,new Error('Failed to fetch'),{message:'constructor'},{message:'<script>secret</script>'}])assert.equal(format(error,'Məlumatlar yüklənmədi.'),'Məlumatlar yüklənmədi.');
});
test('Cabinets use the localized formatter for caught operations',()=>{
 assert.match(read('assets/marketplace/business-cabinet.js'),/catch\(e\)\{status\(cabinetError\(e\)\)/);
 assert.match(read('assets/account/provider-cabinet.js'),/catch\(e\)\{message\(cabinetError\(e,/);
 for(const file of ['mobile/src/components/BusinessCabinet.tsx','mobile/src/components/ProfessionalCabinet.tsx']){
  const s=read(file);assert.match(s,/import \{cabinetError\}/);assert.doesNotMatch(s,/setError\((?:\(e as Error\)|e)\.message|setError\(e instanceof Error\?e\.message/);
 }
});
