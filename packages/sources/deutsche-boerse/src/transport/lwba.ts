import { create, fromBinary, toBinary } from '@bufbuild/protobuf'
import { TransportGenerics } from '@chainlink/external-adapter-framework/transports'
import { makeLogger } from '@chainlink/external-adapter-framework/util'
import Decimal from 'decimal.js'
import { config } from '../config'
import { BaseEndpointTypes, Market, MARKET_EUREX_MICRO, MARKETS } from '../endpoint/lwba'
import { BaseEndpointTypes as PriceBaseEndpointTypes } from '../endpoint/price'
import {
  RequestSchema,
  StreamMessageSchema,
  SubscribeSchema,
  UnsubscribeSchema,
  type StreamMessage,
} from '../gen/client_pb'
import {
  Data_MDEntryPrices_MDEntryType,
  Data_PriceTypeValue_PriceType,
  MarketDataSchema,
  type Data_MDEntryPrices,
  type Data as DataProto,
  type MarketData,
} from '../gen/md_cef_pb'
import { InstrumentQuoteCache, Quote } from './instrument-quote-cache'
import {
  decimalToNumber,
  hasEmptyQuotePrice,
  hasMidPriceSpreadFrame,
  hasSingleBidFrame,
  hasSingleOfferFrame,
  isFutureInstrument,
  isSingleTradeFrame,
  parseIsin,
  pickProviderTime,
} from './proto-utils'
import { ProtobufWsTransport } from './protobuf-wstransport'

export type WsTransportTypes = (BaseEndpointTypes | PriceBaseEndpointTypes) & {
  Provider: {
    WsMessage: Buffer
  }
}

type BaseTransportTypes = {
  Parameters: TransportGenerics['Parameters']
  Response: TransportGenerics['Response']
  Settings: TransportGenerics['Settings'] & typeof config.settings
}

const logger = makeLogger('DeutscheBoerseTransport')

export function createLwbaWsTransport<BaseEndpointTypes extends BaseTransportTypes>(
  extractData: (quote: Quote) => BaseEndpointTypes['Response']['Data'],
) {
  const cache = new InstrumentQuoteCache()
  // Track which socket is current so a delayed close/open callback from a replaced
  // socket cannot clear the new connection's cache or heartbeat.
  let activeConnection: unknown
  let subscribedOnConnection = false
  const transport = new ProtobufWsTransport<WsTransportTypes>({
    url: (context) => `${context.adapterSettings.WS_API_ENDPOINT}/stream?format=proto`,
    options: async (context) => ({
      headers: { 'X-API-Key': context.adapterSettings.API_KEY },
      followRedirects: true,
    }),
    handlers: {
      open: async (connection, context) => {
        activeConnection = connection
        subscribedOnConnection = false
        logger.info('LWBA websocket connection established')

        // Start heartbeat to keep connection alive
        transport.startCustomHeartbeat(
          context.adapterSettings.HEARTBEAT_INTERVAL_MS,
          context.adapterSettings.CACHE_MAX_AGE,
        )
      },
      error: (errorEvent) => {
        logger.error({ errorEvent }, 'LWBA websocket error')
      },
      close: (closeEvent) => {
        const closeTarget = (closeEvent as any)?.target
        if (
          (activeConnection && closeTarget && closeTarget !== activeConnection) ||
          (!activeConnection && closeTarget)
        ) {
          logger.debug('Ignoring close event from a replaced websocket connection')
          return
        }

        const code = (closeEvent as any)?.code
        const reason = (closeEvent as any)?.reason
        const wasClean = (closeEvent as any)?.wasClean
        logger.info({ code, reason, wasClean }, 'LWBA websocket closed')

        activeConnection = undefined
        subscribedOnConnection = false

        // Stop heartbeat
        transport.stopCustomHeartbeat()

        // Reset state on disconnections / interrupts
        cache.clear()
      },
      message(buf) {
        logger.debug(
          {
            payloadType: Buffer.isBuffer(buf) ? 'buffer' : typeof buf,
            byteLength: Buffer.isBuffer(buf) ? buf.byteLength : undefined,
          },
          'LWBA websocket message received',
        )

        const sm = decodeStreamMessage(buf)
        if (!sm) {
          return []
        }
        const decodedMessages = decodeMarketDataMessages(sm)
        if (!decodedMessages.length) {
          return []
        }
        transport.lastMessageReceivedAt = Date.now()

        const results: {
          params: { isin: string; market: Market }
          response: {
            result: null
            data: WsTransportTypes['Response']['Data']
            timestamps: { providerIndicatedTimeUnixMs: number }
          }
        }[] = []

        for (const { market, md } of decodedMessages) {
          const result = processMarketData(md, cache, market)
          if (!result) {
            continue
          }
          const { isin, providerTime } = result

          const quote = cache.get(market, isin)

          if (quote == null) {
            logger.error({ isin, market }, 'Quote missing from cache after processing frame')
            continue
          }
          const responseData = extractData(quote)
          if (!responseData) {
            logger.debug({ quote, isin }, 'Failed to extract response data from quote')
            continue
          }
          results.push({
            params: { isin, market },
            response: {
              result: null,
              data: responseData as WsTransportTypes['Response']['Data'],
              timestamps: { providerIndicatedTimeUnixMs: providerTime },
            },
          })
        }
        return results
      },
    },
    builders: {
      subscribeMessage: (p: { market: string; isin: string }) => {
        const firstForMarket = !cache.hasMarket(p.market)
        cache.activate(p.market, p.isin)
        if (firstForMarket || !subscribedOnConnection) {
          subscribedOnConnection = true
          const markets = cache.getMarkets()
          const req = create(RequestSchema, {
            event: 'subscribe',
            requestId: BigInt(Date.now()),
            subscribe: create(SubscribeSchema, {
              stream: markets.map((m) => ({ stream: m })),
            }),
          })
          logger.info({ markets }, 'Subscribing market streams')
          return toBinary(RequestSchema, req)
        }
        logger.debug(
          { isin: p.isin, market: p.market },
          'Instrument activated; stream already subscribed, no outbound subscribe message sent',
        )
        return undefined
      },

      unsubscribeMessage: (p: { market: string; isin: string }) => {
        cache.deactivate(p.market, p.isin)

        if (!cache.hasMarket(p.market)) {
          const req = create(RequestSchema, {
            event: 'unsubscribe',
            requestId: BigInt(Date.now()),
            unsubscribe: create(UnsubscribeSchema, {
              stream: [p.market],
            }),
          })
          logger.info({ market: p.market }, 'Unsubscribing market stream (market now empty)')
          return toBinary(RequestSchema, req)
        }
        logger.debug(
          { isin: p.isin, market: p.market },
          'Instrument deactivated; other instruments still active, no outbound unsubscribe sent',
        )
        return undefined
      },
    },
  })
  return transport
}

