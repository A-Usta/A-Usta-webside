const assert=require('node:assert/strict'),{createHash}=require('node:crypto'),{execFileSync}=require('node:child_process');
const v473ControllerHash='9b5f3b1d5d175f221b152439fe9e410bcabc30c2fafdc89ac0f76e4d92e2b223';
const v416ControllerHash='9f2a795848c298eba5b9e5b70126e0e88b461fa33e2e1742225d6a9d16850c03';
const v473VehiclesHash='33f0c0ab98602465924b27f779501b16bee90c8cbe84c26943a95bf967858409';
const v472VehiclesHash='9f1b55f3ac57559cd072b1d6bbeee9a1856ef04b7d83e9c57fc8faaa78c85547';
exports.normalizeV473Vehicles=source=>{
 const hash=createHash('sha256').update(source).digest('hex');
 if(hash===v472VehiclesHash)return source;
 assert([v473VehiclesHash,'90b0e2ea04ad2c602dc804d0a9e18fd19b93eaf8c29e22b8c794a2a3c0483864'].includes(hash),'exact V4.7.3 or V4.20.1 reviewed service-history implementation');
 const baseline=execFileSync('git',['show','a744f85e84c1deeb5150a313904640a72698092a:assets/account/my-vehicles.js'],{encoding:'utf8'});
 assert.equal(createHash('sha256').update(baseline).digest('hex'),v472VehiclesHash,'pinned V4.7.2 vehicle history controller');
 return baseline;
};
function restoreV473AccountController(html){
 html=require("./homepage-baseline.cjs").normalizeV421Html(html);
 const tag='<script id="austa-v39-account-js">',start=html.indexOf(tag)+tag.length,end=html.indexOf('</script>',start);
 if(start<tag.length||end<start)return html;
 const current=html.slice(start,end),currentHash=createHash('sha256').update(current).digest('hex');
 if(currentHash===v416ControllerHash){
  const v416Base=execFileSync('git',['show','312f90453072fae0250076f9310d6ea827f3381c:index.html'],{encoding:'utf8',maxBuffer:10_000_000});
  const baseStart=v416Base.indexOf(tag)+tag.length,baseEnd=v416Base.indexOf('</script>',baseStart),base=v416Base.slice(baseStart,baseEnd);
  assert.equal(createHash('sha256').update(base).digest('hex'),v473ControllerHash,'pinned V4.15.2 Account controller baseline');
  html=html.slice(0,start)+base+html.slice(end);return restoreV473AccountController(html);
 }
 if(currentHash!==v473ControllerHash)return html;
 const baseline=execFileSync('git',['show','a744f85e84c1deeb5150a313904640a72698092a:index.html'],{encoding:'utf8',maxBuffer:10_000_000});
 const baseStart=baseline.indexOf(tag)+tag.length,baseEnd=baseline.indexOf('</script>',baseStart);assert(baseStart>=tag.length&&baseEnd>baseStart,'pinned V4.7.2 Account controller baseline exists');
 const base=baseline.slice(baseStart,baseEnd);assert.equal(createHash('sha256').update(base)