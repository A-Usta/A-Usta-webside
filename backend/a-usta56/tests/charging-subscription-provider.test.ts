import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chargingSubscriptionPaymentReadiness, rejectChargingSubscriptionPayment } from '../src/payments/charging-subscription-provider.js';

test('charging subscription payment stays disabled until tokenized split settlement and signed webhook are implemented', () => {
  assert.deepEqual(chargingSubscriptionPaymentReadiness({} as NodeJS.ProcessEnv), {
    enabled: false, provider: null,
    capabilities: { tokenized_cards: false, split_settlement: false, signed_webhooks: false },
    reason: 'provider_not_contracted',
  });
  assert.equal(chargingSubscriptionPaymentReadiness({ AUSTA_CHARGING_PAYMENT_PROVIDER: 'unknown' } as NodeJS.ProcessEnv).enabled, false);
  assert.equal(chargingSubscriptionPaymentReadiness({ AUSTA_CHARGING_PAYMENT_WEBHOOK_SECRET: 'configured' } as NodeJS.ProcessEnv).reason, 'adapter_not_implemented');
  assert.throws(rejectChargingSubscriptionPayment, /ödəniş qəbul edilmir/);
});
