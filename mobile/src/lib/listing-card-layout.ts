/** Match the two-column marketplace grid at the supported compact phone widths. */
export function listingCardWidth(viewportWidth: number, horizontalPadding = 12, columnGap = 10): number {
  const available = Math.max(0, viewportWidth - horizontalPadding * 2 - columnGap);
  return Math.floor(available / 2);
}

/** Compact car/rent card metadata; the detail page still displays all saved specifications. */
export function vehicleCardSummary(item: Record<string, unknown>): string[] {
  const year = typeof item.year === 'number' || typeof item.year === 'string' ? String(item.year).trim() : '';
  const engine = typeof item.engine_volume === 'number' || typeof item.engine_volume === 'string' ? String(item.engine_volume).trim() : '';
  const raw = item.mileage;
  const mileage = (typeof raw === 'number' || typeof raw === 'string' && raw.trim() !== '') ? Number(raw) : NaN;
  return [year, engine && Number.isFinite(Number(engine)) && Number(engine) > 0 ? `${engine} L` : '', Number.isFinite(mileage) && mileage >= 0 ? `${Math.trunc(mileage).toLocaleString('az-AZ')} km` : ''].filter(Boolean);
}

/** The footer is a city/region label only, never a date or an invented location. */
export function listingCardCity(item: Record<string, unknown>): string {
  const details=item.details && typeof item.details==='object' ? item.details as Record<string, unknown> : {};
  for (const value of [item.region, details.city]) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
}
