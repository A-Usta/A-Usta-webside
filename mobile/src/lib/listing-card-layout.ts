/** Match the two-column marketplace grid at the supported compact phone widths. */
export function listingCardWidth(viewportWidth: number, horizontalPadding = 12, columnGap = 10): number {
  const available = Math.max(0, viewportWidth - horizontalPadding * 2 - columnGap);
  return Math.floor(available / 2);
}

/** Compact car/rent card metadata; the detail page still displays all saved specifications. */
export function vehicleCardSummary(item: Record<string, unknown>): string[] {
  const year = typeof item.year === 'number' || typeof item.year === 'string' ? String(item.year).trim() : '';
  const engine = typeof item.engine_volume === 'number' || typeof item.engine_volume === 'string' ? String(item.engine_volume).trim() : '';
  const rawPower = item.horsepower;
  const horsepower = (typeof rawPower === 'number' || typeof rawPower === 'string' && rawPower.trim() !== '') ? Number(rawPower) : NaN;
  const raw = item.mileage;
  const mileage = (typeof raw === 'number' || typeof raw === 'string' && raw.trim() !== '') ? Number(raw) : NaN;
  return [year, engine && Number.isFinite(Number(engine)) && Number(engine) > 0 ? `${engine} L` : '', Number.isFinite(horsepower) && horsepower > 0 ? `${horsepower} a.g.` : '', Number.isFinite(mileage) && mileage >= 0 ? `${Math.trunc(mileage).toLocaleString('az-AZ')} km` : ''].filter(Boolean);
}

/** Use the city/region field, never the separate district, or an invented location. */
export function listingCardCity(item: Record<string, unknown>): string {
  const details=item.details && typeof item.details==='object' ? item.details as Record<string, unknown> : {};
  for (const value of [item.region, details.city]) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
}

const cardDate = new Intl.DateTimeFormat('az-AZ', {day:'2-digit',month:'2-digit',year:'numeric',timeZone:'Asia/Baku'});
const cardClock = new Intl.DateTimeFormat('az-AZ', {hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Asia/Baku'});

/** Use Azerbaijan calendar days, preserving time today/yesterday and the full date otherwise. */
export function listingCardDateTime(item: Record<string, unknown>, now = new Date()): string {
  for (const raw of [item.published_at, item.created_at]) {
    if (typeof raw !== 'string' || !raw.trim()) continue;
    const value = raw.trim();
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) continue;
    const day = cardDate.format(date);
    // Azerbaijan has a fixed UTC+4 offset; compare local calendar dates rather than elapsed hours.
    const label = day === cardDate.format(now) ? 'bu gün'
      : day === cardDate.format(new Date(now.getTime()-86_400_000)) ? 'dünən'
      : '';
    if (!label) return day;
    return /^\d{4}-\d{2}-\d{2}$/.test(value) ? label : `${label}, ${cardClock.format(date)}`;
  }
  return '';
}

export function listingCardFooter(item: Record<string, unknown>, now = new Date()): string {
  return [listingCardCity(item), listingCardDateTime(item, now)].filter(Boolean).join(' · ');
}
