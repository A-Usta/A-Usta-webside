export type ProviderPricingModel = "fixed" | "range" | "per_unit" | "hourly" | "per_km" | "daily" | "quote";

export type ProviderTariff = {
  pricing_model: ProviderPricingModel;
  minimum_minor: number | string | null;
  maximum_minor: number | string | null;
  unit_code: string | null;
  currency: "AZN";
};

export type TariffEstimate = { minimum_minor: number; maximum_minor: number; quantity: number | null; unit_code: string | null; currency: "AZN" };

const UNIT_BY_MODEL: Partial<Record<ProviderPricingModel, string>> = {
  per_unit: "unit",
  hourly: "hour",
  per_km: "km",
  daily: "day",
};

function minor(value: number | string | null): number | null {
  if (value === null || value === "") return null;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null;
}

export function calculateTariffEstimate(tariff: ProviderTariff, requestedQuantity?: unknown): TariffEstimate | null {
  if (tariff.currency !== "AZN" || tariff.pricing_model === "quote") return null;
  const low = minor(tariff.minimum_minor);
  const high = minor(tariff.maximum_minor);
  if (low === null || (high !== null && high < low)) return null;

  if (tariff.pricing_model === "fixed") {
    if (high !== low) return null;
    return { minimum_minor: low, maximum_minor: low, quantity: null, unit_code: null, currency: "AZN" };
  }
  if (tariff.pricing_model === "range") {
    if (high === null) return null;
    return { minimum_minor: low, maximum_minor: high, quantity: null, unit_code: null, currency: "AZN" };
  }

  const expectedUnit = UNIT_BY_MODEL[tariff.pricing_model];
  if (!expectedUnit || tariff.unit_code !== expectedUnit || typeof requestedQuantity !== "number" || !Number.isFinite(requestedQuantity) || requestedQuantity <= 0 || requestedQuantity > 1_000_000 || Math.abs(requestedQuantity * 1000 - Math.round(requestedQuantity * 1000)) > 1e-8) return null;
  const quantityMilli = BigInt(Math.round(requestedQuantity * 1000));
  const scale = 1000n;
  const minRaw = BigInt(low) * quantityMilli;
  const maxRaw = BigInt(high ?? low) * quantityMilli;
  const minTotalBig = (minRaw + scale - 1n) / scale;
  const maxTotalBig = (maxRaw + scale - 1n) / scale;
  if (minTotalBig > BigInt(Number.MAX_SAFE_INTEGER) || maxTotalBig > BigInt(Number.MAX_SAFE_INTEGER)) return null;
  const minTotal = Number(minTotalBig);
  const maxTotal = Number(maxTotalBig);
  return { minimum_minor: minTotal, maximum_minor: maxTotal, quantity: requestedQuantity, unit_code: expectedUnit, currency: "AZN" };
}
