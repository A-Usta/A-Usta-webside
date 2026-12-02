const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('../mobile/node_modules/typescript');

const source = fs.readFileSync(path.join(__dirname, '../backend/a-usta56/src/payments/charging-subscription-provider.ts'), 'utf8');
const js = ts.transpile(source, { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 });
const mod = { exports: {} };
vm.runInNewContext(`(function(exports,module){${js}\n})(mod.exports,mod)`, { mod, process: { env: {} }, Error, Boolean });
const api = mod.exports;

test('charging subscription adapter fails closed without card capture or live payment', () => {
  assert.equal(api.chargingSubscriptionPaymentReadiness({}).enabled, false);
  assert.equal(api.chargingSubscriptionPaymentReadiness({ AUSTA_CHARGING_PAYMENT_PROVIDER: 'sandbox' }).enabled, false);
  assert.equal(api.chargingSubscriptionPaymentReadiness({ AUSTA_CHARGING_PAYMENT_WEBHOOK_SECRET: 'configured' }).capabilities.split_settlement, false);
  assert.throws(() => api.rejectChargingSubscriptionPayment(), /ödəniş qəbul edilmir/);
});
