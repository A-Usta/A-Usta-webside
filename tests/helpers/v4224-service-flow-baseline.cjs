const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const cp=require('node:child_process');
const root=require('node:path').resolve(__dirname,'../..');
const predecessor='fd030b52b81a280ca1f66203d731713215eeb5fd';
const reviewedScripts={
  'austa-v55-protected-service-forms':'d77bfc9db4a2a95295f3b207c812ae0c3ce18c4b2c27b869d5f811a9bf69bbe0',
  'austa-v16-professional-flow-final':'742a336f929e9af45fe4bfc80ac3252ef0776fa3f9071fac264109380ebccb10',
  'austa-all-in-one-flow':'c7ab2dcb227495deac8d689a52a887a131acfd372d5043b0d93898ae18a5b84d',
  'austa-real-provider-service-flow':'4fc1d2ef2a113f27656942d6fbeb26da1fd06150c2ea2258d5a660daf606076d',
  'austa-real-customer-service-orders':'821dcb172c30ee5a7dd3d451d3714e606395944b1eae5e615acd6f2ed340a16e'
};
// V4.36 adds exactly the live-map entry button to each order screen. Keep
// both immutable V4.22.4 hashes and admit only the two reviewed V4.36 blocks.
const reviewedV436Scripts=Object.freeze({
  'austa-real-provider-service-flow':'2794e43edcc5b033c40799559bda4f9914056d15e9f2dd9c7bcef497ee615f57',
  'austa-real-customer-service-orders':'0eba8b572a463d4be738a8d25f9e1203a5a6853f00d164ce74d7da2497efa567'
});
const reviewedV450Scripts=Object.freeze({'austa-v55-protected-service-forms':'59f472bbbad6ae4c2e223baf067f56da81e57d2550adff2939ac58cd8bc31eda'});
const isReviewedScript=(scriptId,hash,expected)=>hash===expected||
  (Object.hasOwn(reviewedV436Scripts,scriptId)&&hash===reviewedV436Scripts[scriptId])||
  (Object.hasOwn(reviewedV450Scripts,scriptId)&&hash===reviewedV450Scripts[scriptId]);
exports.normalizeReviewedServiceUi=source=>{
  source=require("./homepage-baseline.cjs").normalizeV453PaymentUi(source);
  const baseline=cp.execFileSync('git',['show',`${predecessor}:index.html`],{cwd:root,encoding:'utf8',maxBuffer:6e6});
  for(const [scriptId,expected] of Object.entries(reviewedScripts)){
    const tag=`<script id="${scriptId}">`,currentStart=source.indexOf(tag),baseStart=baseline.indexOf(tag);
    assert.ok(currentStart>=0&&baseStart>=0,`reviewed service script ${scriptId}`);
    const currentEnd=source.indexOf('</script>',currentStart)+9,baseEnd=baseline.indexOf('</script>',baseStart)+9;
    const current=source.slice(currentStart,currentEnd),prior=baseline.slice(baseStart,baseEnd);
    const hash=createHash('sha256').update(current).digest('hex');
    assert.ok(isReviewedScript(scriptId,hash,expected),`exact reviewed ${scriptId} change: ${hash}`);
    source=source.replace(current,prior);
  }
  return source;
};
// Normalize only when all four inline blocks match reviewed V4.22.4 hashes;
// partial or unknown edits remain visible to historical contract checks.
exports.normalizeCurrentServiceUi=(source,{keepProtectedForms=false}={})=>{
  source=require("./homepage-baseline.cjs").normalizeV453PaymentUi(source);
  const baseline=cp.execFileSync('git',['show',`${predecessor}:index.html`],{cwd:root,encoding:'utf8',maxBuffer:6e6});
  const reviewed=Object.entries(reviewedScripts).filter(([scriptId])=>!keepProtectedForms||scriptId!=='austa-v55-protected-service-forms');
  const entries=reviewed.map(([scriptId,expected])=>{
    const tag=`<script id="${scriptId}">`,start=source.indexOf(tag);
    if(start<0)return {scriptId,expected,missing:true};
    const end=source.indexOf('</script>',start)+9,script=source.slice(start,end);
    return {scriptId,expected,script,hash:createHash('sha256').update(script).digest('hex')};
  });
  const matching=entries.filter(entry=>isReviewedScript(entry.scriptId,entry.hash,entry.expected)).length;
  if(matching===0)return source;
  for(const entry of entries.filter(entry=>isReviewedScript(entry.scriptId,entry.hash,entry.expected))){
    const start=baseline.indexOf(`<script id="${entry.scriptId}">`);
    assert(start>=0,`historical service script ${entry.scriptId}`);
    const end=baseline.indexOf('</script>',start)+9;
    source=source.replace(entry.script,baseline.slice(start,end));
  }
  return source;
};
