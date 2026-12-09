const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const {randomUUID,createHash}=require('node:crypto');
const {PGlite}=require(process.env.P12A_PGLITE_MODULE||'@electric-sql/pglite');
const root=path.resolve(__dirname,'../..');
const fixture=fs.readFileSync(path.join(__dirname,'fixtures/pre-p12a-contract.sql'),'utf8');
const migrationPath=path.join(root,'supabase/migrations/20261101000000_p12a_seller_eligibility_guard.sql');
const reviewedMigration=fs.readFileSync(migrationPath,'utf8');
let migration=reviewedMigration;
if(process.env.P12A_MUTATION==='status')migration=migration.replaceAll("      AND sp.status = 'active'\n",'');
else if(process.env.P12A_MUTATION==='verification')migration=migration.replaceAll("\n      AND sp.verification_status = 'verified'",'');
else if(process.env.P12A_MUTATION)throw Error('Unknown mutation');
const owner='11111111-1111-4111-8111-111111111111',foreign='22222222-2222-4222-8222-222222222222',admin='33333333-3333-4333-8333-333333333333';
const groups=[
 {label:'Vehicle Cars',table:'vehicle_listings',business:'dealer',listing:'sale'},
 {label:'Vehicle Rent',table:'vehicle_listings',business:'dealer',listing:'rent'},
 {label:'Marketplace',table:'marketplace_listings',business:'store'},
 {label:'Service',table:'service_provider_listings',business:'service',provider:'service'},
 {label:'Usta',table:'service_provider_listings',business:'usta',provider:'usta'},
 {label:'Auto Dealer',table:'auto_dealer_listings',business:'dealer'}
];
const guarded=['austa_validate_auto_dealer_seller_profile','austa_validate_marketplace_seller_profile','austa_validate_service_seller_profile','austa_validate_vehicle_seller_profile'];
let db,beforeCatalog,afterCatalog,baselinePermission,legacy;
async function catalog(connection=db){
 return {functions:(await connection.query("SELECT p.oid::text,p.proname,p.prosrc,p.prosecdef,p.proowner::text,p.proacl::text,p.proconfig FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' ORDER BY p.proname")).rows,
 triggers:(await connection.query("SELECT oid::text,tgname,tgfoid::text,pg_get_triggerdef(oid,true) AS definition,tgenabled FROM pg_trigger WHERE NOT tgisinternal ORDER BY tgname")).rows,
 constraints:(await connection.query("SELECT conname,convalidated,pg_get_constraintdef(oid,true) AS definition FROM pg_constraint WHERE connamespace='public'::regna