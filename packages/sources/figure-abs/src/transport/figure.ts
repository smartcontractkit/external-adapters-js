import { Requester } from '@chainlink/external-adapter-framework/util/requester'
import { BaseEndpointTypes, LegResult } from '../endpoint/price'

export type AtsMatch = {
  created: string
  factor?: number
  id?: string
  interestPaid?: number
  price: number
  pricePercentOfPar?: number
}

export type AtsTradesResponse = { matches?: AtsMatch[] }

/** Returns the newest trade (matches are orderednewest-first), or throws if there is none or it is invalid. */
const getLatestMatch = (body: AtsTradesResponse): AtsMatch => {
  const match = body.matches?.[0]
  if (!match) throw new Error('No trades returned by Figure ATS (stale)')
  if (!Number.isFinite(Number(match.price)) || !Number.isFinite(Date.parse(match.created))) {
    throw new Error(`Invalid trade match ${match.id}`)
  }
  return match
}

/** Fetches the latest Figure ATS trades for a market and returns the data for the newest one. */
export const fetchAts = async (
  requester: Requester,
  cacheKey: (data: Record<string, unknown>) => string,
  settings: BaseEndpointTypes['Settings'],
  { figureMarket }: { figureMarket: string },
): Promise<LegResult> => {
  const requestConfig = {
    baseURL: settings.FIGURE_ATS_BASE_API_URL,
    url: `/v1/trades/${encodeURIComponent(figureMarket)}`,
    params: { size: 5 },
  }
  const { response } = await requester.request<AtsTradesResponse>(
    cacheKey(requestConfig),
    requestConfig,
  )
  const match = getLatestMatch(response.data)
  const timestampMs = Date.parse(match.created)
  return {
    dirty: match.price,
    pricePercentOfPar: match.pricePercentOfPar,
    factor: match.factor,
    interestPaidPerUnit: match.interestPaid,
    matchId: match.id,
    lastTradeAt: timestampMs,
    timestampMs,
  }
}
