/* V4.24.6 · admin-only WhatsApp customer-support inbox. */
(function(){
'use strict';
const STATUS={open:'Açıq',in_progress:'Baxılır',resolved:'Həll edilib'};
const CATEGORY={listing_help:'Elan köməyi',technical_issue:'Texniki problem',suggestion:'Təklif',complaint:'Şikayət',positive_feedback:'Müsbət rəy',negative_feedback:'Mənfi rəy',general:'Ümumi dəstək'};
const escText=value=>String(value??'');
function style(){if(document.getElementById('austa-wa-admin-style'))return;const s=document.createElement('style');s.id='austa-wa-admin-style';s.textContent=`
#austa-wa-support{display:grid;grid-template-columns:minmax(260px,340px) minmax(0,1fr);gap:16px;min-height:520px;color:#202124}
#austa-wa-support *{box-sizing:border-box}#austa-wa-support .wa-panel{background:#fff;border:1px solid #e1e4e8;border-radius:13px;min-width:0;overflow:hidden}
#austa-wa-support .wa-list{display:grid;grid-template-rows:auto auto auto minmax(0,1fr);min-height:520px}
#austa-wa-support .wa-top{padding:16px;border-bottom:1px solid #eceef1}#austa-wa-support h2,#austa-wa-support h3{margin:0;font-size:19px}#austa-wa-support .wa-sub{margin:5px 0 0;color:#626a73;font-size:12px;line-height:1.5}
#austa-wa-support input,#austa-wa-support select,#austa-wa-support textarea,#austa-wa-support button{font:inherit}#austa-wa-support input,#austa-wa-support select,#austa-wa-support textarea{min-height:40px;padding:9px 10px;border:1px solid #cbd0d6;border-radius:8px;background:#fff;color:#222;max-width:100%}
#austa-wa-support .wa-filters{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:12px;border-bottom:1px solid #eceef1}#austa-wa-support .wa-filters input{grid-column:1/-1}
#austa-wa-support .wa-items{overflow:auto;max-height:640px}#austa-wa-support .wa-item{width:100%;display:grid;gap:5px;text-align:left;padding:13px 14px;border:0;border-bottom:1px solid #eceef1;background:#fff;cursor:pointer;color:#24272b}#austa-wa-support .wa-item:hover,#austa-wa-support .wa-item[aria-current=true]{background:#fff4f4}#austa-wa-support .wa-item-head{display:flex;justify-content:space-between;gap:8px;font-weight:700}#austa-wa-support .wa-item small{color:#707780}#austa-wa-support .wa-item-preview{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#515861;font-size:12px}
#austa-wa-support .wa-thread{display:grid;grid-template-rows:auto minmax(0,1fr) auto;min-height:520px}#austa-wa-support .wa-thread-head{display:flex;justify-content:space-between;align-items:flex-start;gap:10