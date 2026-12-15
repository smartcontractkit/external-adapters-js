import { WebSocketTransport } from '@chainlink/external-adapter-framework/transports'
import { makeLogger } from '@chainlink/external-adapter-framework/util/logger'
import { TypeFromDefinition } from '@chainlink/external-adapter-framework/validation/input-params'
import { BaseEndpointTypes } from '../endpoint/markprice'
import { buildSubscriptionMessages, toNumber } from './util'

const PERP_SOURCES: Record<string, string> = {
  binance: 'pv_01',
  bybit: 'pv_02',
  okx: 'pv_03',
  hyperliquid: 'pv_04',
  aster: 'pv_05',
  lighter: 'pv_06',
}

const SPOT_SOURCES: Record<string, string> = { binance: 'pv_07' }

// Which provider source (`pv_XX`) serves each exchange, per price type
export const PRICE_TYPES = {
  top_of_book_perps: { channel: 'perpetuals.quotes', sources: PERP_SOURCES },
  top_of_book_spot: { channel: 'perpetuals.quotes', sources: SPOT_SOURCES },
  mark_price: { channel: 'perpetuals.marks', sources: PERP_SOURCES },
}

export type PriceType = keyof typeof PRICE_TYPES

export const toDataProviderId = (exchange: string, type: PriceType): string | undefined =>
  PRICE_TYPES[type].sources[exchange]

type RequestParams = TypeFromDefinition<BaseEndpointTypes['Parameters']>

// A connection carries one mode per channel+symbol: a later subscribe replaces the earlier mode and an
// unsubscribe stops the symbol for both (verified live). So each mode gets its own transport (see the
// endpoint), which only ever sees requests of that mode:
// - normalized (`quote_normalisation: true`): USD-converted rows from the provider
// - native (`quote_normalisation: false`): source-level rows in the venue's own currency
// The endpoint rejects requests that ask for a mode their type can't be served in
export const isNativeMode = ({ quote_normalisation }: RequestParams) =>
  quote_normalisation === false

const subscribeFlags = (params: RequestParams) => {
  if (isNativeMode(params)) {
    return { sources: true, quote_mode: 'tick_by_tick' }
  }
  // quote_mode only applies to the quotes channel
  return params.type === 'mark_price'
    ? { format: 'normalized' }
    : { format: 'normalized', quote_mode: 'tick_by_tick' }
}

// Subscriptions are looked up by the source id, symbol and channel carried on each frame
const frameKey = (sourceId: string | undefined, symbol: string | undefined, channel?: string) =>
  `${sourceId?.toLowerCase()}-${symbol?.toUpperCase()}-${channel?.toLowerCase()}`

export interface WSResponse {
  type: string
  exchange: string
  contract: string
  channel: string
  // source-level (venue_quote) frames, the native mode
  source_id?: string
  symbol?: string
  ts?: number
  snapshot?: boolean
  bid: string
  mid: string
  ask: string
  heartbeat_at: string // ISO 8601 timestamp
  timestamp: string // ISO 8601 timestamp
  code?: string
  symbols?: string[]
}

export type WsTransportTypes = BaseEndpointTypes & {
  Provider: {
    WsMessage: WSResponse
  }
}

const logger = makeLogger('MarkPriceTransport')

// A price frame, whichever shape it arrived in. Numbers that are missing or unparseable are NaN, which
// fails every check in `invalidReason`
interface Frame {
  key: string
  ask: number
  bid: number
  mid: number
  time: number
}

const num = (value: string | number | undefined): number => toNumber(value) ?? NaN

