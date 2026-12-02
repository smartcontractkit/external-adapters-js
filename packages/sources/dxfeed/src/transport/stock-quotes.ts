import { ProviderResult } from '@chainlink/external-adapter-framework/util'
import { BaseEndpointTypes } from '../endpoint/stock-quotes'
import { DxLinkEvent, DxLinkTransport, DxLinkTransportTypes } from './dxlink'
import { checkProviderTime, parseNumber } from './utils'

type ParsedResult = ProviderResult<DxLinkTransportTypes<BaseEndpointTypes>>
type ParsedResponse = ParsedResult['response']

type PriceResult =
  | { kind: 'valid'; bid: number; ask: number }
  | { kind: 'invalid'; message: string }

/** The Quote event has one time per side; the quote's time is the newer side. */
const quoteTime = (event: DxLinkEvent): number | null => {
  const bidTime = parseNumber(event.bidTime)
  const askTime = parseNumber(event.askTime)
  if (bidTime === null) {
    return askTime
  }
  if (askTime === null) {
    return bidTime
  }
  return Math.max(bidTime, askTime)
}

const emitQuoteVariants = (
  base: string,
  variants: boolean[],
  normal: ParsedResponse,
  requireVolume: ParsedResponse,
): ParsedResult[] =>
  variants.flatMap((isOvernight) => [
    { params: { base, isOvernight, requireVolume: false }, response: normal },
    { params: { base, isOvernight, requireVolume: true }, response: requireVolume },
  ])

export class StockQuotesTransport extends DxLinkTransport<BaseEndpointTypes> {
  constructor() {
    super(['Quote'])
  }

  protected parseEvent(event: DxLinkEvent) {
    const base = event.eventSymbol
    const overnight = event.bidExchangeCode === 'O' && event.askExchangeCode === 'O'
    const variants = overnight ? [false, true] : [false]

    const prices = parsePrices(event)
    if (prices.kind === 'invalid') {
      const error = { statusCode: 502, errorMessage: prices.message }
      return emitQuoteVariants(base, variants, error, error)
    }

    const time = checkProviderTime(quoteTime(event))
    if (time.kind === 'invalid') {
      const error = { statusCode: 502, errorMessage: `Timestamps for ${base} are invalid.` }
      return emitQuoteVariants(base, variants, error, error)
    }

    const midPrice = (prices.bid + prices.ask) / 2
    const bidVolume = volumeOrNull(event.bidSize)
    const askVolume = volumeOrNull(event.askSize)
    const response = {
      result: null,
      data: {
        mid_price: midPrice,
        midSource: 'computed' as const,
        bid_price: prices.bid,
        bid_volume: bidVolume,
        ask_price: prices.ask,
        ask_volume: askVolume,
      },
      timestamps: {
        providerIndicatedTimeUnixMs: time.kind === 'valid' ? time.value : undefined,
      },
    }
    const requireVolumeResponse =
      bidVolume === null || askVolume === null
        ? {
            statusCode: 502,
            errorMessage: `Bid volume: ${event.bidSize} or Ask volume: ${event.askSize} for ${base} is invalid.`,
          }
        : response

    return emitQuoteVariants(base, variants, response, requireVolumeResponse)
  }
}

const parsePrices = (event: DxLinkEvent): PriceResult => {
  const bid = parseNumber(event.bidPrice)
  const ask = parseNumber(event.askPrice)
  if (
    bid === null ||
    ask === null ||
    !Number.isFinite(bid) ||
    !Number.isFinite(ask) ||
    bid <= 0 ||
    ask <= 0
  ) {
    return {
      kind: 'invalid',
      message: `Bid price: ${event.bidPrice} or Ask price: ${event.askPrice} for ${event.eventSymbol} is invalid.`,
    }
  }
  if (bid > ask) {
    return {
      kind: 'invalid',
      message: `Bid price: ${event.bidPrice} is greater than Ask price: ${event.askPrice} for ${event.eventSymbol}.`,
    }
  }
  if (!Number.isFinite((bid + ask) / 2)) {
    return {
      kind: 'invalid',
      message: `Mid price for ${event.eventSymbol} is invalid.`,
    }
  }
  return { kind: 'valid', bid, ask }
}

const volumeOrNull = (value: unknown): number | string | null => {
  const parsed = parseNumber(value)
  if (parsed === null || !Number.isFinite(parsed) || parsed < 0) {
    return null
  }
  if (typeof value === 'string') {
    const text = value.trim()
    // A whole decimal beyond the safe-integer range keeps every digit; a
    // number would round the value the provider published.
    if (/^-?\d+$/.test(text) && !Number.isSafeInteger(Number(text))) {
      return text
    }
  }
  return parsed
}

export const transport = new StockQuotesTransport()
