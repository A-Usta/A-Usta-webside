// Kapital Bank E-commerce API: hosted card entry, server-to-server verification.
// Sandbox only. Production credentials and merchant approval require a separate release.
const BANK = 'https://txpgtst.kapitalbank.az';
const TEST_DB = 'https://xnhxneziasqthkhhntkv.supabase.co';
const TEST_API = 'https://austa-v40-m7-test-api.onrender.com';
export type BankConfig = { authorization: string };
export type BankOrder = { id: string; checkoutUrl: string };
export const TEST_CALLBACK_BASE = TEST_API + '/payments/kapital/test-return';
export function kapitalTestConfig(env: Record<string,string|undefined>): BankConfig | null {
  if (env.AUSTA_ENV !== 'test' || env.SUPABASE_URL?.replace(/\/$/,'') !== TEST_DB ||
      env.KAPITAL_TEST_ENABLED !== 'true' || !env.KAPITAL_TEST_USER || !env.KAPITAL_TEST_PASSWORD) return null;
  return { authorization: 'Basic ' + Buffer.from(env.KAPITAL_TEST_USER + ':' + env.KAPITAL_TEST_PASSWORD).toString('base64') };
}
function amountString(minor:number): string {
  if (!Number.isSafeInteger(minor) || minor < 1 || minor > 100000000) throw new Error('Invalid amount');
  return (minor / 100).toFixed(2);
}
function bankMinor(amount: unknown): number | null {
  if (typeof amount !== 'string' && typeof amount !== 'number') return null;
  const raw = String(amount);
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(raw)) return null;
  const [whole, fraction=''] = raw.split('.');
  return Number(whole)*100 + Number(fraction.padEnd(2,'0'));
}
function bankId(id: unknown): string {
  if (typeof id !== 'string' && typeof id !== 'number') throw new Error('Invalid bank order');
  const raw = String(id);
  if (!/^[1-9]\d{0,14}$/.test(raw)) throw new Error('Invalid bank order');
  return raw;
}
export function validTestCheckoutUrl(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  try {
    const u = new URL(value);
    return u.origin === BANK && !u.username && !u.password && !u.hash && u.pathname === '/flex' &&
      Array.from(u.searchParams.keys()).length === 2 && /^[1-9]\d{0,14}$/.test(u.searchParams.get('id') || '') &&
      !!u.searchParams.get('password');
  } catch { return false; }
}
async function bankRequest(config:BankConfig,path:string,init:RequestInit, fetcher:typeof fetch) {
  const response = await fetcher(BANK+'/api'+path, {
    ...init, redirect:'error', signal:AbortSignal.timeout(15000),
    headers: {Authorization:config.authorization,Accept:'application/json','Content-Type':'application/json'},
  });
  if (!response.ok) throw new Error('Bank request unavailable');
  const json = await response.json();
  if (!json?.order || typeof json.order !== 'object') throw new Error('Invalid bank reply');
  return json.order;
}
export async function createKapitalTestOrder(config:BankConfig, reference:string, minor:number, fetcher:typeof fetch=fetch,saveCard=false):Promise<BankOrder> {
  if (!/^[0-9a-f-]{36}$/i.test(reference)) throw new Error('Invalid reference');
  const order = await bankRequest(config,'/order',{method:'POST',body:JSON.stringify({order:{
    typeRid:'Order_SMS',amount:amountString(minor),currency:'AZN',language:'az',
    title:'A-USTA TEST',description:'A-USTA TEST '+reference,
    hppRedirectUrl:TEST_CALLBACK_BASE+'/'+reference,
    ...(saveCard?{initiationEnvKind:'Browser',hppCofCapturePurposes:['UnspecifiedMit','Cit','Recurring'],aut:{purpose:'AddCard'}}:{}),
  }})},fetcher);
  const id=bankId(order.id);
  if (typeof order.hppUrl !== 'string' || typeof order.password !== 'string' || !order.password || order.password.length>512 || order.status!=='Preparing') throw new Error('Invalid checkout');
  const u=new URL(order.hppUrl);
  if(u.origin!==BANK||u.username||u.password||u.search||u.hash||!['/','/flex','/flex/'].includes(u.pathname)) throw new Error('Invalid checkout host');
  u.pathname='/flex';u.searchParams.set('id',id);u.searchParams.set('password',order.password);
  return {id,checkoutUrl:u.toString()};
}
export async function verifyKapitalTestOrder(config:BankConfig,id:string,minor:number,fetcher:typeof fetch=fetch):Promise<'paid'|'pending'|'failed'> {
  amountString(minor);
  const order=await bankRequest(config,'/order/'+bankId(id),{method:'GET'},fetcher);
  if(bankId(order.id)!==id || order.typeRid!=='Order_SMS' || order.currency!=='AZN' || bankMinor(order.amount)!==minor) throw new Error('Bank order mismatch');
  if(order.status==='FullyPaid') return 'paid';
  if(['Cancelled','Canceled','Rejected','Refused','Expired','Declined'].includes(order.status)) return 'failed';
  return 'pending';
}

// Only fixed reason codes may leave this function; never log the bank's raw payload,
 // token identifier, PAN, expiry, credentials or authentication fields.
export type CardSaveRejection = 'token_missing'|'token_ambiguous'|'source_invalid'|'token_invalid'|'mask_invalid'|'expiry_invalid';
export async function verifyKapitalTestCard(config:BankConfig,id:string,fetcher:typeof fetch=fetch,onRejected?:(reason:CardSaveRejection)=>void) {
 const reject=(reason:CardSaveRejection)=>{onRejected?.(reason);return null;};
 const order=await bankRequest(config,'/order/'+bankId(id)+'/?&tranDetailLevel=2&tokenDetailLevel=2&orderDetailLevel=2',{method:'GET'},fetcher);
 if(bankId(order.id)!==id||order.currency!=='AZN'||bankMinor(order.amount)!==100||order.status!=='FullyPaid')throw new Error('Bank card order mismatch');
 const src=order.srcToken;
 if(order.storedTokens==null||(Array.isArray(order.storedTokens)&&order.storedTokens.length===0))return reject('token_missing');
 if(!Array.isArray(order.storedTokens)||order.storedTokens.length!==1)return reject('token_ambiguous');
 if(src?.paymentMethod!=='Card'||src.role!=='Src'||src.status!=='Active')return reject('source_invalid');
 const storedId=String(order.storedTokens[0]?.id??'');
 const mask=src.displayName,expiration=src.card?.expiration;
 if(!/^[1-9][0-9]{0,14}$/.test(storedId))return reject('token_invalid');
 if(typeof mask!=='string'||!/^\d{6}\*{6,12}\d{4}$/.test(mask))return reject('mask_invalid');
 if(typeof expiration!=='string'||!/^(0[1-9]|1[0-2])\d{2}$/.test(expiration))return reject('expiry_invalid');
 const brand=['Visa','Mastercard','Maestro'].find(b=>b.toLowerCase()===String(src.card?.brand).toLowerCase())||'Card';
 return {storedId,brand,last4:mask.slice(-4),month:Number(expiration.slice(0,2)),year:2000+Number(expiration.slice(2))};
}
