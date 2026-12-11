import { BaseEndpointTypes } from '../endpoint/price'
import { DxLinkEvent, DxLinkEventType, DxLinkTransport } from './dxlink'
import { checkProviderTime, parseNumber } from './utils'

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
    // Only a plausible provider time may become the symbol's newest. A
    // rejected time must not hide the next valid record that arrives.
    const time = checkProviderTime(parseNumber(event.time))
    return time.kind === 'valid' ? time.value : null
  }

  protected parseEvent(event: DxLinkEvent) {
    const base = event.eventSymbol
    const price = parseNumber(event.price)
    if (price === null || !Number.isFinite(price) || price <= 0) {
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

    const time = checkProviderTime(parseNumber(event.time))
    if (time.kind === 'invalid') {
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
          result: price,
          data: { result: price },
          timestamps: {
            providerIndicatedTimeUnixMs: time.kind === 'valid' ? time.value : undefined,
          },
        },
      },
    ]
  }
}

export const transport = new PriceTransport()
