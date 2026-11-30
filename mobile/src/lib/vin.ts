export const VIN_PATTERN = /^[A-HJ-NPR-Z0-9]{17}$/;
export function normalizeVin(value: unknown): string | null {
  const vin = String(value ?? '').trim().toUpperCase();
  if (!vin) return null;
  if (!VIN_PATTERN.test(vin)) throw new Error('VIN-kod 17 simvoldan ibarət olmalıdır.');
  return vin;
}
export function vinSearchUrls(vin: string) {
  const normalized = normalizeVin(vin);
  if (!normalized) throw new Error('VIN-kod mövcud deyil.');
  const q = encodeURIComponent(normalized);
  return { web: `https://www.google.com/search?q=${q}`, images: `https://www.google.com/search?tbm=isch&q=${q}` };
}
