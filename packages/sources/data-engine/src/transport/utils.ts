import Decimal from 'decimal.js'

export const DECIMALS = 18

/**
 * Recursively drops keys whose value is undefined, so optional params absent from the request
 * are absent from the provider body (and the signed payload) rather than serialized as nulls.
 */
export const compact = <T>(value: T): T => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return value
  }
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => [k, compact(v)]),
  ) as T
}

/**
 * Scales a raw integer string from `fromDecimals` to `toDecimals`.
 * Uses truncation (floor toward zero) when scaling down.
 */
export function scaleDecimals(value: string, fromDecimals: number, toDecimals: number): string {
  if (fromDecimals === toDecimals) {
    return value
  }
  const diff = fromDecimals - toDecimals
  const raw = new Decimal(value)
  const scaled = raw.div(new Decimal(10).pow(diff))
  return scaled.toFixed(0, Decimal.ROUND_DOWN)
}

/**
 * Extracts a value from `data` using `resultPath`, optionally scaling decimals.
 *
 * Returns `null` when no `resultPath` is provided (no extraction requested).
 * Throws if `resultPath` is provided but the key does not exist in `data`.
 */
export function resolveResult(
  data: Record<string, unknown>,
  resultPath?: string,
  decimals?: number,
  fromDecimals: number = DECIMALS,
): string | null {
  if (!resultPath) return null

  if (!(resultPath in data)) {
    throw new Error(
      `resultPath '${resultPath}' not found in data. Available keys: ${Object.keys(data).join(
        ', ',
      )}`,
    )
  }

  const raw = String(data[resultPath])
  return decimals !== undefined ? scaleDecimals(raw, fromDecimals, decimals) : raw
}
