export const NEXORA_ORIGIN = 'https://nexora-os-mu.vercel.app';

export function isTrustedNexoraMessage(origin: string, source: unknown, expectedSource: unknown): boolean {
  return origin === NEXORA_ORIGIN && source === expectedSource;
}
