/** Detect configuration examples that must never be accepted as real provider credentials. */
export function isPlaceholderCredential(value: string | null | undefined): boolean {
  const normalized = value?.trim() ?? '';
  if (!normalized) return true;
  return /^(?:replace[-_ ]with|your[-_ ]|placeholder|change[-_ ]?me|todo|example|generated[-_ ]in[-_ ]render)/i.test(normalized) ||
    /^<[^>]+>$/.test(normalized);
}