// --- helpers -----------------------------------------------------------------
function decodeStreamMessage(buf: Buffer): StreamMessage | null {
  try {
    return fromBinary(StreamMessageSchema, buf)
  } catch (err) {
    logger.error({ err }, 'Failed to decode Client.StreamMessage from binary')
    return null
  }
}

function processMidPriceSpreadFrame(
  dat: DataProto,
  market: string,
  isin: string,
  cache: InstrumentQuoteCache,
  providerTime: number,
): { isin: string; providerTime: number } | null {
  const pxs = dat!.Pxs

  const spreadEntries = pxs.filter(
    (entry: Data_MDEntryPrices) =>
      entry.Typ === Data_MDEntryPrices_MDEntryType.MID_PRICE &&
      entry.PxTyp?.Value === Data_PriceTypeValue_PriceType.PRICE_SPREAD &&
      entry.Px &&
      entry.Sz,
  )

  if (spreadEntries.length === 0) {
    logger.error({ market, isin }, 'No PRICE_SPREAD entries found in Pxs array')
    return null
  }

  spreadEntries.sort((a: Data_MDEntryPrices, b: Data_MDEntryPrices) => {
    const sizeA = decimalToNumber(a.Sz)
    const sizeB = decimalToNumber(b.Sz)
    return sizeA - sizeB
  })

  const lowestSpreadEntry = spreadEntries[0]
  const spread = decimalToNumber(lowestSpreadEntry.Px)
  const size = decimalToNumber(lowestSpreadEntry.Sz)

  const normalRateEntry = pxs.find(
    (entry: Data_MDEntryPrices) =>
      entry.Typ === Data_MDEntryPrices_MDEntryType.MID_PRICE &&
      entry.PxTyp?.Value === Data_PriceTypeValue_PriceType.NORMAL_RATE &&
      entry.Px,
  )

  if (!normalRateEntry) {
    logger.error({ market, isin }, 'No NORMAL_RATE entry found in Pxs array')
    return null
  }

  const mid = decimalToNumber(normalRateEntry.Px)
  const halfSpread = new Decimal(spread).div(2)
  const bidPx = new Decimal(mid).minus(halfSpread).toNumber()
  const askPx = new Decimal(mid).plus(halfSpread).toNumber()

  cache.addQuote(market, isin, bidPx, askPx, providerTime, size, size)

  logger.debug(
    { isin, bid: bidPx, ask: askPx, mid, spread, size, providerTimeUnixMs: providerTime },
    'Processed mid price + spread frame',
  )
  return { isin, providerTime }
}