// `undefined` for frames that are not a price for any subscription
const parseFrame = (message: WSResponse): Frame | undefined => {
  const ask = num(message.ask)
  const bid = num(message.bid)

  // Source-level rows (native mode): one per venue of the symbol, so most are for sources nobody asked
  // for and are dropped by the subscription lookup. The replay of the last book sent on subscribe is
  // not a live price
  if (message.type === 'venue_quote') {
    if (message.snapshot) {
      return undefined
    }
    return {
      key: frameKey(message.source_id, message.symbol, message.channel),
      ask,
      bid,
      mid: (ask + bid) / 2,
      time: num(message.ts),
    }
  }

  // Normalized rows: the mid comes from the provider, and a heartbeat re-delivery of an unchanged
  // book is dated by `heartbeat_at`
  const heartbeat = num(new Date(message.heartbeat_at).getTime())
  return {
    key: frameKey(message.exchange, message.contract, message.channel),
    ask,
    bid,
    mid: num(message.mid),
    time: heartbeat > 0 ? heartbeat : num(new Date(message.timestamp).getTime()),
  }
}

// Why a frame is not a usable price, if it is not (the prefix of the log line)
const invalidReason = ({ ask, bid, mid, time }: Frame): string | undefined => {
  if (!(ask > 0 && bid > 0 && mid > 0)) {
    return 'Invalid ask/bid/mid in:'
  }
  // all values are equal for mark price
  if (bid > mid || ask < mid) {
    return 'bid > mid or ask < mid in:'
  }
  if (!(time > 0)) {
    return 'Invalid heartbeat/timestamp in:'
  }
  return undefined
}

export class StockWebSocketTransport extends WebSocketTransport<WsTransportTypes> {
  private subscriptions = new Map<string, TypeFromDefinition<BaseEndpointTypes['Parameters']>>()

  constructor() {
    super({
      url: (context) =>
        `${context.adapterSettings.WS_API_ENDPOINT}?apiKey=${context.adapterSettings.API_KEY}`,
      handlers: {
        heartbeat(connection) {
          connection.send(JSON.stringify({ action: 'ping' }))
        },
        message: (message) => {
          if (message.type === 'system') {
            if (message.code === 'QUOTE_MODE_LIMIT') {
              const symbols = message.symbols?.join(', ') || ''
              logger.error(
                `More than 2 connections in this account, top_of_book ${symbols} may be delayed or missing`,
              )
            } else {
              logger.debug({ msg: 'Ignoring system message', message })
            }
            return
          }
          if (message.type === 'error') {
            logger.error({ msg: 'Received error message', message })
            return
          }

          const frame = parseFrame(message)
          if (frame === undefined) {
            return []
          }
          const params = this.subscriptions.get(frame.key)
          if (params === undefined) {
            logger.trace({ msg: 'Skip unsubscribed message', message })
            return []
          }
          const reason = invalidReason(frame)
          if (reason) {
            logger.error(`${reason} ${JSON.stringify(message)}`)
            return
          }

          return [
            {
              params,
              response: {
                result: null,
                data: { mid: frame.mid, ask: frame.ask, bid: frame.bid },
                timestamps: { providerIndicatedTimeUnixMs: frame.time },
              },
            },
          ]
        },
      },
      builders: {
        // De-dupe subscriptions by exchange so that two requests only differ by exchange is treated as one
        customSubscriptionMessages: (_context, subscriptions) => {
          this.subscriptions = new Map(
            subscriptions.desired.map((p) => [
              frameKey(toDataProviderId(p.exchange, p.type), p.base, PRICE_TYPES[p.type].channel),
              p,
            ]),
          )

          return buildSubscriptionMessages(subscriptions, subscriptionKey, (params, action) => ({
            action,
            channels: [PRICE_TYPES[params.type].channel],
            symbols: [params.base],
            ...(action === 'subscribe' && subscribeFlags(params)),
          }))
        },
      },
    })
  }
}

// Every request on a transport has the same mode, so the key does not need to tell the modes apart.
const subscriptionKey = (params: RequestParams) =>
  `${PRICE_TYPES[params.type].channel}:${params.base}`

export const wsTransport = new StockWebSocketTransport()
export const nativeWsTransport = new StockWebSocketTransport()
