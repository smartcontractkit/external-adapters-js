/**
 * dxLink endpoint tests: response shape, value policy, volumes, session and
 * Trade/TradeETH ordering.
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
    setQuote('ZERO', 0, 190, 1, 2)
    setQuote('NEG', -1, 190, 1, 2)
    setQuote('ONESIDED', null, 190, 1, 2)
    setQuote('CROSS', 191, 190, 1, 2)
    setQuote('NAN', 'NaN', 190, 1, 2)
    setQuote('MISSING_VOLUME', 170, 172, 'NaN', 'NaN')
    setQuote('ZERO_SIZE', 100, 101, 0, 20)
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

  it('returns the stock quote shape', async () => {
    const body = await ok(quote('REG'))
    expect(body.data).toMatchObject({
      mid_price: 190,
      midSource: 'computed',
      bid_price: 189.9,
      bid_volume: 50,
      ask_price: 190.1,
      ask_volume: 80,
    })
    expect(body.result).toBeNull()
    expect(body.timestamps.providerIndicatedTimeUnixMs).toBe(ASK_TIME)
    expect(body).toMatchSnapshot()
  })

  it('serves an O/O quote under isOvernight and rejects a V/V quote under it', async () => {
    expect((await ok(quote('OVERNIGHT', { isOvernight: true }))).data).toMatchObject({
      bid_price: 160,
      ask_price: 161,
    })
    expect((await ok(quote('NORMAL'))).data).toMatchObject({
      bid_price: 150,
      ask_price: 151,
    })
    const excluded = await testAdapter.request(quote('NORMAL', { isOvernight: true }))
    expect(excluded.statusCode).toBe(504)
    expect(excluded.json()).toMatchSnapshot()
  })

  it.each([
    ['ZERO', 'Bid or Ask price is invalid.'],
    ['NEG', 'Bid or Ask price is invalid.'],
    ['ONESIDED', 'Bid or Ask price is invalid.'],
    ['CROSS', 'Bid price is greater than Ask price.'],
    ['NAN', 'Bid or Ask price is invalid.'],
  ])('rejects a quote-positive violation (%s) with 502', async (base, errorMessage) => {
    const response = await testAdapter.request(quote(base))
    expect(response.statusCode).toBe(502)
    expect(response.json().errorMessage).toBe(errorMessage)
    expect(response.json()).toMatchSnapshot()
  })

  it('publishes null volumes by default and rejects them with requireVolume', async () => {
    const body = await ok(quote('MISSING_VOLUME'))
    expect(body.data.bid_volume).toBeNull()
    expect(body.data.ask_volume).toBeNull()
    expect(body).toMatchSnapshot()

    const response = await testAdapter.request(quote('MISSING_VOLUME', { requireVolume: true }))
    expect(response.statusCode).toBe(502)
    expect(response.json().errorMessage).toBe('Bid or Ask volume is invalid.')
    expect(response.json()).toMatchSnapshot()
  })

  it('rejects a quote whose mid overflows the double range with 502', async () => {
    setQuote('MID_OVERFLOW', Number.MAX_VALUE, Number.MAX_VALUE, 10, 20)
    const response = await testAdapter.request(quote('MID_OVERFLOW'))
    expect(response.statusCode).toBe(502)
    expect(response.json().errorMessage).toBe('Mid price is invalid.')
    expect(response.json()).toMatchSnapshot()
  })

  it('keeps a real zero size and carries a big integer size as an exact decimal string', async () => {
    const zero = await ok(quote('ZERO_SIZE'))
    expect(zero.data.bid_volume).toBe(0)
    expect(zero).toMatchSnapshot()

    const big = await ok(quote('BIG_SIZE'))
    expect(big.data.bid_volume).toBe('9007199254740993')
    expect(big).toMatchSnapshot()
  })

  it('serves the newest Trade or TradeETH price by provider time', async () => {
    const body = await ok(price('TRADE:USLF24'))
    expect(body.result).toBe(191.5)
    expect(body.data.result).toBe(191.5)
    expect(body.timestamps.providerIndicatedTimeUnixMs).toBe(TRADE_ETH_TIME)
    expect(body).toMatchSnapshot()
  })

  it.each(['PRICE_ZERO', 'PRICE_NEG', 'PRICE_NULL', 'PRICE_NAN'])(
    'rejects a price-positive violation (%s) with 502',
    async (base) => {
      const response = await testAdapter.request(price(base))
      expect(response.statusCode).toBe(502)
      expect(response.json().errorMessage).toBeDefined()
      expect(response.json()).toMatchSnapshot()
    },
  )

  it('rejects a present but invalid price time with 502', async () => {
    const response = await testAdapter.request(price('PRICE_TIME_ZERO'))
    expect(response.statusCode).toBe(502)
    expect(response.json().errorMessage).toBe('Time is invalid.')
    expect(response.json()).toMatchSnapshot()
  })

  it('rejects a quote with an invalid provider time with 502', async () => {
    setQuote('QUOTE_TIME_ZERO', 100.5, 101.5, 10, 20, 0, 0)
    const response = await testAdapter.request(quote('QUOTE_TIME_ZERO'))
    expect(response.statusCode).toBe(502)
    expect(response.json().errorMessage).toBe('Timestamps are invalid.')
    expect(response.json()).toMatchSnapshot()
  })

  it('accepts an absent provider time and leaves the timestamp unset', async () => {
    const body = await ok(price('PRICE_TIME_ABSENT'))
    expect(body.result).toBe(100.25)
    expect(body.timestamps.providerIndicatedTimeUnixMs).toBeUndefined()
    expect(body).toMatchSnapshot()
  })
})
