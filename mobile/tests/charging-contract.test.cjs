const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const ts = require('typescript');
const vm = require('node:vm');

const source = require('node:fs').readFileSync(path.join(__dirname,'../src/lib/charging.ts'),'utf8');
const js = ts.transpile(source,{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true});
const transpiledModule = {exports:{}};
vm.runInNewContext(`(function(exports,module,require){${js}\n})(transpiledModule.exports,transpiledModule,require)`,{transpiledModule,require,Intl,Date,Math,Number,String,Boolean,Object,Array,Set,Map,Promise,JSON,RegExp,Error,TypeError});
const api=transpiledModule.exports;

test('company plan boundaries are based on one company station count',()=>{
  const plans=[
    {plan_code:'START',min_stations:1,max_stations:3},
    {plan_code:'BUSINESS',min_stations:4,max_stations:10},
    {plan_code:'NETWORK',min_stations:11,max_stations:null},
  ];
  assert.equal(api.chargingPlanForStationCount(plans,1).plan_code,'START');
  assert.equal(api.chargingPlanForStationCount(plans,3).plan_code,'START');
  assert.equal(api.chargingPlanForStationCount(plans,4).plan_code,'BUSINESS');
  assert.equal(api.chargingPlanForStationCount(plans,10).plan_code,'BUSINESS');
  assert.equal(api.chargingPlanForStationCount(plans,11).plan_code,'NETWORK');
  assert.equal(api.chargingPlanForStationCount(plans,0),undefined);
});

test('subscription prices parse exact AZN minor units without floating rounding',()=>{
  assert.equal(api.chargingPriceToMinor('19.90'),1990);
  assert.equal(api.chargingPriceToMinor('49,90'),4990);
  assert.equal(api.chargingPriceToMinor('99'),9900);
  assert.throws(()=>api.chargingPriceToMinor('19.999'),/manat və qəpik/);
});

test('Baku reservation inputs map deterministically to UTC and idempotency IDs are UUID-shaped',()=>{
  assert.equal(api.chargingBakuDateTime('2026-12-01','10:00'),'2026-12-01T06:00:00.000Z');
  assert.throws(()=>api.chargingBakuDateTime('01.12.2026','10:00'),/YYYY-MM-DD/);
  assert.match(api.chargingReservationRequestId(),/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
});

test('trial time remaining never becomes negative and rounds partial days up',()=>{
  const now=Date.parse('2026-11-29T12:00:00Z');
  assert.equal(api.chargingDaysRemaining('2026-11-30T11:59:00Z',now),1);
  assert.equal(api.chargingDaysRemaining('2026-11-29T11:59:00Z',now),0);
  assert.equal(api.chargingDaysRemaining('invalid',now),0);
});
