/**
 * dxLink endpoint tests: quote shape and overnight gating, quote/price value
 * rules, volume policy, and provider time handling.
 */
import { WebSocketClassProvider } from '@chainlink/external-adapter-framework/transports'
import {
  mockWebSocketProvider,
  setEnvVariables,
  TestAdapter,
} from '@chainlink/external-adapter-framework/util/testing-utils'
import FakeTimers, { type InstalledClock } from '@sinonjs/fake-timers'
import {
  feedDataFrame,
  quoteRow,
  ScriptedDxLinkServer,
  setDxLinkTestEnv,
  tradeRow,
} from '../unit/fixtures'

const WS_URL = 'ws://localhost:9090/dxlink'
const CLOCK_NOW = Date.parse('2026-01-01T00:00:00Z')
const BID_TIME = 1760000001000
const ASK_TIME = 1760000002000
const TRADE_TIME = 1760000001000
const TRADE_ETH_TIME = 1760000003000

describe('dxLink websocket endpoints', () => {
  let oldEnv: NodeJS.ProcessEnv
  let server: ScriptedDxLinkServer
  let testAdapter: TestAdapter

  const quote = (base: string, extra: Record<string, unknown> = {}) => ({
    base,
    quote: 'USD',
    endpoint: 'stock_quotes',
    ...extra,
  })
  const price = (base: string) => ({
    endpoint: 'stock',
    from: base,
    to: 'USD',
    transport: 'ws',
  })
  const ok = async (body: object) => {
    const response = await testAdapter.request(body)
    expect(response.statusCode).toBe(200)
    return response.json()
  }

  const setQuote = (
    symbol: string,
    bid: unknown,
    ask: unknown,
    bidSize: unknown,
    askSize: unknown,
    bidTime = BID_TIME,
    askTime = ASK_TIME,
    bidExchangeCode = 'V',
    askExchangeCode = 'V',
  ) =>
    server.setFeedData('Quote', symbol, [
      feedDataFrame(
        'Quote',
        quoteRow(
          symbol,
          bidTime,
          askTime,
          bid,
          ask,
          bidSize,
          askSize,
          bidExchangeCode,
          askExchangeCode,
        ),
      ),
    ])

  const setTrade = (symbol: string, price: unknown, time: unknown = TRADE_TIME) =>
    server.setFeedData('Trade', symbol, [
      feedDataFrame('Trade', tradeRow('Trade', symbol, time, price)),
    ])

  beforeAll(async () => {
    oldEnv = JSON.parse(JSON.stringify(process.env))
    setDxLinkTestEnv(WS_URL)

    server = new ScriptedDxLinkServer(WS_URL)
    setQuote('REG', 189.9, 190.1, 50, 80)
    setQuote('OVERNIGHT', 160, 161, 5, 6, BID_TIME, ASK_TIME, 'O', 'O')
    setQuote('NORMAL', 150, 151, 5, 6)
    setQuote('NEG', -1, 190, 1, 2)
    setQuote('ONESIDED', null, 190, 1, 2)
    setQuote('CROSS', 191, 190, 1, 2)
    setQuote('MID_OVERFLOW', Number.MAX_VALUE, Number.MAX_VALUE, 10, 20)
    setQuote('MISSING_VOLUME', 170, 172, 'NaN', 'NaN')
    setQuote('BIG_SIZE', 100, 101, '9007199254740993', 20)
    server.setFeedData('Trade', 'TRADE:USLF24', [
      feedDataFrame('Trade', tradeRow('Trade', 'TRADE:USLF24', TRADE_TIME, 189.98)),
    ])
    server.setFeedData('TradeETH', 'TRADE:USLF24', [
      feedDataFrame('TradeETH', tradeRow('TradeETH', 'TRADE:USLF24', TRADE_ETH_TIME, 191.5)),
    ])
    setTrade('PRICE_ZERO', 0)
    setTrade('PRICE_NEG', -1)
    setTrade('PRICE_NULL', null)
    setTrade('PRICE_NAN', 'NaN')
    setTrade('PRICE_TIME_ZERO', 100.25, 0)
    setTrade('PRICE_TIME_ABSENT', 100.25, null)

    mockWebSocketProvider(WebSocketClassProvider)
    const adapter = (await import('./../../src')).adapter
    adapter.rateLimiting = undefined
    testAdapter = await TestAdapter.startWithMockedCache(adapter, {
      clock: FakeTimers.install({ now: CLOCK_NOW }),
      testAdapter: {} as TestAdapter<never>,
    })

    await ok(quote('REG'))
    await ok(price('TRADE:USLF24'))
    await testAdapter.waitForCache(2)
  })

  afterAll(async () => {
    setEnvVariables(oldEnv)
    server.server.close()
    ;(testAdapter.clock as InstalledClock | undefined)?.uninstall()
    await testAdapter.api.close()
  })

  it('returns the stock quote shape and gates O/O quotes by isOvernight', async () => {
    const body = await ok(quote('REG'))
    expect(body).toMatchObject({
      result: null,
      data: {
        mid_price: 190,
        midSource: 'computed',
        bid_price: 189.9,
        bid_volume: 50,
        ask_price: 190.1,
        ask_volume: 80,
      },
      timestamps: { providerIndicatedTimeUnixMs: ASK_TIME },
    })

    expect((await ok(quote('OVERNIGHT', { isOvernight: true }))).data).toMatchObject({
      bid_price: 160,
      ask_price: 161,
    })

    const excluded = await testAdapter.request(quote('NORMAL', { isOvernight: true }))
    expect(excluded.statusCode).toBe(504)
  })

  it.each(['NEG', 'ONESIDED', 'CROSS', 'MID_OVERFLOW'])(
    'rejects an invalid quote (%s) with 502',
    async (base) => {
      const response = await testAdapter.request(quote(base))
      expect(response.statusCode).toBe(502)
    },
  )

  it('applies the volume and size policy', async () => {
    const missing = await ok(quote('MISSING_VOLUME'))
    expect(missing.data).toMatchObject({ bid_volume: null, ask_volume: null })

    const required = await testAdapter.request(quote('MISSING_VOLUME', { requireVolume: true }))
    expect(required.statusCode).toBe(502)

    const big = await ok(quote('BIG_SIZE'))
    expect(big.data.bid_volume).toBe('9007199254740993')
  })

  it('serves the newest price and leaves an absent provider time unset', async () => {
    const body = await ok(price('TRADE:USLF24'))
    expect(body).toMatchObject({
      result: 191.5,
      data: { result: 191.5 },
      timestamps: { providerIndicatedTimeUnixMs: TRADE_ETH_TIME },
    })

    const absent = await ok(price('PRICE_TIME_ABSENT'))
    expect(absent.result).toBe(100.25)
    expect(absent.timestamps.providerIndicatedTimeUnixMs).toBeUndefined()
  })

  it('rejects non-positive prices and invalid provider times with 502', async () => {
    for (const base of ['PRICE_ZERO', 'PRICE_NEG', 'PRICE_NULL', 'PRICE_NAN']) {
      const response = await testAdapter.request(price(base))
      expect(response.statusCode).toBe(502)
    }

    const priceTime = await testAdapter.request(price('PRICE_TIME_ZERO'))
    expect(priceTime.statusCode).toBe(502)

    setQuote('QUOTE_TIME_ZERO', 100.5, 101.5, 10, 20, 0, 0)
    const quoteTime = await testAdapter.request(quote('QUOTE_TIME_ZERO'))
    expect(quoteTime.statusCode).toBe(502)
  })
})
