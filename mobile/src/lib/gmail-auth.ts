/** Shared client-side signup policy. The database guard remains authoritative. */
export function normalizeGmailForSignup(value: string): string | null {
  const email = value.trim().toLowerCase();
  if (!/^[^\s@]+@gmail\.com$/.test(email)) return null;
  return email;
}