function processMarketData(
  md: MarketData,
  cache: InstrumentQuoteCache,
  market: string,
): {
  isin: string
  providerTime: number
} | null {
  const isin = parseIsin(md)
  if (!isin) {
    logger.debug('ISIN not present in MarketData, ignoring message')
    return null
  }

  const quote = cache.get(market, isin)
  if (!quote) {
    logger.debug('Ignoring message for inactive instrument (not in cache)')
    return null
  }

  if (market === MARKET_EUREX_MICRO && !isFutureInstrument(md)) {
    logger.debug({ isin, market }, 'Ignoring non-FUT instrument for FUT-only market')
    return null
  }

  const dat = (md as MarketData)?.Dat
  if (!dat) {
    logger.warn('Could not parse MarketData from MarketData.Instrmt')
    return null
  }

  const providerTime = pickProviderTime(dat)
  if (isSingleTradeFrame(dat)) {
    const latestPrice = decimalToNumber(dat!.Px)
    cache.addTrade(market, isin, latestPrice, providerTime)
    logger.debug(
      { isin, latestPrice, providerTimeUnixMs: providerTime },
      'Processed single trade frame',
    )
    return { isin, providerTime }
  }

  // Handle Pxs array with MID_PRICE and PRICE_SPREAD
  if (hasMidPriceSpreadFrame(dat)) {
    return processMidPriceSpreadFrame(dat, market, isin, cache, providerTime)
  }

  // A zero bid/offer price means the venue cleared that side of the quote, not that the price is
  // 0. Drop the frame so it neither overwrites the cached quote nor produces a response.
  if (hasEmptyQuotePrice(dat)) {
    logger.debug({ isin, market }, 'Ignoring quote frame with empty (zero) bid/offer price')
    return null
  }

  if (hasSingleBidFrame(dat) && hasSingleOfferFrame(dat)) {
    const bidPx = decimalToNumber(dat!.Bid!.Px)
    const askPx = decimalToNumber(dat!.Offer!.Px)
    const bidSz = decimalToNumber(dat!.Bid!.Sz)
    const askSz = decimalToNumber(dat!.Offer!.Sz)
    cache.addQuote(market, isin, bidPx, askPx, providerTime, bidSz, askSz)
    logger.debug(
      { isin, bid: bidPx, ask: askPx, mid: (bidPx + askPx) / 2, providerTimeUnixMs: providerTime },
      'Processed single quote frame',
    )
    return { isin, providerTime }
  }
  if (hasSingleBidFrame(dat)) {
    const bidPx = decimalToNumber(dat!.Bid!.Px)
    const bidSz = decimalToNumber(dat!.Bid!.Sz)
    cache.addBid(market, isin, bidPx, providerTime, bidSz)
    logger.debug(
      { isin, bid: bidPx, providerTimeUnixMs: providerTime },
      'Processed single bid frame',
    )
    return { isin, providerTime }
  }

  if (hasSingleOfferFrame(dat)) {
    const askPx = decimalToNumber(dat!.Offer!.Px)
    const askSz = decimalToNumber(dat!.Offer!.Sz)
    cache.addAsk(market, isin, askPx, providerTime, askSz)
    logger.debug(
      { isin, ask: askPx, providerTimeUnixMs: providerTime },
      'Processed single offer frame',
    )
    return { isin, providerTime }
  }

  logger.debug({ isin, keys: Object.keys(dat ?? {}) }, 'Ignoring unsupported market data frame')
  return null
}

function decodeMarketDataMessages(sm: StreamMessage): { market: Market; md: MarketData }[] {
  const msgs = sm.messages ?? []
  if (msgs.length === 0) {
    logger.warn({ count: 0 }, 'StreamMessage had no messages')
    return []
  }
  const subs = sm.subs ?? ''
  let market: Market
  if (isMarket(subs)) {
    market = subs
  } else {
    logger.error({ subs }, 'Unsupported market/stream identifier in StreamMessage.subs')
    return []
  }
  const decoded: { market: Market; md: MarketData }[] = []
  for (const anyMsg of msgs) {
    try {
      const md = fromBinary(MarketDataSchema, anyMsg.value)
      decoded.push({ market, md })
    } catch (err) {
      logger.error({ err }, 'Failed to decode MarketData from StreamMessage')
    }
  }
  return decoded
}

function isMarket(x: string): x is Market {
  return (MARKETS as readonly string[]).includes(x)
}

export const lwbaProtobufWsTransport = createLwbaWsTransport((quote) => {
  if (
    quote.bid == null ||
    quote.ask == null ||
    quote.mid == null ||
    quote.bidSize == null ||
    quote.askSize == null
  ) {
    return undefined
  }

  return {
    bid: quote.bid,
    ask: quote.ask,
    mid: quote.mid,
    bidSize: quote.bidSize,
    askSize: quote.askSize,
  }
})
