/**
 * dxLink transport: the staged handshake, the subscription deltas, the
 * keepalive, the provider error policy, COMPACT decoding, and numeric
 * normalisation. The provider replies use the recorded shape with synthetic
 * values.
 */
import { metrics } from '@chainlink/external-adapter-framework/metrics'
import { WebSocketClassProvider } from '@chainlink/external-adapter-framework/transports'
import {
  mockWebSocketProvider,
  setEnvVariables,
  TestAdapter,
} from '@chainlink/external-adapter-framework/util/testing-utils'
import FakeTimers, { type InstalledClock } from '@sinonjs/fake-timers'
import {
  DxLinkClientMessage,
  feedConfigFrame,
  feedDataFrame,
  QUOTE_FIELDS,
  quoteRow,
  RecordedSocketOptions,
  recordSocketOptions,
  requestUntil,
  ScriptedDxLinkServer,
  setDxLinkTestEnv,
  tickUntil,
  TRADE_FIELDS,
  tradeRow,
} from './fixtures'

const WS_URL = 'ws://localhost:9091/dxlink'
const CLOCK_NOW = 1710000000000
const BID_TIME = 1709999998000
const ASK_TIME = 1709999999000
const TRADE_TIME = 1709999998000
const TRADE_ETH_TIME = 1709999999000

