import { WebSocketTransport } from '@chainlink/external-adapter-framework/transports/websocket'
import { makeLogger } from '@chainlink/external-adapter-framework/util'
import { Decimal } from 'decimal.js'
import { BaseEndpointTypes } from '../endpoint/markprice'

type WsMessage = {
  egress_ts: number
  data: {
    type: string
    symbol: string
    bid_price: string
    ask_price: string
  }
}

type ErrorMessage = {
  error: {
    info: {
      failures: {
        raw: {
          symbol: string
        }
        message: string
      }[]
    }
  }
}

export type WsTransportTypes = BaseEndpointTypes & {
  Provider: {
    WsMessage: WsMessage | ErrorMessage
  }
}

const logger = makeLogger('markprice')

// A connection carries one quote mode per symbol: a USD subscription replaces a native one for the same
// symbol (verified by the vendor), so the two modes get their own transport (see the endpoint).
// - normalized (`quote_normalisation: true`): perpetuals converted to USD by the provider
// - native (`quote_normalisation: false`): books in the venue's own currency (e.g. USDT)
// The endpoint rejects requests that ask for a mode their type can't be served in
export const isNativeMode = ({ quote_normalisation }: { quote_normalisation?: boolean }) =>
  quote_normalisation === false

export class MarkPriceSocketTransport extends WebSocketTransport<WsTransportTypes> {
  constructor(venue: string, native: boolean) {
    // The request params a response belongs to, as the endpoint normalised them
    const paramsFor = (symbol: string) => ({
      base: symbol,
      exchange: venue,
      type: typeFromSymbol(symbol),
      quote_normalisation: !native,
    })

    super({
      url: (context) => `${context.adapterSettings.WS_API_ENDPOINT.replace(/\/+$/, '')}/${venue}`,
      options: (context) => ({ headers: { 'X-API-KEY': context.adapterSettings.FUTURES_API_KEY } }),
      handlers: {
        heartbeat(connection) {
          connection.send(JSON.stringify({ op: 'PING' }))
        },
        message(message) {
          if ('error' in message) {
            logger.error(`Received error message on websocket: ${JSON.stringify(message)}`)
            return message.error.info.failures.map((data) => ({
              params: paramsFor(data.raw.symbol),
              response: {
                statusCode: 502,
                errorMessage: data.message,
              },
            }))
          }
          if ('pong' in message) {
            return
          }

          if (message.data?.type !== 'TOP_OF_BOOK') {
            logger.debug(`Received unsupported message: ${JSON.stringify(message)}`)
            return
          }

          const ask = parseNumber(message.data.ask_price)
          const bid = parseNumber(message.data.bid_price)
          const time = parseNumber(message.egress_ts)
          if (isNaN(ask) || isNaN(bid) || isNaN(time) || time <= 0) {
            logger.error(`Invalid ask/bid/egress_ts in: ${JSON.stringify(message)}`)
            return
          }

          if (bid > ask) {
            logger.error(`bid > ask in: ${JSON.stringify(message)}`)
            return
          }

          return [
            {
              params: paramsFor(message.data.symbol.toUpperCase()),
              response: {
                result: null,
                data: {
                  mid: new Decimal(ask).add(bid).div(2).toNumber(),
                  ask,
                  bid,
                },
                timestamps: {
                  providerIndicatedTimeUnixMs: Math.floor(time / 1000),
                },
              },
            },
          ]
        },
      },
      builders: {
        subscribeMessage: (params) => ({ op: 'SUBSCRIBE', topics: [topic(params.base, native)] }),
        unsubscribeMessage: (params) => ({
          op: 'UNSUBSCRIBE',
          topics: [topic(params.base, native)],
        }),
      },
    })
  }
}

// Spot symbols are lo:tech's `BASE-QUOTE:SPOT` (e.g. BTC-USDT:SPOT); everything else on these venues is a perpetual
export const isSpotSymbol = (symbol: string) => symbol.toUpperCase().endsWith(':SPOT')

const typeFromSymbol = (symbol: string) =>
  isSpotSymbol(symbol) ? 'top_of_book_spot' : 'top_of_book_perps'

const topic = (symbol: string, native: boolean) => ({
  symbol,
  type: 'TOP_OF_BOOK',
  freq: 10,
  ...(!native && { quote: 'USD' }),
})

const parseNumber = (v?: string | number) => {
  if (v === undefined || v === null || String(v).trim() === '') return NaN
  const number = Number(v)
  if (!isFinite(number) || number < 0) return NaN
  return number
}
