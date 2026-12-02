import { BaseEndpointTypes } from '../endpoint/price'
import { DxLinkEvent, DxLinkEventType, DxLinkTransport } from './dxlink'
import { checkProviderTime, parseNumber } from './utils'

type CheckedPriceEvent =
  | { kind: 'invalid-price' }
  | { kind: 'invalid-time' }
  | { kind: 'valid'; price: number; time: ReturnType<typeof checkProviderTime> }

/**
 * The price and time checks that decide whether a Trade or TradeETH record is
 * served. The newest-time guard and the response parser both use this result,
 * so a record that the parser rejects never advances the guard.
 */
const checkPriceEvent = (event: DxLinkEvent): CheckedPriceEvent => {
  const price = parseNumber(event.price)
  if (price === null || !Number.isFinite(price) || price <= 0) {
    return { kind: 'invalid-price' }
  }
  const time = checkProviderTime(parseNumber(event.time))
  if (time.kind === 'invalid') {
    return { kind: 'invalid-time' }
  }
  return { kind: 'valid', price, time }
}

// Session-agnostic by design: price has no session parameter, so the newest
// provider time wins across Trade and TradeETH. After a restart a regular
// Trade can be served to an extended/overnight stream until the newer TradeETH
// replay arrives; the reconnect snapshot burst closes that window. This is
// incumbent behaviour, not a regression.
class PriceTransport extends DxLinkTransport<BaseEndpointTypes> {
  constructor() {
    // Negotiate both field sets; eventTypesForSymbol gates the subscriptions.
    super(['Trade', 'TradeETH'])
  }

  protected eventTypesForSymbol(symbol: string): DxLinkEventType[] {
    // Match the incumbent: :USLF24 gets Trade + TradeETH; bare tickers get Trade.
    return symbol.toUpperCase().includes(':USLF24') ? ['Trade', 'TradeETH'] : ['Trade']
  }

  protected eventTimeOf(event: DxLinkEvent): number | null {
    // Only a record that is served may define the symbol's newest time. A
    // rejected record must not hide the next valid record that arrives.
    const checked = checkPriceEvent(event)
    return checked.kind === 'valid' && checked.time.kind === 'valid' ? checked.time.value : null
  }

  protected parseEvent(event: DxLinkEvent) {
    const base = event.eventSymbol
    const checked = checkPriceEvent(event)
    if (checked.kind === 'invalid-price') {
      return [
        {
          params: { base },
          response: {
            statusCode: 502,
            errorMessage: `Price: ${event.price} for ${base} is invalid.`,
          },
        },
      ]
    }

    if (checked.kind === 'invalid-time') {
      return [
        {
          params: { base },
          response: {
            statusCode: 502,
            errorMessage: `Time: ${event.time} for ${base} is invalid.`,
          },
        },
      ]
    }

    return [
      {
        params: { base },
        response: {
          result: checked.price,
          data: { result: checked.price },
          timestamps: {
            providerIndicatedTimeUnixMs:
              checked.time.kind === 'valid' ? checked.time.value : undefined,
          },
        },
      },
    ]
  }
}

export const transport = new PriceTransport()