describe('dxLink transport', () => {
  let oldEnv: NodeJS.ProcessEnv
  let server: ScriptedDxLinkServer
  let testAdapter: TestAdapter
  let clock: InstalledClock
  let socketOptions: RecordedSocketOptions[]

  const stockRequest = (base: string, extra: Record<string, unknown> = {}) => ({
    endpoint: 'stock_quotes',
    base,
    ...extra,
  })
  const priceRequest = (base: string) => ({ endpoint: 'price', base, transport: 'ws' })

  const requireConnection = (connection: number | undefined): number => {
    if (connection === undefined) {
      throw new Error('the adapter did not send a FEED_SETUP for this connection')
    }
    return connection
  }
  const stockConnection = () => requireConnection(server.connectionForFeedSetup('Quote'))
  const priceConnection = () => requireConnection(server.connectionForFeedSetup('Trade'))
  const latestPriceConnection = () =>
    requireConnection(server.latestConnectionForFeedSetup('Trade'))

  const quoteRowFrom = (eventSymbol: string) =>
    quoteRow(eventSymbol, 0, BID_TIME, ASK_TIME, 100.5, 101.5, 10, 20)

  beforeAll(async () => {
    oldEnv = JSON.parse(JSON.stringify(process.env))
    setDxLinkTestEnv(WS_URL)
    server = new ScriptedDxLinkServer(WS_URL)
    server.setFeedData('Quote', 'STOCK', [feedDataFrame('Quote', quoteRowFrom('STOCK'))])
    server.setFeedData('Trade', 'PRICE:USLF24', [
      feedDataFrame('Trade', tradeRow('Trade', 'PRICE:USLF24', TRADE_TIME, 100.25)),
    ])
    server.setFeedData('TradeETH', 'PRICE:USLF24', [
      feedDataFrame('TradeETH', tradeRow('TradeETH', 'PRICE:USLF24', TRADE_ETH_TIME, 101.25)),
    ])
    server.setFeedData('Trade', 'PRICE', [
      feedDataFrame('Trade', tradeRow('Trade', 'PRICE', TRADE_TIME, 99.25)),
    ])

    mockWebSocketProvider(WebSocketClassProvider)
    socketOptions = recordSocketOptions()
    clock = FakeTimers.install({ now: CLOCK_NOW })

    const adapter = (await import('./../../src')).adapter
    adapter.rateLimiting = undefined
    testAdapter = await TestAdapter.startWithMockedCache(adapter, {
      clock,
      testAdapter: {} as TestAdapter<never>,
    })

    await requestUntil(testAdapter, stockRequest('STOCK'), (status) => status === 200)
    await requestUntil(testAdapter, priceRequest('PRICE:USLF24'), (status) => status === 200)
  })

  afterAll(async () => {
    setEnvVariables(oldEnv)
    server.server.close()
    clock.uninstall()
    await testAdapter.api.close()
  })

  it('sends Basic auth on the clean dxLink URL', () => {
    const authorization = `Basic ${Buffer.from('test-user:test-pass').toString('base64')}`
    expect(socketOptions.length).toBeGreaterThanOrEqual(2)
    socketOptions.forEach(({ url, options }) => {
      expect(url).toBe(WS_URL)
      expect(url).not.toContain('@')
      expect(options?.headers?.Authorization).toBe(authorization)
    })
  })

  it('opens with SETUP: keepalive 60, accept 60, version 0.1-js/1.0.0', () => {
    const messages = server.messagesFor(stockConnection())
    expect(messages[0]).toMatchObject({
      type: 'SETUP',
      channel: 0,
      keepaliveTimeout: 60,
      acceptKeepaliveTimeout: 60,
      version: '0.1-js/1.0.0',
    })
  })

  it('sends CHANNEL_REQUEST for the FEED service on channel 1 with contract AUTO', () => {
    const messages = server.messagesFor(stockConnection())
    expect(messages[1]).toMatchObject({
      type: 'CHANNEL_REQUEST',
      channel: 1,
      service: 'FEED',
      parameters: { contract: 'AUTO' },
    })
  })

  it('requests the recorded COMPACT field lists per endpoint', () => {
    const stock = server.feedSetupFor(stockConnection())
    expect(stock).toMatchObject({
      type: 'FEED_SETUP',
      channel: 1,
      acceptAggregationPeriod: 1,
      acceptDataFormat: 'COMPACT',
    })
    expect(stock?.acceptEventFields).toEqual({ Quote: QUOTE_FIELDS })

    const price = server.feedSetupFor(priceConnection())
    expect(price).toMatchObject({
      type: 'FEED_SETUP',
      channel: 1,
      acceptAggregationPeriod: 1,
      acceptDataFormat: 'COMPACT',
    })
    expect(price?.acceptEventFields).toEqual({ Trade: TRADE_FIELDS, TradeETH: TRADE_FIELDS })
  })

  it('authenticates with the Basic header only and sends no AUTH frame', () => {
    server.clientFrames.forEach(({ frame }) => {
      const message = frame as DxLinkClientMessage
      expect(message.type).not.toBe('AUTH')
      expect(frame).not.toHaveProperty('token')
    })
  })

  it('opens one dxLink socket per endpoint', () => {
    expect(server.sockets.length).toBeGreaterThanOrEqual(2)
    expect(stockConnection()).not.toBe(priceConnection())
    expect(Object.keys(server.feedSetupFor(stockConnection())?.acceptEventFields ?? {})).toEqual([
      'Quote',
    ])
    expect(Object.keys(server.feedSetupFor(priceConnection())?.acceptEventFields ?? {})).toEqual(
      expect.arrayContaining(['Trade', 'TradeETH']),
    )
  })

  it('takes the first FEED_CONFIG without eventFields as readiness and subscribes after it', () => {
    const connection = stockConnection()
    const configIndex = server.frames.findIndex(
      (entry) =>
        entry.connection === connection &&
        entry.direction === 'sent' &&
        (entry.frame as { type: string }).type === 'FEED_CONFIG',
    )
    expect(configIndex).toBeGreaterThanOrEqual(0)
    expect(
      (server.frames[configIndex].frame as { eventFields?: unknown }).eventFields,
    ).toBeUndefined()

    const subscriptionIndex = server.frames.findIndex(
      (entry) =>
        entry.connection === connection &&
        entry.direction === 'received' &&
        (entry.frame as { type: string }).type === 'FEED_SUBSCRIPTION',
    )
    expect(subscriptionIndex).toBeGreaterThan(configIndex)
  })

  it('merges later per-type FEED_CONFIGs instead of replacing the field map', async () => {
    const connection = latestPriceConnection()
    const symbol = 'PRICE:USLF24'
    const newerTime = 1709999999500
    server.pushTo(connection, feedConfigFrame({ Trade: TRADE_FIELDS }))
    server.pushTo(
      connection,
      feedDataFrame('TradeETH', tradeRow('TradeETH', symbol, newerTime, 102.25)),
    )
    const { statusCode, body } = await requestUntil(
      testAdapter,
      priceRequest(symbol),
      (status, current) => status === 200 && current.result === 102.25,
    )
    expect(statusCode).toBe(200)
    expect(body.result).toBe(102.25)
  })

  it('batches Trade and TradeETH in one subscription message without empty arrays', () => {
    const priceMessages = server
      .messagesFor(priceConnection())
      .filter((message) => message.type === 'FEED_SUBSCRIPTION')
    const initial = priceMessages.find((message) =>
      (message.add ?? []).some((entry) => entry.symbol === 'PRICE:USLF24'),
    )
    expect(initial?.add).toEqual(
      expect.arrayContaining([
        { symbol: 'PRICE:USLF24', type: 'Trade' },
        { symbol: 'PRICE:USLF24', type: 'TradeETH' },
      ]),
    )
    server.clientFrames.forEach(({ frame }) => {
      const message = frame as DxLinkClientMessage
      if (message.type === 'FEED_SUBSCRIPTION') {
        expect(message.add === undefined || message.add.length > 0).toBe(true)
        expect(message.remove === undefined || message.remove.length > 0).toBe(true)
      }
    })
    expect(server.invalidSubscriptionMessages).toEqual([])
  })

  it('subscribes Trade and TradeETH for :USLF24 and Trade only for a bare ticker', async () => {
    server.setFeedData('Trade', 'BARE', [
      feedDataFrame('Trade', tradeRow('Trade', 'BARE', TRADE_TIME, 99.25)),
    ])
    await requestUntil(testAdapter, priceRequest('BARE'), (status) => status === 200)
    const added = server.added()
    expect(added).toEqual(
      expect.arrayContaining([
        { symbol: 'PRICE:USLF24', type: 'Trade' },
        { symbol: 'PRICE:USLF24', type: 'TradeETH' },
        { symbol: 'BARE', type: 'Trade' },
      ]),
    )
    expect(added.some((entry) => entry.symbol === 'BARE' && entry.type === 'TradeETH')).toBe(false)
  })

  it('subscribes the post-override base exactly, including the venue suffixes', async () => {
    const symbols = ['S:USLF24', 'S:OCEA', 'S:XNYM']
    for (const base of symbols) {
      await testAdapter.request(stockRequest(base))
    }
    const added = server.added()
    symbols.forEach((base) => {
      expect(added).toContainEqual({ symbol: base, type: 'Quote' })
    })
  })

  it('removes a stale symbol only when no desired param set still needs it', async () => {
    server.setFeedData('Quote', 'REMOVE_ME', [feedDataFrame('Quote', quoteRowFrom('REMOVE_ME'))])
    server.setFeedData('Quote', 'KEEP_ME', [feedDataFrame('Quote', quoteRowFrom('KEEP_ME'))])
    await requestUntil(testAdapter, stockRequest('REMOVE_ME'), (status) => status === 200)
    await requestUntil(testAdapter, stockRequest('KEEP_ME'), (status) => status === 200)

    await clock.tickAsync(55000)
    await requestUntil(
      testAdapter,
      stockRequest('KEEP_ME', { requireVolume: true }),
      (status) => status === 200,
    )
    await clock.tickAsync(6000)

    const removed = server.removed()
    expect(removed).toContainEqual({ symbol: 'REMOVE_ME', type: 'Quote' })
    expect(removed).not.toContainEqual({ symbol: 'KEEP_ME', type: 'Quote' })
  })

  it('sends KEEPALIVE on channel 0 every WS_HEARTBEAT_INTERVAL_MS and ignores server KEEPALIVE', async () => {
    expect(
      (testAdapter.adapter.config.settings as unknown as Record<string, number>)
        .WS_HEARTBEAT_INTERVAL_MS,
    ).toBe(10000)
    const connection = stockConnection()
    const openedAt = server.connectionOpenedAt[connection]
    const keepalives = () =>
      server.clientFrames
        .filter(
          (entry) =>
            entry.connection === connection &&
            (entry.frame as { type: string }).type === 'KEEPALIVE',
        )
        .map((entry) => ({ at: entry.at, frame: entry.frame as { channel: number } }))

    const before = keepalives().length
    await clock.tickAsync(25000)
    const all = keepalives()
    expect(all.length - before).toBeGreaterThanOrEqual(2)
    all.forEach(({ frame }) => expect(frame.channel).toBe(0))
    for (let index = 1; index < all.length; index += 1) {
      expect(all[index].at - all[index - 1].at).toBe(10000)
    }
    expect(all[0].at - openedAt).toBeGreaterThanOrEqual(9000)

    const cacheBefore = testAdapter.mockCache?.cache.size
    server.pushTo(connection, { type: 'KEEPALIVE', channel: 0 })
    await clock.tickAsync(1000)
    expect(testAdapter.mockCache?.cache.size).toBe(cacheBefore)
  })

  it('counts every ERROR type, reconnects on TIMEOUT and stays connected on the other five', async () => {
    const connection = latestPriceConnection()
    const symbol = 'ERRORS:USLF24'
    server.setFeedData('Trade', symbol, [
      feedDataFrame('Trade', tradeRow('Trade', symbol, TRADE_TIME, 100.25)),
    ])
    await requestUntil(testAdapter, priceRequest(symbol), (status) => status === 200)

    type CounterSnapshot = {
      values: { labels: { message?: string }; value: number }[]
    }
    const wsErrors = metrics.get('wsConnectionErrors') as unknown as {
      get: () => Promise<CounterSnapshot>
    }
    const errorCount = async (message: string) => {
      const snapshot = await wsErrors.get()
      return snapshot.values
        .filter((value) => value.labels.message === message)
        .reduce((sum, value) => sum + value.value, 0)
    }

    const setupsBefore = server.countByType('SETUP')
    const cacheBefore = testAdapter.mockCache?.cache.size
    const informational = [
      'UNSUPPORTED_PROTOCOL',
      'UNAUTHORIZED',
      'INVALID_MESSAGE',
      'BAD_ACTION',
      'UNKNOWN',
    ]
    for (const error of informational) {
      const before = await errorCount(error)
      server.pushTo(connection, { type: 'ERROR', channel: 0, error, message: 'test' })
      await clock.tickAsync(1500)
      expect(await errorCount(error)).toBe(before + 1)
    }
    expect(server.countByType('SETUP')).toBe(setupsBefore)
    expect(testAdapter.mockCache?.cache.size).toBe(cacheBefore)

    const timeoutBefore = await errorCount('TIMEOUT')
    server.pushTo(connection, { type: 'ERROR', channel: 0, error: 'TIMEOUT', message: 'test' })
    expect(
      await tickUntil(testAdapter, () => server.countByType('SETUP') > setupsBefore, 30000),
    ).toBe(true)
    expect(await errorCount('TIMEOUT')).toBe(timeoutBefore + 1)
  })

  it('closes the socket on CHANNEL_CLOSED and the framework reconnects and resubscribes', async () => {
    const connection = latestPriceConnection()
    const symbol = 'CLOSED:USLF24'
    server.setFeedData('Trade', symbol, [
      feedDataFrame('Trade', tradeRow('Trade', symbol, TRADE_TIME, 103.25)),
    ])
    await requestUntil(testAdapter, priceRequest(symbol), (status) => status === 200)

    const setupsBefore = server.countByType('SETUP')
    const addsBefore = server.added().filter((entry) => entry.symbol === symbol).length
    server.pushTo(connection, { type: 'CHANNEL_CLOSED', channel: 1 })
    const reconnected = await tickUntil(
      testAdapter,
      () =>
        server.countByType('SETUP') > setupsBefore &&
        server.added().filter((entry) => entry.symbol === symbol).length > addsBefore,
      30000,
    )
    expect(reconnected).toBe(true)
  })

  it('drops the trailing partial COMPACT record', async () => {
    const symbol = 'PARTIAL'
    const full = quoteRow(symbol, 0, BID_TIME, ASK_TIME, 100.5, 101.5, 10, 20)
    const partial = quoteRow('PARTIAL_JUNK', 0, BID_TIME, ASK_TIME, 1, 2, 3, 4).slice(0, 5)
    server.setFeedData('Quote', symbol, [feedDataFrame('Quote', [...full, ...partial])])
    const { statusCode, body } = await requestUntil(
      testAdapter,
      stockRequest(symbol),
      (status) => status === 200,
    )
    expect(statusCode).toBe(200)
    expect((body.data as { bid_price: number }).bid_price).toBe(100.5)
  })

  it('strips null bytes from string fields', async () => {
    const symbol = 'NULLBYTE'
    server.setFeedData('Quote', symbol, [feedDataFrame('Quote', quoteRowFrom('NULL\u0000BYTE'))])
    const { statusCode, body } = await requestUntil(
      testAdapter,
      stockRequest(symbol),
      (status) => status === 200,
    )
    expect(statusCode).toBe(200)
    expect((body.data as { bid_price: number }).bid_price).toBe(100.5)
  })

  it('rejects a non-finite core field and keeps an auxiliary non-finite value out of the result', async () => {
    server.setFeedData('Trade', 'NAN_CORE', [
      feedDataFrame('Trade', tradeRow('Trade', 'NAN_CORE', TRADE_TIME, 'NaN')),
    ])
    const core = await requestUntil(
      testAdapter,
      priceRequest('NAN_CORE'),
      (status) => status === 502,
    )
    expect(core.statusCode).toBe(502)
    expect(core.body.result).toBeUndefined()

    server.setFeedData('Trade', 'NAN_AUX', [
      feedDataFrame('Trade', tradeRow('Trade', 'NAN_AUX', TRADE_TIME, 100.25, 'NaN')),
    ])
    const auxiliary = await requestUntil(
      testAdapter,
      priceRequest('NAN_AUX'),
      (status) => status === 200,
    )
    expect(auxiliary.statusCode).toBe(200)
    expect(auxiliary.body.result).toBe(100.25)
  })

  it('rejects a present-but-NaN Trade time instead of publishing it', async () => {
    server.setFeedData('Trade', 'NAN_TIME', [
      feedDataFrame('Trade', tradeRow('Trade', 'NAN_TIME', 'NaN', 100.25)),
    ])
    const response = await requestUntil(
      testAdapter,
      priceRequest('NAN_TIME'),
      (status) => status === 502,
    )
    expect(response.statusCode).toBe(502)
    expect(response.body.result).toBeUndefined()
    expect(response.body.data).toBeUndefined()
    expect(response.body.errorMessage).toBe('Time: NaN for NAN_TIME is invalid.')
  })

  it('rejects a present-but-NaN Quote time instead of publishing it', async () => {
    server.setFeedData('Quote', 'NAN_QUOTE_TIME', [
      feedDataFrame('Quote', quoteRow('NAN_QUOTE_TIME', 0, BID_TIME, 'NaN', 100.5, 101.5, 10, 20)),
    ])
    const response = await requestUntil(
      testAdapter,
      stockRequest('NAN_QUOTE_TIME'),
      (status) => status === 502,
    )
    expect(response.statusCode).toBe(502)
    expect(response.body.data).toBeUndefined()
    expect(response.body.errorMessage).toBe('Timestamps for NAN_QUOTE_TIME are invalid.')
  })

  it('parses numeric strings with the standard number grammar', async () => {
    const cases: [string, unknown, number][] = [
      ['GRAMMAR_DECIMAL', '101.25', 101.25],
      ['GRAMMAR_EXPONENT', '1.5e2', 150],
      ['GRAMMAR_NEGATIVE_EXPONENT', '1e-2', 0.01],
      ['GRAMMAR_NUMBER', 101.25, 101.25],
      ['GRAMMAR_INTEGER', '101', 101],
    ]
    for (const [symbol, price, expected] of cases) {
      server.setFeedData('Trade', symbol, [
        feedDataFrame('Trade', tradeRow('Trade', symbol, TRADE_TIME, price)),
      ])
      const { statusCode, body } = await requestUntil(
        testAdapter,
        priceRequest(symbol),
        (status) => status === 200,
      )
      expect(statusCode).toBe(200)
      expect(body.result).toBe(expected)
    }
  })

  it('treats null, empty and whitespace as null and invalid text as invalid', async () => {
    const auxiliary: [string, unknown][] = [
      ['AUX_NULL', null],
      ['AUX_EMPTY', ''],
      ['AUX_SPACE', ' '],
      ['AUX_TEXT', 'abc'],
      ['AUX_THOUSANDS', '1,234.5'],
      ['AUX_HEX', '0x10'],
      ['AUX_PLUS', '+10'],
      ['AUX_BOOLEAN', true],
    ]
    for (const [symbol, bidSize] of auxiliary) {
      server.setFeedData('Quote', symbol, [
        feedDataFrame('Quote', quoteRow(symbol, 0, BID_TIME, ASK_TIME, 100.5, 101.5, bidSize, 20)),
      ])
      const { statusCode, body } = await requestUntil(
        testAdapter,
        stockRequest(symbol),
        (status) => status === 200,
      )
      expect(statusCode).toBe(200)
      expect((body.data as { bid_volume: unknown }).bid_volume).toBeNull()
    }

    const core: [string, unknown][] = [
      ['CORE_EMPTY', ''],
      ['CORE_SPACE', ' '],
      ['CORE_TEXT', 'abc'],
      ['CORE_THOUSANDS', '1,234.5'],
      ['CORE_HEX', '0x10'],
      ['CORE_PLUS', '+101.25'],
    ]
    for (const [symbol, bidPrice] of core) {
      server.setFeedData('Quote', symbol, [
        feedDataFrame('Quote', quoteRow(symbol, 0, BID_TIME, ASK_TIME, bidPrice, 101.5, 10, 20)),
      ])
      const { statusCode, body } = await requestUntil(
        testAdapter,
        stockRequest(symbol),
        (status) => status === 502,
      )
      expect(statusCode).toBe(502)
      expect(body.data).toBeUndefined()
    }
  })

  it('keeps the scale of a decimal or exponent value', async () => {
    const cases: [string, string, number][] = [
      ['SCALE_DECIMAL', '100.5', 100.5],
      ['SCALE_EXPONENT', '1.005e2', 100.5],
    ]
    for (const [symbol, price, expected] of cases) {
      server.setFeedData('Trade', symbol, [
        feedDataFrame('Trade', tradeRow('Trade', symbol, TRADE_TIME, price)),
      ])
      const { statusCode, body } = await requestUntil(
        testAdapter,
        priceRequest(symbol),
        (status) => status === 200,
      )
      expect(statusCode).toBe(200)
      expect(body.result).toBe(expected)
    }
  })

  const indicatedTime = (body: Record<string, unknown>): number | undefined =>
    (body.timestamps as { providerIndicatedTimeUnixMs?: number } | undefined)
      ?.providerIndicatedTimeUnixMs

  const requestPriceTime = async (symbol: string, time: unknown) => {
    server.setFeedData('Trade', symbol, [
      feedDataFrame('Trade', tradeRow('Trade', symbol, time, 100.25)),
    ])
    return requestUntil(
      testAdapter,
      priceRequest(symbol),
      (status) => status === 200 || status === 502,
    )
  }

  const requestQuoteTime = async (symbol: string, bidTime: unknown, askTime: unknown) => {
    server.setFeedData('Quote', symbol, [
      feedDataFrame('Quote', quoteRow(symbol, 0, bidTime, askTime, 100.5, 101.5, 10, 20)),
    ])
    return requestUntil(
      testAdapter,
      stockRequest(symbol),
      (status) => status === 200 || status === 502,
    )
  }

  it('serves a Trade time at the epoch floor and rejects one below it', async () => {
    const floor = await requestPriceTime('TIME_FLOOR_OK', 946684800000)
    expect(floor.statusCode).toBe(200)
    expect(floor.body.result).toBe(100.25)
    expect(indicatedTime(floor.body)).toBe(946684800000)

    const below = await requestPriceTime('TIME_FLOOR_BELOW', 946684799999)
    expect(below.statusCode).toBe(502)
    expect(below.body.result).toBeUndefined()
    expect(below.body.data).toBeUndefined()
    expect(below.body.errorMessage).toBe('Time: 946684799999 for TIME_FLOOR_BELOW is invalid.')
  })

  it('rejects zero and negative Trade times', async () => {
    const zero = await requestPriceTime('TIME_ZERO', 0)
    expect(zero.statusCode).toBe(502)
    expect(zero.body.data).toBeUndefined()
    expect(zero.body.errorMessage).toBe('Time: 0 for TIME_ZERO is invalid.')

    const negative = await requestPriceTime('TIME_NEGATIVE', -1)
    expect(negative.statusCode).toBe(502)
    expect(negative.body.data).toBeUndefined()
    expect(negative.body.errorMessage).toBe('Time: -1 for TIME_NEGATIVE is invalid.')
  })

  it('serves a Trade time exactly five seconds ahead and rejects one millisecond more', async () => {
    const connection = priceConnection()
    const now = Number(clock.now)
    const accepted = now + 5000
    server.pushTo(
      connection,
      feedDataFrame('Trade', tradeRow('Trade', 'TIME_FUTURE_EDGE_OK', accepted, 100.25)),
    )
    const inside = await requestUntil(
      testAdapter,
      priceRequest('TIME_FUTURE_EDGE_OK'),
      (status) => status === 200,
    )
    expect(inside.statusCode).toBe(200)
    expect(indicatedTime(inside.body)).toBe(accepted)

    const rejected = now + 5001
    server.pushTo(
      connection,
      feedDataFrame('Trade', tradeRow('Trade', 'TIME_FUTURE_EDGE_BAD', rejected, 100.25)),
    )
    const beyond = await requestUntil(
      testAdapter,
      priceRequest('TIME_FUTURE_EDGE_BAD'),
      (status) => status === 502,
    )
    expect(beyond.statusCode).toBe(502)
    expect(beyond.body.data).toBeUndefined()
    expect(beyond.body.errorMessage).toBe(`Time: ${rejected} for TIME_FUTURE_EDGE_BAD is invalid.`)
  })

  it('serves a Trade time at the year-2100 limit and rejects one millisecond above it', async () => {
    const connection = priceConnection()
    const testNow = Number(clock.now)
    try {
      clock.setSystemTime(4102444800000)
      server.pushTo(
        connection,
        feedDataFrame('Trade', tradeRow('Trade', 'TIME_LIMIT_OK', 4102444800000, 100.25)),
      )
      server.pushTo(
        connection,
        feedDataFrame('Trade', tradeRow('Trade', 'TIME_LIMIT_ABOVE', 4102444800001, 100.25)),
      )
    } finally {
      clock.setSystemTime(testNow)
    }

    const atLimit = await requestUntil(
      testAdapter,
      priceRequest('TIME_LIMIT_OK'),
      (status) => status === 200,
    )
    expect(atLimit.statusCode).toBe(200)
    expect(indicatedTime(atLimit.body)).toBe(4102444800000)

    const above = await requestUntil(
      testAdapter,
      priceRequest('TIME_LIMIT_ABOVE'),
      (status) => status === 502,
    )
    expect(above.statusCode).toBe(502)
    expect(above.body.data).toBeUndefined()
    expect(above.body.errorMessage).toBe('Time: 4102444800001 for TIME_LIMIT_ABOVE is invalid.')
  })

  it('serves max(bidTime, askTime) at the epoch floor and rejects a time below it', async () => {
    const floor = await requestQuoteTime('QUOTE_TIME_FLOOR_OK', 946684799000, 946684800000)
    expect(floor.statusCode).toBe(200)
    expect(indicatedTime(floor.body)).toBe(946684800000)

    const below = await requestQuoteTime('QUOTE_TIME_FLOOR_BELOW', 946684799999, 946684799999)
    expect(below.statusCode).toBe(502)
    expect(below.body.data).toBeUndefined()
    expect(below.body.errorMessage).toBe('Timestamps for QUOTE_TIME_FLOOR_BELOW are invalid.')
  })

  it('uses the present side when one Quote time is absent', async () => {
    const bidAbsent = await requestQuoteTime('QUOTE_TIME_BID_ABSENT', null, ASK_TIME)
    expect(bidAbsent.statusCode).toBe(200)
    expect(indicatedTime(bidAbsent.body)).toBe(ASK_TIME)

    const askAbsent = await requestQuoteTime('QUOTE_TIME_ASK_ABSENT', BID_TIME, null)
    expect(askAbsent.statusCode).toBe(200)
    expect(indicatedTime(askAbsent.body)).toBe(BID_TIME)
  })

  it('serves a Quote time exactly five seconds ahead and rejects one millisecond more', async () => {
    const connection = stockConnection()
    const now = Number(clock.now)
    const accepted = now + 5000
    server.pushTo(
      connection,
      feedDataFrame(
        'Quote',
        quoteRow('QUOTE_TIME_FUTURE_EDGE_OK', 0, BID_TIME, accepted, 100.5, 101.5, 10, 20),
      ),
    )
    const inside = await requestUntil(
      testAdapter,
      stockRequest('QUOTE_TIME_FUTURE_EDGE_OK'),
      (status) => status === 200,
    )
    expect(inside.statusCode).toBe(200)
    expect(indicatedTime(inside.body)).toBe(accepted)

    const rejected = now + 5001
    server.pushTo(
      connection,
      feedDataFrame(
        'Quote',
        quoteRow('QUOTE_TIME_FUTURE_EDGE_BAD', 0, BID_TIME, rejected, 100.5, 101.5, 10, 20),
      ),
    )
    const beyond = await requestUntil(
      testAdapter,
      stockRequest('QUOTE_TIME_FUTURE_EDGE_BAD'),
      (status) => status === 502,
    )
    expect(beyond.statusCode).toBe(502)
    expect(beyond.body.data).toBeUndefined()
    expect(beyond.body.errorMessage).toBe('Timestamps for QUOTE_TIME_FUTURE_EDGE_BAD are invalid.')
  })

  it('serves a Quote time at the year-2100 limit and rejects one millisecond above it', async () => {
    const connection = stockConnection()
    const testNow = Number(clock.now)
    try {
      clock.setSystemTime(4102444800000)
      server.pushTo(
        connection,
        feedDataFrame(
          'Quote',
          quoteRow('QUOTE_TIME_LIMIT_OK', 0, 4102444800000, 4102444800000, 100.5, 101.5, 10, 20),
        ),
      )
      server.pushTo(
        connection,
        feedDataFrame(
          'Quote',
          quoteRow('QUOTE_TIME_LIMIT_ABOVE', 0, 4102444800000, 4102444800001, 100.5, 101.5, 10, 20),
        ),
      )
    } finally {
      clock.setSystemTime(testNow)
    }

    const atLimit = await requestUntil(
      testAdapter,
      stockRequest('QUOTE_TIME_LIMIT_OK'),
      (status) => status === 200,
    )
    expect(atLimit.statusCode).toBe(200)
    expect(indicatedTime(atLimit.body)).toBe(4102444800000)

    const above = await requestUntil(
      testAdapter,
      stockRequest('QUOTE_TIME_LIMIT_ABOVE'),
      (status) => status === 502,
    )
    expect(above.statusCode).toBe(502)
    expect(above.body.data).toBeUndefined()
    expect(above.body.errorMessage).toBe('Timestamps for QUOTE_TIME_LIMIT_ABOVE are invalid.')
  })

  it('accepts an absent Trade time and leaves the provider timestamp unset', async () => {
    const response = await requestPriceTime('TIME_ABSENT', null)
    expect(response.statusCode).toBe(200)
    expect(response.body.result).toBe(100.25)
    expect(indicatedTime(response.body)).toBeUndefined()
  })

  it('advances the newest price time only for a Trade that is served despite a future time', async () => {
    const connection = latestPriceConnection()
    const symbol = 'GUARD_FUTURE'
    const now = Number(clock.now)
    const future = now + 60000
    const valid = now - 1000

    server.pushTo(connection, feedDataFrame('Trade', tradeRow('Trade', symbol, future, 100)))
    const rejected = await requestUntil(
      testAdapter,
      priceRequest(symbol),
      (status) => status === 502,
    )
    expect(rejected.statusCode).toBe(502)
    expect(rejected.body.errorMessage).toBe(`Time: ${future} for ${symbol} is invalid.`)

    server.pushTo(connection, feedDataFrame('Trade', tradeRow('Trade', symbol, valid, 101)))
    const served = await requestUntil(testAdapter, priceRequest(symbol), (status) => status === 200)
    expect(served.statusCode).toBe(200)
    expect(served.body.result).toBe(101)
    expect(indicatedTime(served.body)).toBe(valid)
  })

  it('advances the newest price time only for a Trade that is served despite an out-of-range time', async () => {
    const connection = latestPriceConnection()
    const symbol = 'GUARD_LIMIT'
    const testNow = Number(clock.now)
    const limit = 4102444800000

    try {
      clock.setSystemTime(limit)
      server.pushTo(
        connection,
        feedDataFrame('Trade', tradeRow('Trade', symbol, limit + 1, 100.25)),
      )
    } finally {
      clock.setSystemTime(testNow)
    }
    const rejected = await requestUntil(
      testAdapter,
      priceRequest(symbol),
      (status) => status === 502,
    )
    expect(rejected.statusCode).toBe(502)
    expect(rejected.body.errorMessage).toBe(`Time: ${limit + 1} for ${symbol} is invalid.`)

    try {
      clock.setSystemTime(limit)
      server.pushTo(connection, feedDataFrame('Trade', tradeRow('Trade', symbol, limit, 101)))
    } finally {
      clock.setSystemTime(testNow)
    }
    const served = await requestUntil(testAdapter, priceRequest(symbol), (status) => status === 200)
    expect(served.statusCode).toBe(200)
    expect(served.body.result).toBe(101)
    expect(indicatedTime(served.body)).toBe(limit)
  })

  const rejectedPrices: [string, string, unknown][] = [
    ['zero', 'GUARD_PRICE_ZERO', 0],
    ['non-finite', 'GUARD_PRICE_NAN', 'NaN'],
  ]

  it.each(rejectedPrices)(
    'advances the newest price time only for a Trade that is served despite a %s price',
    async (_name, symbol, price) => {
      const connection = latestPriceConnection()
      const now = Number(clock.now)
      const rejectedTime = now - 2000
      const validTime = now - 3000

      server.pushTo(
        connection,
        feedDataFrame('Trade', tradeRow('Trade', symbol, rejectedTime, price)),
      )
      const rejected = await requestUntil(
        testAdapter,
        priceRequest(symbol),
        (status) => status === 502,
      )
      expect(rejected.statusCode).toBe(502)
      expect(rejected.body.errorMessage).toBe(`Price: ${price} for ${symbol} is invalid.`)

      server.pushTo(connection, feedDataFrame('Trade', tradeRow('Trade', symbol, validTime, 101)))
      const served = await requestUntil(
        testAdapter,
        priceRequest(symbol),
        (status) => status === 200,
      )
      expect(served.statusCode).toBe(200)
      expect(served.body.result).toBe(101)
      expect(indicatedTime(served.body)).toBe(validTime)
    },
  )

  it('treats an omitted Quote size as null and rejects it with requireVolume', async () => {
    const connection = stockConnection()
    const symbol = 'SIZE_ABSENT'
    server.pushTo(
      connection,
      feedConfigFrame({
        Quote: [
          'eventType',
          'eventSymbol',
          'eventTime',
          'bidTime',
          'askTime',
          'bidPrice',
          'askPrice',
        ],
      }),
    )
    server.pushTo(
      connection,
      feedDataFrame('Quote', ['Quote', symbol, 0, BID_TIME, ASK_TIME, 100.5, 101.5]),
    )

    const normal = await requestUntil(testAdapter, stockRequest(symbol), (status) => status === 200)
    expect(normal.statusCode).toBe(200)
    expect(normal.body.data).toMatchObject({
      mid_price: 101,
      bid_price: 100.5,
      ask_price: 101.5,
      bid_volume: null,
      ask_volume: null,
    })

    const required = await requestUntil(
      testAdapter,
      stockRequest(symbol, { requireVolume: true }),
      (status) => status === 502,
    )
    expect(required.statusCode).toBe(502)
    expect(required.body.data).toBeUndefined()
    expect(required.body.errorMessage).toBe(
      'Bid volume: undefined or Ask volume: undefined for SIZE_ABSENT is invalid.',
    )
  })
})
