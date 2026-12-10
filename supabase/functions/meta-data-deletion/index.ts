import { hashMetaDeletionConfirmationCode, verifyMetaDataDeletionSignedRequest } from '../_shared/meta-data-deletion.mjs';

const MAX_BODY_BYTES = 16 * 1024;
const response = (status: number, body: string, contentType = 'application/json; charset=utf-8') => new Response(body, {
  status,
  headers: { 'content-type':contentType, 'cache-control':'no-store', 'x-content-type-options':'nosniff', 'referrer-policy':'no-referrer' },
});
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]||char));

async function postForm(request: Request) {
  const size=Number(request.headers.get('content-length')||'0');
  if(size>MAX_BODY_BYTES)return null;
  const raw=await request.text().catch(()=> '');
  if(!raw||new TextEncoder().encode(raw).byteLength>MAX_BODY_BYTES)return null;
  return new URLSearchParams(raw);
}

async function rpc(name: string, data: Record<string,unknown>) {
  const base=(Deno.env.get('SUPABASE_URL')||'').replace(/\/$/,'');
  const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
  if(base!=='https://xnhxneziasqthkhhntkv.supabase.co'||!key)return null;
  return fetch(`${base}/rest/v1/rpc/${name}`,{
    method:'POST',headers:{apikey:key,authorization:`Bearer ${key}`,'content-type':'application/json','cache-control':'no-store'},
    body:JSON.stringify(data),signal:AbortSignal.timeout(10000),
  }).catch(()=>null);
}

function statusForm() {
  return `<!doctype html><html lang="az"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>A-USTA — məlumat sorğusunun statusu</title><style>body{font:16px/1.55 system-ui,sans-serif;color:#202124;background:#f6f6f6;margin:0;padding:24px}.card{max-width:620px;margin:8vh auto;background:#fff;border:1px solid #ddd;border-radius:14px;padding:28px}h1{font-size:1.5rem}label,input,button{display:block;width:100%;box-sizing:border-box;margin:10px 0}input,button{font:inherit;padding:12px;border:1px solid #aaa;border-radius:8px}button{background:#d90000;color:#fff;border:0;cursor:pointer}small{color:#555}</style><main class="card"><h1>Məlumat sorğusunun statusu</h1><p>Meta tətbiqindən gələn sorğunun təsdiq kodunu daxil edin. Kod yalnız statusu yoxlamaq üçün istifadə olunur.</p><form method="post"><label for="confirmation_code">Təsdiq kodu</label><input id="confirmation_code" name="confirmation_code" minlength="32" maxlength="32" pattern="[A-Fa-f0-9]{32}" autocomplete="off" required><button type="submit">Statusu yoxla</button></form><small>Bu səhifə sorğu statusunu göstərir; məlumatların silinməsi üçün ayrıca hüquqi və hesab uyğunlaşdırma prosesi tələb olunur.</small></main></html>`;
}

Deno.serve(async request => {
  const url=new URL(request.url), path=url.pathname.replace(/\/$/,'');
  if(request.method==='GET'&&path.endsWith('/status'))return response(200,statusForm(),'text/html; charset=utf-8');
  if(request.method==='POST'&&path.endsWith('/status')){
    const form=await postForm(request);if(!form)return response(400,JSON.stringify({error:'invalid_request'}));
    const code=(form.get('confirmation_code')||'').toUpperCase(), codeHash=await hashMetaDeletionConfirmationCode(code);
    if(!codeHash)return response(400,JSON.stringify({error:'invalid_confirmation_code'}));
    const result=await rpc('austa_get_meta_data_deletion_status',{p_confirmation_code_hash:codeHash});
    if(!result?.ok)return response(503,JSON.stringify({error:'status_unavailable'}));
    const rows=await result.json().catch(()=>[]), row=Array.isArray(rows)?rows[0]:null;
    if(!row)return response(404,JSON.stringify({error:'request_not_found'}));
    const status=escapeHtml(String(row.request_status||'pending'));
    const html=`<!doctype html><html lang="az"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>A-USTA — sorğu statusu</title><style>body{font:16px/1.55 system-ui,sans-serif;background:#f6f6f6;padding:24px}.card{max-width:620px;margin:8vh auto;background:#fff;border:1px solid #ddd;border-radius:14px;padding:28px}strong{color:#b40000}</style><main class="card"><h1>Məlumat sorğusunun statusu</h1><p>Status: <strong>${status}</strong></p><p>Sorğu qeydə alınıb. Bu TEST callback-i məlumatları avtomatik silmir və hesabla uyğunlaşdırma, hüquqi yoxlama və ayrıca təsdiqlənmiş silmə prosesi tamamlanmadan “həll edilib” kimi göstərmir.</p></main></html>`;
    return response(200,html,'text/html; charset=utf-8');
  }
  if(request.method!=='POST')return response(405,JSON.stringify({error:'method_not_allowed'}));
  const form=await postForm(request);if(!form)return response(413,JSON.stringify({error:'invalid_request'}));
  const appSecret=Deno.env.get('AUSTA_TEST_META_APP_SECRET')||'', appId=Deno.env.get('AUSTA_TEST_META_APP_ID')||'';
  const verified=await verifyMetaDataDeletionSignedRequest(form.get('signed_request')||'',appSecret,appId);
  if(!verified)return response(400,JSON.stringify({error:'invalid_signed_request'}));
  const stored=await rpc('austa_record_meta_data_deletion_request',{p_request_digest:verified.requestDigest,p_confirmation_code_hash:verified.confirmationCodeHash});
  if(!stored?.ok)return response(503,JSON.stringify({error:'request_store_unavailable'}));
  const base=(Deno.env.get('SUPABASE_URL')||'').replace(/\/$/,'');
  return response(200,JSON.stringify({url:`${base}/functions/v1/meta-data-deletion/status`,confirmation_code:verified.confirmationCode}));
});
