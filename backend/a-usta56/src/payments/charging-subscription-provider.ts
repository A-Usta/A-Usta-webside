export type ChargingSubscriptionPaymentReadiness = {
  enabled: false;
  provider: null;
  capabilities: {
    tokenized_cards: false;
    split_settlement: false;
    signed_webhooks: false;
  };
  reason: 'provider_not_contracted' | 'adapter_not_implemented';
};

/** Fail-closed adapter boundary for company subscriptions. No customer card data is accepted here. */
export function chargingSubscriptionPaymentReadiness(env: NodeJS.ProcessEnv = process.env): ChargingSubscriptionPaymentReadiness {
  const hasProviderHint = Boolean(env.AUSTA_CHARGING_PAYMENT_PROVIDER || env.AUSTA_CHARGING_PAYMENT_WEBHOOK_SECRET);
  return {
    enabled: false,
    provider: null,
    capabilities: { tokenized_cards: false, split_settlement: false, signed_webhooks: false },
    reason: hasProviderHint ? 'adapter_not_implemented' : 'provider_not_contracted',
  };
}

export function rejectChargingSubscriptionPayment(): never {
  throw new Error('Elektrik doldurma abunə ödəniş provayderi müqavilələşdirilməyib; ödəniş qəbul edilmir.');
}
