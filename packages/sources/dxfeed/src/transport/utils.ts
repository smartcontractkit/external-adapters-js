/**
 * The provider number grammar: an optional minus sign, digits with an optional
 * decimal part, and an optional exponent. Thousands separators, hex and a
 * leading plus are text, not numbers.
 */
const NUMBER = /^-?\d+(?:\.\d*)?(?:[eE][+-]?\d+)?$/

/**
 * Normalise a provider number. Absent, null, empty and whitespace are null; a
 * value that is not a number in the provider grammar is non-finite. A null is
 * never read as 0.
 */
export const parseNumber = (value: unknown): number | null => {
  if (value === null || value === undefined) {
    return null
  }
  if (typeof value === 'number') {
    return value
  }
  if (typeof value === 'string') {
    const text = value.trim()
    if (!text) {
      return null
    }
    return NUMBER.test(text) ? Number(text) : NaN
  }
  return null
}
