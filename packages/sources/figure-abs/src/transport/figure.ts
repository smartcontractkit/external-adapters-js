import { Requester } from '@chainlink/external-adapter-framework/util/requester'
import { BaseEndpointTypes, LegFetch } from '../endpoint/price'
import { parsePositive } from './utils'

export type AtsMatch = {
  created: string
  factor?: number
  id?: string
  interestPaid?: number
  price?: number
  pricePercentOfPar?: number
  dirtyPricePerUnit: number
}

export type AtsTradesResponse = { matches?: AtsMatch[] }

/** Returns the newest trade by `created` (not relying on API ordering), or throws if none or invalid. */
export const getLatestMatch = (body: AtsTradesResponse): { match: AtsMatch; dirty: number } => {
  const matches = body.matches ?? []
  if (matches.length === 0) {
    throw new Error('No trades returned by Figure ATS (stale)')
  }
  const match = matches.reduce((a, b) => (Date.parse(b.created) > Date.parse(a.created) ? b : a))
  const dirty = parsePositive(match.dirtyPricePerUnit)
  if (dirty === undefined || !Number.isFinite(Date.parse(match.created))) {
    throw new Error(`Invalid trade match ${match.id}`)
  }
  return { match, dirty }
}

/** Fetches the latest Figure ATS trades for a market and returns the data for the newest one. */
export const fetchAts = async (
  requester: Requester,
  cacheKey: (data: Record<string, unknown>) => string,
  settings: BaseEndpointTypes['Settings'],
  { figureMarket }: { figureMarket: string },
): Promise<LegFetch> => {
  const requestConfig = {
    baseURL: settings.FIGURE_ATS_BASE_API_URL,
    url: `/v1/trades/${encodeURIComponent(figureMarket)}`,
    params: { size: 5 },
  }
  const { response, timestamps } = await requester.request<AtsTradesResponse>(
    cacheKey(requestConfig),
    requestConfig,
  )
  const { match, dirty } = getLatestMatch(response.data)
  const timestampMs = Date.parse(match.created)
  return {
    leg: {
      dirty,
      pricePercentOfPar: match.pricePercentOfPar,
      factor: match.factor,
      interestPaidPerUnit: match.interestPaid,
      matchId: match.id,
      lastTradeAt: timestampMs,
      timestampMs,
    },
    timestamps,
  }
}
