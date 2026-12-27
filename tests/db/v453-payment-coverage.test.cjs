const test=require('node:test');
const assert=require('node:assert/strict');
const {PGlite}=require('@electric-sql/pglite');
const fs=require('node:fs');
const path=require('node:path');
const migration=fs.readFileSync(path.join(__dirname,'../../supabase/migrations/20261227120000_v452_kapital_test_checkout.sql'),'utf8');
const actor='00000000-0000-4000-8000-000000000001',other='00000000-0000-4000-8000-000000000002',listing='00000000-0000-4000-8000-000000000003',promotion='00000000-0000-4000-8000-000000000004',wallet='00000000-0000-4000-8000-000000000005',company='00000000-0000-4000-8000-000000000006',charging='00000000-0000-4000-8000-000000000007';

const coverage=fs.readFileSync(path.join(__dirname,'../../supabase/migrations/20261227130000_v453_payment_coverage.sql'),'utf8');
const uuid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
test('V4.53: confirmed services, ad quotes, measured charging invoice, authorizations, no live mutations',async()=>{
 const db=new PGlite();
 try{
 await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
 CREATE SCHEMA auth; CREATE SCHEMA austa_private;
 CREATE TABLE auth.users(id uuid PRIMARY KEY);
 CREATE TABLE public.profiles(id uuid PRIMARY KEY,is_active boolean,role text);
 CREATE TABLE austa_private.promotion_payment_intents(id uuid PRIMARY KEY,owner_id uuid,amount_minor integer,status text,listing_source text,listing_id uuid);
 CREATE FUNCTION austa_private.v36_listing_exists(text,uuid,boolean) RETURNS TABLE(owner_id uuid) LANGUAGE sql AS 'SELECT owner_id FROM austa_private.promotion_payment_intents WHERE listing_id=$2';
 CREATE TABLE public.charging_companies(id uuid PRIMARY KEY,owner_id uuid,status text,is_active boolean);
 CREATE TABLE public.charging_subscription_plans(plan_code text PRIMARY KEY,monthly_price_minor integer,is_active boolean);
 CREATE TABLE public.charging_subscription_requests(id uuid PRIMARY KEY,company_id uuid,requested_by uuid,requested_plan_code text,status text);
 INSERT INTO auth.users VALUES('${actor}'),('${other}');
 INSERT INTO profiles VALUES('${actor}',true,'mechanic'),('${other}',true,'customer');
 INSERT INTO austa_private.promotion_payment_intents VALUES('${promotion}','${actor}',149,'pending','vehicle','${listing}');
 INSERT INTO charging_companies VALUES('${company}','${actor}','verified',true);
 INSERT INTO charging_subscription_plans VALUES('START',1990,true);
 INSERT INTO charging_subscription_requests VALUES('${charging}','${company}','${actor}','START','pending');`);

 await db.exec(`CREATE TABLE service_orders(id uuid PRIMARY KEY,customer_id uuid,service_category text,status text,payment_method text,payment_status text,price_status text,final_price numeric,proposed_price numeric,price_responded_at timestamptz);
 CREATE TABLE charging_reservations(id uuid PRIMARY KEY,customer_id uuid,status text);
 INSERT INTO auth.users VALUES('${uuid(20)}');
 INSERT INTO profiles VALUES('${uuid(20)}',true,'admin');
 INSERT INTO service_orders VALUES
 ('${uuid(10)}','${actor}','mechanic_service','completed','card','unconfigured','final',12.34,12.34,now()),
 ('${uuid(11)}','${actor}','tow_service','completed','card','pending','final',40,40,now()),
 ('${uuid(12)}','${actor}','cargo_service','completed','card','unconfigured','final',99,99,now()),
 ('${uuid(13)}','${actor}','rent','completed','card','unconfigured','final',99,99,now()),
 ('${uuid(14)}','${actor}','mechanic_service','completed','cash','unconfigured','final',9,9,now()),
 ('${uuid(15)}','${actor}','tow_service','accepted','card','unconfigured','confirmed',9,9,now()),
 ('${uuid(16)}','${actor}','cargo_service','completed','card','paid','final',9,9,now()),
 ('${uuid(17)}','${actor}','cargo_service','completed','card','pending','final',9,8,now()),
 ('${uuid(18)}','${actor}','tow_service','completed','card','unconfigured','final',9.999,9.999,now());
 INSERT INTO charging_reservations VALUES('${uuid(30)}','${actor}','completed'),('${uuid(31)}','${actor}','confirmed');`);
 await db.exec(migration);await db.exec(coverage);
 const call=async(name,args)=>{const r=await db.query('SELECT public.austa_kapital_test_'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') AS value',args);return r.rows[0].value;};
 const claim=(who,kind,id,minor)=>call('claim',[who,kind,id,null,minor]);
 await db.exec('SET ROLE authenticated');
 await assert.rejects(call('subjects',[actor]),/permission denied/);
 await assert.rejects(call('ad_request',[actor,uuid(40),'top',7,'Test ad']),/permission denied/);
 await assert.rejects(call('quote',[uuid(20),'ad',uuid(40),100,'invoice']),/permission denied/);
 await assert.rejects(db.query('SELECT * FROM austa_private.v453_payment_quotes'),/permission denied/);
 await assert.rejects(call('account',[actor]),/permission denied/);
 await assert.rejects(call('save_card',[uuid(50),'55','1','Visa','1234',1,2030]),/permission denied/);
 await assert.rejects(db.query('SELECT * FROM austa_private.kapital_test_cards'),/permission denied/);
 await db.exec('SET ROLE service_role');
 // Customer wallet is independent of the live ledger, and the same receipt counts once.
 const w=await call('claim',[other,'wallet',wallet,1000,1000]);
 assert.equal((await call('account',[other])).balance_minor,0);
 await assert.rejects(call('claim',[other,'wallet',uuid(51),1000,1000]),/Previous TEST order unresolved/);
 assert.equal(await call('attach',[w.id,other,'50','https://txpgtst.kapitalbank.az/flex?id=50&password=x']),true);
 assert.equal(await call('confirm',[w.id,'50',1000,'paid']),'paid');
 assert.equal(await call('confirm',[w.id,'50',1000,'paid']),'paid');
 assert.equal((await call('account',[other])).balance_minor,1000);
 assert.equal((await call('account',[actor])).balance_minor,0);
 assert.equal(await call('read',[w.id,actor,null]),null);
 const failed=await call('claim',[other,'wallet',uuid(51),1000,1000]);
 await call('attach',[failed.id,other,'51','https://txpgtst.kapitalbank.az/flex?id=51&password=x']);
 await call('confirm',[failed.id,'51',1000,'failed']);
 assert.equal((await call('account',[other])).balance_minor,1000);
 await assert.rejects(claim(other,'card',uuid(52),99),/Amount changed/);
 const card=await claim(other,'card',uuid(52),100);
 const save=(id,bank,stored='999')=>call('save_card',[id,bank,stored,'Visa','1234',1,2030]);
 assert.equal(await save(card.id,'52'),false);
 await call('attach',[card.id,other,'52','https://txpgtst.kapitalbank.az/flex?id=52&password=x']);
 await call('confirm',[card.id,'52',100,'paid']);
 assert.equal(await save(card.id,'53'),false);
 assert.equal(await save(w.id,'50'),false);
 assert.equal(await save(card.id,'52'),true);
 assert.equal(await save(card.id,'52'),true);
 const account=await call('account',[other]);assert.equal(account.cards.length,1);assert.equal(account.cards[0].last4,'1234');
 assert.equal(account.balance_minor,1000);assert.equal(account.cards[0].stored_id,undefined);
 assert.equal(account.receipts.some(r=>'bank_id' in r||'checkout_url' in r),false);
 assert.deepEqual((await call('account',[actor])).cards,[]);
 const foreignCard=await claim(actor,'card',uuid(53),100);
 await call('attach',[foreignCard.id,actor,'53','https://txpgtst.kapitalbank.az/flex?id=53&password=x']);
 await call('confirm',[foreignCard.id,'53',100,'paid']);
 assert.equal(await save(foreignCard.id,'53'),false);
 const eligible=await call('subjects',[actor]);assert.equal(eligible.payable.length,3);assert.deepEqual(eligible.payable.map(s=>s.amount_minor),[1234,4000,9900]);
 assert.equal((await call('subjects',[other])).payable.length,0);
 for(const [i,amount] of [[10,1234],[11,4000],[12,9900]]){
   await assert.rejects(claim(other,'service',uuid(i),amount),/not available/);
   await assert.rejects(claim(actor,'service',uuid(i),1),/Amount changed/);
   const r=await claim(actor,'service',uuid(i),amount);assert.equal(r.fresh,true);assert.equal((await claim(actor,'service',uuid(i),amount)).id,r.id);
   assert.equal(await call('attach',[r.id,actor,String(i),'https://txpgtst.kapitalbank.az/flex?id='+i+'&password=x']),true);
   assert.equal(await call('confirm',[r.id,String(i),amount,'paid']),'paid');
 }
 for(let i=13;i<=18;i++)await assert.rejects(claim(actor,'service',uuid(i),900),/not available/);
 for(const k of ['rent','rental','deposit','rental_booking'])await assert.rejects(claim(actor,k,uuid(13),9900),/not available/);
 const ad=await call('ad_request',[actor,uuid(40),'top',7,'Banner test']);
 assert.equal(await call('ad_request',[actor,uuid(40),'top',7,'Banner test']),ad);
 await assert.rejects(call('ad_request',[actor,uuid(40),'left',7,'Banner test']),/Request conflict/);
 await assert.rejects(claim(actor,'ad',ad,5000),/not available/);
 assert.equal((await call('subjects',[other])).ad_requests.length,0);assert.equal((await call('subjects',[uuid(20)])).ad_queue[0].id,ad);
 await assert.rejects(call('quote',[other,'ad',ad,5000,'invoice']),/Admin required/);
 await call('quote',[uuid(20),'ad',ad,5000,'approved quote']);
 await assert.rejects(call('quote',[uuid(20),'ad',ad,1,'changed']),/already exists/);
 await assert.rejects(claim(other,'ad',ad,5000),/not available/);
 await assert.rejects(claim(actor,'ad',ad,4999),/Amount changed/);
 assert.equal((await claim(actor,'ad',ad,5000)).amount_minor,5000);
 await assert.rejects(call('quote',[uuid(20),'charging_session',uuid(31),1000,'verified invoice']),/Completed reservation/);
 await assert.rejects(call('quote',[actor,'charging_session',uuid(30),1000,'verified invoice']),/Admin required/);
 const charge=await call('quote',[uuid(20),'charging_session',uuid(30),1000,'verified invoice']);
 await assert.rejects(call('quote',[uuid(20),'charging_session',uuid(30),100,'another invoice']),/already exists/);
 await assert.rejects(claim(other,'charging_session',charge,1000),/not available/);
 assert.equal((await claim(actor,'charging_session',charge,1000)).amount_minor,1000);
 // All 17 categories share the four existing server-side listing sources;
 // each plan uses a distinct pending intent, regardless of category.
 await db.exec('RESET ROLE');
 const categories={cars:'vehicle',rent:'vehicle',dealer:'auto_dealer',service:'service_provider',usta:'service_provider',leasing:'service_provider',insurance:'service_provider',sober_driver:'service_provider',parts:'marketplace',accessories:'marketplace',moto:'marketplace',special:'marketplace',bus:'marketplace',water:'marketplace',caravan:'marketplace',trailer:'marketplace',plate:'marketplace'};
 assert.equal(Object.keys(categories).length,17);
 const intents=[];let n=100;
 for(const [category,source] of Object.entries(categories))for(const [plan,amount] of [['boost',99],['vip',300],['premium',500]]){
  const id=uuid(n++);await db.query('INSERT INTO austa_private.promotion_payment_intents VALUES($1,$2,$3,$4,$5,$6)',[id,actor,amount,'pending',source,uuid(n++)]);intents.push({id,amount,category,plan});
 }
 await db.exec('SET ROLE service_role');
 for(const {id,amount} of intents)assert.equal((await claim(actor,'promotion',id,amount)).amount_minor,amount);
 assert.equal((await claim(actor,'promotion',promotion,149)).amount_minor,149);
 assert.equal((await claim(actor,'charging',charging,1990)).amount_minor,1990);
 await db.exec('RESET ROLE');
 const after=await db.query('SELECT payment_status FROM service_orders WHERE id=$1',[uuid(10)]);assert.equal(after.rows[0].payment_status,'unconfigured');
 assert.equal((await db.query('SELECT status FROM charging_reservations WHERE id=$1',[uuid(30)])).rows[0].status,'completed');
 assert.equal((await db.query('SELECT status FROM austa_private.promotion_payment_intents')).rows[0].status,'pending');
 }finally{await db.close();}
});
