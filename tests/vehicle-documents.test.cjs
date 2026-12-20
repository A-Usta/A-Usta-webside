const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const window={};vm.runInNewContext(read('assets/account/maintenance-reminders.js'),{window});vm.runInNewContext(read('assets/account/vehicle-documents.js'),{window,Uint8Array});
const api=window.AUSTA_VEHICLE_DOCUMENTS;
test('independent menu and same private database on WEB and MOBILE',()=>{
 const web=read('assets/account/personal-account.js'),mobile=read('mobile/src/components/AccountScreens.tsx'),component=read('mobile/src/components/VehicleDocuments.tsx');
 assert.match(web,/\['documents','Sığorta və sənədlər'\]/);assert.match(web,/data-pa-host="documents"/);assert.match(mobile,/title="Sığorta və sənədlər"/);assert.match(mobile,/page==='documents'&&sb&&<VehicleDocuments/);
 for(const src of [read('assets/account/vehicle-documents.js'),component]){assert.match(src,/vehicle_document_records/);assert.match(src,/vehicle_document_attachments/);assert.match(src,/vehicle-document-evidence/);assert.doesNotMatch(src,/vehicle_service_records|vehicle-service-evidence|getPublicUrl|localStorage/);assert.match(src,/upsert:false/);assert.match(src,/cache:'no-store'/);}
});
test('document category alone is sufficient; optional dates are validated',()=>{
 const blank=api.normalize({category:'registration'});assert.equal(blank.title,'');assert.equal(blank.issuer,'');assert.equal(blank.issued_on,null);assert.equal(blank.expires_on,null);
 assert.throws(()=>api.normalize({category:'unsupported'}),/növünü/);assert.throws(()=>api.normalize({category:'casco',issued_on:'2026-02-30'}),/Tarixi/);assert.throws(()=>api.normalize({category:'casco',issued_on:'2026-12-01',expires_on:'2026-11-01'}),/tarixini/);
 assert.equal(api.normalize({category:'mandatory_insurance',expires_on:'2027-01-01'}).expires_on,'2027-01-01');
});
test('WEB accepts real PDF and JPEG signatures, rejects truncated PDF, fake MIME and oversized files',async()=>{
 const pdf=new File(['%PDF-1.7\n%%EOF'],'test.pdf',{type:'application/pdf'});assert.equal((await api.validate(pdf)).mime_type,'application/pdf');
 const jpg=new File([Uint8Array.from([255,216,255,0])],'test.jpg',{type:'image/jpeg'});assert.equal((await api.validate(jpg)).mime_type,'image/jpeg');
 await assert.rejects(api.validate(new File(['%PDF-1.7'],'bad.pdf',{type:'application/pdf'})),/məzmunu/);
 await assert.rejects(api.validate(new File(['<script>'],'bad.jpg',{type:'image/jpeg'})),/məzmunu/);
 await assert.rejects(api.validate(new File([new Uint8Array(10485761)],'big.pdf',{type:'application/pdf'})),/10 MB/);
});
