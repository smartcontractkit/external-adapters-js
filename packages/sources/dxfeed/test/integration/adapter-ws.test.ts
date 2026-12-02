/**
 * dxLink endpoint responses. The provider frames use the recorded shape with
 * synthetic values; the assertions are the response of the adapter.
 */
import { WebSocketClassProvider } from '@chainlink/external-adapter-framework/transports'
import {
  mockWebSocketProvider,
  setEnvVariables,
  TestAdapter,
} from '@chainlink/external-adapter-framework/util/testing-utils'
import FakeTimers, { type InstalledClock } from '@sinonjs/fake-timers'
import {
  feedConfigFrame,
  feedDataFrame,
  quoteRow,
  requestUntil,
  ScriptedDxLinkServer,
  setDxLinkTestEnv,
  tradeRow,
} from '../unit/fixtures'

const WS_URL = 'ws://localhost:9090/dxlink'
const CLOCK_NOW = 1710000000000

const BID_TIME = 1709999998000
const ASK_TIME = 1709999999000
const TRADE_TIME = 1709999998000
const TRADE_ETH_TIME = 1709999999000

describe('dxLink endpoint responses', () => {
  let oldEnv: NodeJS.ProcessEnv
  let server: ScriptedDxLinkServer
  let testAdapter: TestAdapter
  let clock: InstalledClock

  const stockRequest = (base: string, extra: Record<string, unknown> = {}) => ({
    endpoint: 'stock_quotes',
    base,
    ...extra,
  })
  const priceRequest = (base: string) => ({ endpoint: 'price', base, transport: 'ws' })

  const waitFor = (request: object, done: (statusCode: number) => boolean) =>
    requestUntil(testAdapter, request, done)

  beforeAll(async () => {
    oldEnv = JSON.parse(JSON.stringify(process.env))
    setDxLinkTestEnv(WS_URL)
    server = new ScriptedDxLinkServer(WS_URL)
    mockWebSocketProvider(WebSocketClassProvider)
    clock = FakeTimers.install({ now: CLOCK_NOW })

    const adapter = (await import('./../../src')).adapter
    adapter.rateLimiting = undefined
    testAdapter = await TestAdapter.startWithMockedCache(adapter, {
      clock,
      testAdapter: {} as TestAdapter<never>,
    })
  })

  afterAll(async () => {
    setEnvVariables(oldEnv)
    server.server.close()
    clock.uninstall()
    await testAdapter.api.close()
  })

  it('serves stock_quotes over the dxLink websocket', async () => {
    const symbol = 'QUOTE'
    server.setFeedData('Quote', symbol, [
      feedDataFrame('Quote', quoteRow(symbol, 0, BID_TIME, ASK_TIME, 100.5, 101.5, 10, 20)),
    ])
    const { statusCode, body } = await waitFor(stockRequest(symbol), (status) => status === 200)
    expect(statusCode).toBe(200)
    expect(body.result).toBeNull()
    expect(body.data).toMatchObject({
      mid_price: 101,
      midSource: 'computed',
      bid_price: 100.5,
      ask_price: 101.5,
      bid_volume: 10,
      ask_volume: 20,
    })
    expect(body).toMatchSnapshot()
  })

  it('uses max(bidTime, askTime) for the stock_quotes provider time', async () => {
    const symbol = 'QUOTE_TIME'
    const bidTime = 1709999998500
    const askTime = 1709999999500
    server.setFeedData('Quote', symbol, [
      feedDataFrame('Quote', quoteRow(symbol, 0, bidTime, askTime, 100.5, 101.5, 10, 20)),
    ])
    const { statusCode, body } = await waitFor(stockRequest(symbol), (status) => status === 200)
    expect(statusCode).toBe(200)
    expect(
      (body.timestamps as { providerIndicatedTimeUnixMs: number }).providerIndicatedTimeUnixMs,
    ).toBe(askTime)
    expect(body).toMatchSnapshot()
  })

  const oneSided: [string, string, unknown[]][] = [
    ['null bid', 'NULL_BID', quoteRow('NULL_BID', 0, BID_TIME, ASK_TIME, null, 101.5, 10, 20)],
    ['zero bid', 'ZERO_BID', quoteRow('ZERO_BID', 0, BID_TIME, ASK_TIME, 0, 101.5, 10, 20)],
  ]

  it.each(oneSided)('rejects a one-sided quote (%s) with 502', async (_name, symbol, row) => {
    server.setFeedData('Quote', symbol, [feedDataFrame('Quote', row)])
    const { statusCode, body } = await waitFor(stockRequest(symbol), (status) => status === 502)
    expect(statusCode).toBe(502)
    expect(body.result).toBeUndefined()
    expect(body.data).toBeUndefined()
    expect(body).toMatchSnapshot()
  })

  const quotePositive: [string, string, unknown[]][] = [
    ['negative ask', 'NEG_ASK', quoteRow('NEG_ASK', 0, BID_TIME, ASK_TIME, 100.5, -1, 10, 20)],
    ['crossed book', 'CROSSED', quoteRow('CROSSED', 0, BID_TIME, ASK_TIME, 102, 101, 10, 20)],
    ['non-finite bid', 'NAN_BID', quoteRow('NAN_BID', 0, BID_TIME, ASK_TIME, 'NaN', 101.5, 10, 20)],
  ]

  it.each(quotePositive)(
    'rejects a quote-positive violation (%s) with 502',
    async (_name, symbol, row) => {
      server.setFeedData('Quote', symbol, [feedDataFrame('Quote', row)])
      const { statusCode, body } = await waitFor(stockRequest(symbol), (status) => status === 502)
      expect(statusCode).toBe(502)
      expect(body.data).toBeUndefined()
      expect(body).toMatchSnapshot()
    },
  )

  it('publishes null volumes by default and rejects them with requireVolume', async () => {
    const symbol = 'NO_VOLUME'
    server.setFeedData('Quote', symbol, [
      feedDataFrame('Quote', quoteRow(symbol, 0, BID_TIME, ASK_TIME, 100.5, 101.5, null, 'NaN')),
    ])
    const normal = await waitFor(stockRequest(symbol), (status) => status === 200)
    expect(normal.statusCode).toBe(200)
    expect(normal.body.data).toMatchObject({ bid_volume: null, ask_volume: null })
    expect(normal.body).toMatchSnapshot()

    const required = await waitFor(stockRequest(symbol, { requireVolume: true }), (s) => s === 502)
    expect(required.statusCode).toBe(502)
    expect(required.body).toMatchSnapshot()
  })

  it('parses a decimal-string volume and keeps a real zero', async () => {
    const symbol = 'VOLUME_STRING'
    server.setFeedData('Quote', symbol, [
      feedDataFrame(
        'Quote',
        quoteRow(symbol, 0, BID_TIME, ASK_TIME, 100.5, 101.5, 0, '1234567890'),
      ),
    ])
    const { statusCode, body } = await waitFor(stockRequest(symbol), (status) => status === 200)
    expect(statusCode).toBe(200)
    expect(body.data).toMatchObject({ bid_volume: 0, ask_volume: 1234567890 })
    expect(body).toMatchSnapshot()
  })

  it('serves an O/O quote under isOvernight and a V/V quote by default', async () => {
    const overnightSymbol = 'OVERNIGHT'
    server.setFeedData('Quote', overnightSymbol, [
      feedDataFrame(
        'Quote',
        quoteRow(overnightSymbol, 0, BID_TIME, ASK_TIME, 150.5, 151.5, 5, 6, 'O', 'O'),
      ),
    ])
    const normal = await waitFor(stockRequest(overnightSymbol), (status) => status === 200)
    expect(normal.statusCode).toBe(200)
    expect(normal.body).toMatchSnapshot()

    const overnight = await waitFor(
      stockRequest(overnightSymbol, { isOvernight: true }),
      (s) => s === 200,
    )
    expect(overnight.statusCode).toBe(200)
    expect(overnight.body).toMatchSnapshot()

    const regularSymbol = 'REGULAR'
    server.setFeedData('Quote', regularSymbol, [
      feedDataFrame(
        'Quote',
        quoteRow(regularSymbol, 0, BID_TIME, ASK_TIME, 100.5, 101.5, 10, 20, 'V', 'V'),
      ),
    ])
    const regular = await waitFor(stockRequest(regularSymbol), (status) => status === 200)
    expect(regular.statusCode).toBe(200)
    expect(regular.body).toMatchSnapshot()

    const excluded = await waitFor(
      stockRequest(regularSymbol, { isOvernight: true }),
      (s) => s === 504,
    )
    expect(excluded.statusCode).toBe(504)
    expect(excluded.body).toMatchSnapshot()
  })

  it('serves a mixed O/V quote by default and rejects it under isOvernight', async () => {
    const mixed: [string, string, string][] = [
      ['OVERNIGHT_MIXED_OV', 'O', 'V'],
      ['OVERNIGHT_MIXED_VO', 'V', 'O'],
    ]
    for (const [symbol, bidExchangeCode, askExchangeCode] of mixed) {
      server.setFeedData('Quote', symbol, [
        feedDataFrame(
          'Quote',
          quoteRow(
            symbol,
            0,
            BID_TIME,
            ASK_TIME,
            150.5,
            151.5,
            5,
            6,
            bidExchangeCode,
            askExchangeCode,
          ),
        ),
      ])
      const normal = await waitFor(stockRequest(symbol), (status) => status === 200)
      expect(normal.statusCode).toBe(200)
      expect(normal.body).toMatchSnapshot()

      const excluded = await waitFor(
        stockRequest(symbol, { isOvernight: true }),
        (status) => status === 504,
      )
      expect(excluded.statusCode).toBe(504)
      expect(excluded.body).toMatchSnapshot()
    }
  })

  it('serves the newest Trade or TradeETH price over the ws route', async () => {
    const symbol = 'PRICE:USLF24'
    server.setFeedData('Trade', symbol, [
      feedDataFrame('Trade', tradeRow('Trade', symbol, TRADE_TIME, 100.25)),
    ])
    server.setFeedData('TradeETH', symbol, [
      feedDataFrame('TradeETH', tradeRow('TradeETH', symbol, TRADE_ETH_TIME, 101.25)),
    ])
    const { statusCode, body } = await waitFor(priceRequest(symbol), (status) => status === 200)
    expect(statusCode).toBe(200)
    expect(body.result).toBe(101.25)
    expect((body.data as { result: number }).result).toBe(101.25)
    expect(
      (body.timestamps as { providerIndicatedTimeUnixMs: number }).providerIndicatedTimeUnixMs,
    ).toBe(TRADE_ETH_TIME)
    expect(body).toMatchSnapshot()

    const olderTradeTime = 1709999997000
    server.push(feedDataFrame('Trade', tradeRow('Trade', symbol, olderTradeTime, 99.25)))
    await clock.tickAsync(1000)
    const cached = await testAdapter.request(priceRequest(symbol))
    expect(cached.statusCode).toBe(200)
    expect((cached.json() as { result: number }).result).toBe(101.25)
  })

  const pricePositive: [string, string, unknown][] = [
    ['zero', 'ZERO_PRICE', 0],
    ['negative', 'NEG_PRICE', -1],
    ['null', 'NULL_PRICE', null],
    ['non-finite', 'NAN_PRICE', 'NaN'],
  ]

  it.each(pricePositive)(
    'rejects a price-positive violation (%s) with 502',
    async (_name, symbol, price) => {
      server.setFeedData('Trade', symbol, [
        feedDataFrame('Trade', tradeRow('Trade', symbol, TRADE_TIME, price)),
      ])
      const { statusCode, body } = await waitFor(priceRequest(symbol), (status) => status === 502)
      expect(statusCode).toBe(502)
      expect(body.result).toBeUndefined()
      expect(body.data).toBeUndefined()
      expect(body).toMatchSnapshot()
    },
  )

  it('rejects a quote whose mid overflows the double range with 502', async () => {
    const symbol = 'MID_OVERFLOW'
    const largest = '1.7976931348623157e308'
    server.setFeedData('Quote', symbol, [
      feedDataFrame('Quote', quoteRow(symbol, 0, BID_TIME, ASK_TIME, largest, largest, 10, 20)),
    ])
    const { statusCode, body } = await waitFor(stockRequest(symbol), (status) => status === 502)
    expect(statusCode).toBe(502)
    expect(body.result).toBeUndefined()
    expect(body.data).toBeUndefined()
    expect(body).toMatchSnapshot()
  })

  it('carries a big quote size exactly in every provider form and keeps a safe size as a number', async () => {
    const forms: [string, unknown, unknown, unknown, unknown][] = [
      ['BIG_VOLUME', '9007199254740991', '9007199254740993', 9007199254740991, '9007199254740993'],
      ['BIG_VOLUME_DECIMAL_POINT', '9007199254740993.0', 56, '9007199254740993', 56],
      ['BIG_VOLUME_EXPONENT', '9.007199254740993e15', '1234567890', '9007199254740993', 1234567890],
      ['BIG_VOLUME_NUMBER', 9007199254740994, 0, '9007199254740994', 0],
    ]
    for (const [symbol, bidSize, askSize, expectedBid, expectedAsk] of forms) {
      server.setFeedData('Quote', symbol, [
        feedDataFrame(
          'Quote',
          quoteRow(symbol, 0, BID_TIME, ASK_TIME, 100.5, 101.5, bidSize, askSize),
        ),
      ])
      const { statusCode, body } = await waitFor(stockRequest(symbol), (status) => status === 200)
      expect(statusCode).toBe(200)
      expect(body.data).toMatchObject({ bid_volume: expectedBid, ask_volume: expectedAsk })
      expect(body).toMatchSnapshot()
    }
  })

  it('accepts a big decimal-string size with requireVolume', async () => {
    const symbol = 'BIG_VOLUME_REQUIRED'
    server.setFeedData('Quote', symbol, [
      feedDataFrame(
        'Quote',
        quoteRow(symbol, 0, BID_TIME, ASK_TIME, 100.5, 101.5, '9007199254740993', 20),
      ),
    ])
    const { statusCode, body } = await waitFor(
      stockRequest(symbol, { requireVolume: true }),
      (status) => status === 200,
    )
    expect(statusCode).toBe(200)
    expect(body.data).toMatchObject({ bid_volume: '9007199254740993', ask_volume: 20 })
    expect(body).toMatchSnapshot()
  })

  it('rejects an older crossed quote with 502 instead of dropping it as stale', async () => {
    const symbol = 'OLDER_CROSSED'
    const olderBidTime = 1709999997000
    const olderAskTime = 1709999997500
    server.setFeedData('Quote', symbol, [
      feedDataFrame('Quote', quoteRow(symbol, 0, BID_TIME, ASK_TIME, 100.5, 101.5, null, null)),
      feedDataFrame('Quote', quoteRow(symbol, 0, olderBidTime, olderAskTime, 102, 101, 10, 20)),
    ])
    const { statusCode, body } = await waitFor(
      stockRequest(symbol, { requireVolume: true }),
      (status) => status === 502,
    )
    expect(statusCode).toBe(502)
    expect(body.data).toBeUndefined()
    expect(body.errorMessage).toBe(
      'Bid price: 102 is greater than Ask price: 101 for OLDER_CROSSED.',
    )
    expect(body).toMatchSnapshot()
  })

  it('serves a Quote announced without time fields with no provider timestamp', async () => {
    const symbol = 'NO_TIME'
    server.push(
      feedConfigFrame({
        Quote: [
          'eventType',
          'eventSymbol',
          'bidPrice',
          'askPrice',
          'bidSize',
          'askSize',
          'bidExchangeCode',
          'askExchangeCode',
        ],
      }),
    )
    server.push(feedDataFrame('Quote', ['Quote', symbol, 100.5, 101.5, 10, 20, 'V', 'V']))
    const { statusCode, body } = await waitFor(stockRequest(symbol), (status) => status === 200)
    expect(statusCode).toBe(200)
    expect(body.result).toBeNull()
    expect(
      (body.timestamps as { providerIndicatedTimeUnixMs?: number } | undefined)
        ?.providerIndicatedTimeUnixMs,
    ).toBeUndefined()
    expect(body).toMatchSnapshot()
  })
})
