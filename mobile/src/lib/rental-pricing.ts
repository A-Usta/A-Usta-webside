export type RentalDailyEstimate = { days: number; total_minor: number; currency: string };

/** Preview the existing published daily rental price using the same ceiling-day rule as the booking RPC. */
export function estimateRentalDailyTotal(dailyPrice: number, pickup: string, returned: string, currency = 'AZN'): RentalDailyEstimate | null {
  if (!Number.isFinite(dailyPrice) || dailyPrice <= 0) return null;
  const pickupAt = Date.parse(pickup);
  const returnAt = Date.parse(returned);
  if (!Number.isFinite(pickupAt) || !Number.isFinite(returnAt) || returnAt <= pickupAt) return null;
  const days = Math.max(1, Math.ceil((returnAt - pickupAt) / 86_400_000));
  const dailyMinor = Math.round(dailyPrice * 100);
  const totalMinor = dailyMinor * days;
  if (!Number.isSafeInteger(dailyMinor) || !Number.isSafeInteger(totalMinor)) return null;
  return { days, total_minor: totalMinor, currency };
}
