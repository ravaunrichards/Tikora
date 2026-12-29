export function normalizeDateOfBirth(value: unknown): string | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const [year, month, day] = value.split('-').map(Number)
  const parsed = new Date(Date.UTC(year, month - 1, day))
  if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== day) return null
  const today = new Date()
  const todayIso = String(today.getUTCFullYear()) + '-' + String(today.getUTCMonth() + 1).padStart(2, '0') + '-' + String(today.getUTCDate()).padStart(2, '0')
  if (year < 1900 || value > todayIso) return null
  return value
}

export function ageInYears(value: unknown, asOf = new Date()): number | null {
  const normalized = normalizeDateOfBirth(value)
  if (!normalized) return null
  const [year, month, day] = normalized.split('-').map(Number)
  let age = asOf.getUTCFullYear() - year
  const beforeBirthday = asOf.getUTCMonth() + 1 < month
    || (asOf.getUTCMonth() + 1 === month && asOf.getUTCDate() < day)
  if (beforeBirthday) age -= 1
  return age
}

export function isAtLeast18(value: unknown, asOf = new Date()): boolean {
  const age = ageInYears(value, asOf)
  return age !== null && age >= 18
}
