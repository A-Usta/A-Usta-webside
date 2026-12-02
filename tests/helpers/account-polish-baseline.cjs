const assert=require('node:assert/strict'),{createHash}=require('node:crypto'),{execFileSync}=require('node:child_process');
const v473ControllerHash='9b5f3b1d5d175f221b152439fe9e410bcabc30c2fafdc89ac0f76e4d92e2b223';
const v473VehiclesHash='33f0c0ab98602465924b27f779501b16bee90c8cbe84c26943a95bf967858409';
const v472VehiclesHash='9f1b55f3ac57559cd072b1d6bbeee9a1856ef04b7d83e9c57fc8faaa78c85547';
exports.normalizeV473Vehicles=source=>{
 const hash=createHash('sha256').update(source).digest('hex');
 if(hash===v472VehiclesHash)return source;
 assert.equal(hash,v473VehiclesHash,'exact V4.7.3 service-history confirmation implementation');
 const baseline=execFileSync('git',['show','a744f85e84c1deeb5150a313904640a72698092a:assets/account/my-vehicles.js'],{encoding:'utf8'});
 assert.equal(createHash('sha256').update(baseline).digest('hex'),v472VehiclesHash,'pinned V4.7.2 vehicle history controller');
 return baseline;
};
function restoreV473AccountController(html){
 const tag='<script id="austa-v39-account-js">',start=html.indexOf(tag)+tag.length,end=html.indexOf('</script>',start);
 if(start<tag.length||end<start)return html;
 const current=html.slice(start,end);if(createHash('sha256').update(current).digest('hex')!==v473ControllerHash)return html;
 const baseline=execFileSync('git',['show','a744f85e84c1deeb5150a313904640a72698092a:index.html'],{encoding:'utf8',maxBuffer:10_000_000});
 const baseStart=baseline.indexOf(tag)+tag.length,baseEnd=baseline.indexOf('</script>',baseStart);assert(baseStart>=tag.length&&baseEnd>baseStart,'pinned V4.7.2 Account controller baseline exists');
 const base=baseline.slice(baseStart,baseEnd);assert.equal(createHash('sha256').update(base).digest('hex'),'60915149c9c874675eb985bf2f3a61cd0a30ded03a6c66b04f2ce7bfb759659d','pinned V4.7.2 Account controller is exact');
 html=html.slice(0,start)+base+html.slice(end);
 const authImport='<script src="assets/account/web-auth.js?v=20261201-v473"></script>\n';if(html.includes(authImport)){assert.equal(html.split(authImport).length,2,'one exact V4.7.3 Auth asset import');html=html.replace(authImport,'');}
 return html;
}
const edits=[
  ["   else if(page==='settings') main.innerHTML=personal.securityPage();\n", ""],
  ["   if(page==='settings')void personal.bindSecurity(main);\n", ""],
  [
    "   bindPage(page,role);\n   personal.bindAuth();\n   window.AUSTA_SELLER_VERIFICATION?.mountAccount?.();\n   main.scrollTop=0;modal.scrollTop=0;shell.scrollTop=0;\n }\n function homePage(){return personal.dashboard();}\n function providerRegister(){return `<article class=\"austa-v39-card full\"><h4>🛠 Usta qeydiyyatı</h4><div class=\"austa-v39-form\"><label>Ad, soyad<input id=\"v39pName\" placeholder=\"Ad Soyad\"></label><label>Telefon<input id=\"v39pPhone\" placeholder=\"Telefon\"></label><label>Gmail<input id=\"v39pMail\" type=\"email\" placeholder=\"Gmail\"></label><label>Şəxsiyyət vəsiqəsi seriyası<input id=\"v39pId\" placeholder=\"Seriya\"></label><label>FIN<input id=\"v39pFin\" placeholder=\"FIN\"></label><label class=\"full\">Şəxsiyyət vəsiqəsinin şəkli<input id=\"v39pIdPhoto\" type=\"file\" accept=\"image/jpeg,image/png,image/webp\"><small style=\"color:#7f98a9\">Vəsiqənin ön tərəfinin aydın fotosu. Sənəd təhlükəsiz KYC yaddaşına yüklənir.</small></label><label>İş təcrübəsi<input id=\"v39pExp\" placeholder=\"Məsələn: 8 il\"></label><label>Sektor / xidmət sahəsi<input id=\"v39pSector\" placeholder=\"Mühərrik, elektrik, kuzov...\" ></label><label>Region / şəhər<input id=\"v39pRegion\" placeholder=\"Bakı, Gəncə və s.\"></label><label class=\"full\">İş ünvanı<input id=\"v39pAddr\" placeholder=\"Servis / iş məkanı\"></label></div><div class=\"austa-v39-actions\"><button class=\"austa-v39-btn primary\" data-action=\"provider-save\">Usta qeydiyyatını göndər</button></div><div class=\"austa-v39-note\">Müraciətiniz yoxlamaya göndərilir. Texniki yoxlama rəsmi təsdiq statusu vermir.</div></article>`}\n",
    