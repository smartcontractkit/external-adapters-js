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

/**
 * A provider time is milliseconds since the epoch. The plausible range starts
 * at 2000-01-01 and ends at 2100-01-01; a value outside it is a unit error.
 * A time more than five seconds ahead of this host's clock cannot have come
 * from the provider yet.
 */
const MIN_PROVIDER_TIME_MS = 946684800000
const MAX_PROVIDER_TIME_MS = 4102444800000
const MAX_PROVIDER_TIME_FUTURE_MS = 5000

export type ProviderTime =
  | { kind: 'absent' }
  | { kind: 'invalid' }
  | { kind: 'valid'; value: number }

/**
 * Classify a provider time that the caller has already normalised. An absent
 * time is allowed; a present value is valid only when it is a finite positive
 * millisecond timestamp in the plausible range and not in the future beyond
 * the clock tolerance. A non-finite value is invalid, never absent.
 */
export const checkProviderTime = (time: number | null, now = Date.now()): ProviderTime => {
  if (time === null) {
    return { kind: 'absent' }
  }
  if (
    !Number.isFinite(time) ||
    time <= 0 ||
    time < MIN_PROVIDER_TIME_MS ||
    time > MAX_PROVIDER_TIME_MS ||
    time > now + MAX_PROVIDER_TIME_FUTURE_MS
  ) {
    return { kind: 'invalid' }
  }
  return { kind: 'valid', value: time }
}
