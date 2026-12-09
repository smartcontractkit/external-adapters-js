/**
 * Parses a provider value (number or numeric string) that must be a finite number > 0.
 * `Number(null)` and `Number('')` are 0, so a bare isFinite check would let blank values through.
 */
export const parsePositive = (value: unknown): number | undefined => {
  if (typeof value !== 'number' && typeof value !== 'string') return undefined
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? n : undefined
}
