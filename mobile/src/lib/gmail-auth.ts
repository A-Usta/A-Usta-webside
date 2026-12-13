/** Shared client-side signup policy. Supabase Auth remains authoritative for address validation and confirmation. */
export function normalizeEmailForSignup(value: string): string | null {
  const email = value.trim().toLowerCase();
  if (!/^[^\s@]+@[^.\s@]+(?:\.[^.\s@]+)+$/i.test(email)) return null;
  return email;
}
