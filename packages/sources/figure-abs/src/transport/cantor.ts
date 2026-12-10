import { Requester } from '@chainlink/external-adapter-framework/util/requester'
import { BaseEndpointTypes, LegFetch } from '../endpoint/price'
import { parsePositive } from './utils'

const CANTOR_TIME_ZONE = 'America/New_York'

/** Year, month (1-12) and day-of-month of `now` in ET, the timezone Cantor's daily run uses. */
export const getCantorRunDate = (now: number) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: CANTOR_TIME_ZONE,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(new Date(now))
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value)
  return { year: get('year'), month: get('month'), day: get('day') }
}

/** Actual number of days in `month` (1-12) of `year`. */
export const daysInMonth = (year: number, month: number) =>
  new Date(Date.UTC(year, month, 0)).getUTCDate()

/**
 * Dirty dollar price per unit from Cantor's clean percent-of-par price.
 *   coupon = annual note rate as a decimal (e.g. 0.065)
 *   unitFace = original face per unit in dollars
 *   clean (price), factor = values from Cantor's response
 *
 *   principal = clean / 100 * unitFace * factor
 *   accrued   = unitFace * factor * coupon / 12 / D * (runDay - 1)
 */
export const computeCantorDirty = (p: {
  clean: number
  factor: number
  coupon: number
  unitFace: number
  now: number
}) => {
  const { year, month, day } = getCantorRunDate(p.now)
  const daysAccrued = day - 1
  const principal = (p.clean / 100) * p.unitFace * p.factor
  const accrued = ((p.unitFace * p.factor * p.coupon) / 12 / daysInMonth(year, month)) * daysAccrued
  const dirty = principal + accrued
  return { principal, accrued, daysAccrued, dirty }
}

export type CantorRow = { clean: number; factor: number; timestampMs: number }

export type CantorResponse = { integration: string; timestamp_ms: number; value: string }

/**
 * Decode the Cantor data. `value` is a JSON string of `{ price, factor }` (price is the clean
 * percent-of-par price). One integration serves one CUSIP, so there is no row lookup.
 */
export const parseCantorData = (body: CantorResponse): CantorRow => {
  const value = JSON.parse(body.value) as { price?: unknown; factor?: unknown }
  const clean = parsePositive(value.price)
  const factor = parsePositive(value.factor)
  const timestampMs = Number(body.timestamp_ms)
  if (clean === undefined || factor === undefined) {
    throw new Error('Cantor data has no numeric price/factor')
  }
  if (!Number.isFinite(timestampMs)) {
    throw new Error('Cantor data has no numeric timestamp')
  }
  return { clean, factor, timestampMs }
}

/** Fetches the Cantor data and computes the dirty price. */
export const fetchCantor = async (
  requester: Requester,
  cacheKey: (data: Record<string, unknown>) => string,
  settings: BaseEndpointTypes['Settings'],
  { coupon, unitFace }: { coupon: number; unitFace: number },
): Promise<LegFetch> => {
  const url = settings.CANTOR_DATA_URL
  if (!url) throw new Error('CANTOR_DATA_URL is not set')
  const apiKey = settings.CANTOR_API_KEY
  if (!apiKey) throw new Error('CANTOR_API_KEY is not set')
  const requestConfig = { baseURL: url }
  // The key is added after building the cache key so the secret is not part of it
  const { response, timestamps } = await requester.request<CantorResponse>(
    cacheKey(requestConfig),
    {
      ...requestConfig,
      headers: { 'x-api-key': apiKey },
    },
  )
  const { clean, factor, timestampMs } = parseCantorData(response.data)
  const { principal, accrued, daysAccrued, dirty } = computeCantorDirty({
    clean,
    factor,
    coupon,
    unitFace,
    now: Date.now(),
  })
  return {
    leg: {
      dirty,
      clean,
      factor,
      principal,
      accrued,
      daysAccrued,
      timestampMs,
    },
    timestamps,
  }
}
