/**
 * dxLink transport tests: handshake, subscriptions, COMPACT decoding, provider
 * number grammar, keepalive, and reconnect.
 */
import { WebSocketClassProvider } from '@chainlink/external-adapter-framework/transports'
import {
  mockWebSocketProvider,
  setEnvVariables,
  TestAdapter,
} from '@chainlink/external-adapter-framework/util/testing-utils'
import FakeTimers, { type InstalledClock } from '@sinonjs/fake-timers'
import {
  awaitWs,
  feedConfigFrame,
  feedDataFrame,
  flushFrames,
  quoteRow,
  ScriptedDxLinkServer,
  setDxLinkTestEnv,
  TRADE_FIELDS,
  tradeRow,
} from './fixtures'

const WS_URL = 'ws://localhost:9092/dxlink'
const CLOCK_NOW = Date.parse('2026-01-01T00:00:00Z')
const SIDE_TIME = 1760000002000
const DEAL_TIME = 1760000003000

describe('dxLink websocket transport', () => {
  let oldEnv: NodeJS.ProcessEnv
  let server: ScriptedDxLinkServer
  let testAdapter: TestAdapter
  let recordedSocketOptions: {
    url: string
    options?: { headers?: { Authorization?: string } }
  }[]

  const quoteRequest = { base: 'TSLA', quote: 'USD', endpoint: 'stock_quotes' }
  const priceRequest = {
    endpoint: 'stock',
    from: 'AAPL',
    to: 'USD',
    transport: 'ws',
    overrides: { dxfeed: { AAPL: 'AAPL:USLF24' } },
  }

  const requestJson = async (request: object) => {
    const response = await testAdapter.request(request)
    expect(response.statusCode).toBe(200)
    return response.json()
  }

  const connectionOf = (eventType: string): number => {
    const connection = server.connectionForFeedSetup(eventType)
    if (connection === undefined) {
      throw new Error(`the adapter did not send a FEED_SETUP for ${eventType}`)
    }
    return connection
  }

  beforeAll(async () => {
    oldEnv = JSON.parse(JSON.stringify(process.env))
    setDxLinkTestEnv(WS_URL)

    server = new ScriptedDxLinkServer(WS_URL)
    server.setFeedData('Quote', 'TSLA', [
      feedDataFrame('Quote', quoteRow('TSLA', SIDE_TIME, SIDE_TIME + 100, 100, 101, 1, 2)),
    ])
    server.setFeedData('Trade', 'AAPL:USLF24', [
      feedDataFrame('Trade', tradeRow('Trade', 'AAPL:USLF24', SIDE_TIME - 2000, 189.98)),
    ])
    server.setFeedData('TradeETH', 'AAPL:USLF24', [
      feedDataFrame('TradeETH', tradeRow('TradeETH', 'AAPL:USLF24', DEAL_TIME, 190.5)),
    ])

    mockWebSocketProvider(WebSocketClassProvider)
    recordedSocketOptions = []
    const MockedSocket = WebSocketClassProvider.get()
    class RecordingSocket extends MockedSocket {
      constructor(
        url: string,
        protocols?: string | string[],
        options?: { headers?: { Authorization?: string } },
      ) {
        recordedSocketOptions.push({ url, options })
        super(url, protocols)
      }
    }
    WebSocketClassProvider.set(RecordingSocket)

    const adapter = (await import('./../../src')).adapter
    adapter.rateLimiting = undefined
    testAdapter = await TestAdapter.startWithMockedCache(adapter, {
      clock: FakeTimers.install({ now: CLOCK_NOW }),
      testAdapter: {} as TestAdapter<never>,
    })

    await requestJson(quoteRequest)
    await requestJson(priceRequest)
    await testAdapter.waitForCache(2)
  })

  afterAll(async () => {
    setEnvVariables(oldEnv)
    server.server.close()
    ;(testAdapter.clock as InstalledClock | undefined)?.uninstall()
    await testAdapter.api.close()
  })

  it('handshakes with Basic auth, subscribes the exact symbols, and merges later layouts', async () => {
    const expectedAuth = 'Basic ' + Buffer.from('fake-user:fake-pass').toString('base64')
    recordedSocketOptions.forEach(({ url, options }) => {
      expect(url).toBe(WS_URL)
      expect(options?.headers?.Authorization).toBe(expectedAuth)
    })

    const stock = connectionOf('Quote')
    expect(
      server
        .messagesFor(stock)
        .slice(0, 3)
        .map((message) => message.type),
    ).toEqual(['SETUP', 'CHANNEL_REQUEST', 'FEED_SETUP'])

    expect(server.added()).toEqual(
      expect.arrayContaining([
        { symbol: 'AAPL:USLF24', type: 'Trade' },
        { symbol: 'AAPL:USLF24', type: 'TradeETH' },
      ]),
    )
    expect(server.invalidSubscriptionMessages).toEqual([])
    const batched = server.clientMessages.find((message) =>
      (message.add ?? []).some((entry) => entry.type === 'TradeETH'),
    )
    expect(batched?.add).toEqual(
      expect.arrayContaining([
        { symbol: 'AAPL:USLF24', type: 'Trade' },
        { symbol: 'AAPL:USLF24', type: 'TradeETH' },
      ]),
    )

    // A later config for one type must not erase the layout learned for another.
    server.push(feedConfigFrame({ Trade: TRADE_FIELDS }))
    server.push(
      feedDataFrame('TradeETH', tradeRow('TradeETH', 'AAPL:USLF24', DEAL_TIME + 2000, 102.25)),
    )
    await flushFrames(testAdapter)
    expect((await requestJson(priceRequest)).result).toBe(102.25)
  })

  it('subscribes symbols in uppercase', async () => {
    server.setFeedData('Quote', 'TSLA', [
      feedDataFrame('Quote', quoteRow('tsla', SIDE_TIME, SIDE_TIME + 100, 100, 101, 1, 2)),
    ])
    const body = await requestJson({ base: 'tsla', quote: 'USD', endpoint: 'stock_quotes' })
    expect(body.result).toBeNull()
    expect(server.added()).toContainEqual({ symbol: 'TSLA', type: 'Quote' })
  })

  it('re-handshakes and resubscribes after TIMEOUT or CHANNEL_CLOSED', async () => {
    const setupsBefore = server.countByType('SETUP')
    const addsBefore = server.added().length
    server.push({ type: 'ERROR', channel: 0, error: 'TIMEOUT', message: 'test' })
    expect(
      await awaitWs(
        testAdapter,
        () => server.countByType('SETUP') > setupsBefore && server.added().length > addsBefore,
        60000,
      ),
    ).toBe(true)

    const setupsAfterTimeout = server.countByType('SETUP')
    const addsAfterTimeout = server.added().length
    server.push({ type: 'CHANNEL_CLOSED', channel: 1 })
    expect(
      await awaitWs(
        testAdapter,
        () =>
          server.countByType('SETUP') > setupsAfterTimeout &&
          server.added().length > addsAfterTimeout,
        60000,
      ),
    ).toBe(true)
  })

  it('decodes COMPACT records in the announced order', async () => {
    const partial = quoteRow('EDGE', SIDE_TIME + 2000, SIDE_TIME + 2100, 300, 301, 1, 2).slice(
      0,
      -1,
    )
    server.setFeedData('Quote', 'EDGE', [
      feedDataFrame(
        'Quote',
        quoteRow('EDGE', SIDE_TIME + 1000, SIDE_TIME + 1100, 100, 101, 1, 2),
        quoteRow('ED\u0000GE', SIDE_TIME + 3000, SIDE_TIME + 3100, 400, 401, 3, 4),
        partial,
      ),
    ])
    const body = await requestJson({ base: 'EDGE', quote: 'USD', endpoint: 'stock_quotes' })
    expect(body.data).toMatchObject({ bid_price: 400, ask_price: 401 })
  })

  it('applies the provider number grammar to prices and sizes', async () => {
    const valid: [string, unknown, number][] = [
      ['GRAMMAR_DECIMAL', '101.25', 101.25],
      ['GRAMMAR_EXPONENT', '1.5e2', 150],
      ['GRAMMAR_NUMBER', 101.25, 101.25],
    ]
    for (const [symbol, price, expected] of valid) {
      server.setFeedData('Trade', symbol, [
        feedDataFrame('Trade', tradeRow('Trade', symbol, SIDE_TIME + 4000, price)),
      ])
      const body = await requestJson({
        endpoint: 'stock',
        from: symbol,
        to: 'USD',
        transport: 'ws',
      })
      expect(body.result).toBe(expected)
    }

    const invalid: [string, string][] = [
      ['THOUSANDS', '1,234.5'],
      ['HEX', '0x10'],
      ['LEADING_PLUS', '+101.25'],
    ]
    for (const [symbol, price] of invalid) {
      server.setFeedData('Trade', symbol, [
        feedDataFrame('Trade', tradeRow('Trade', symbol, SIDE_TIME + 5000, price)),
      ])
      const response = await testAdapter.request({
        endpoint: 'stock',
        from: symbol,
        to: 'USD',
        transport: 'ws',
      })
      expect(response.statusCode).toBe(502)
    }

    server.setFeedData('Quote', 'SIZE_NULL', [
      feedDataFrame('Quote', quoteRow('SIZE_NULL', SIDE_TIME, SIDE_TIME, 100.5, 101.5, null, ' ')),
    ])
    server.setFeedData('Quote', 'SIZE_TEXT', [
      feedDataFrame(
        'Quote',
        quoteRow('SIZE_TEXT', SIDE_TIME, SIDE_TIME, 100.5, 101.5, 'abc', '1,234.5'),
      ),
    ])
    const nulls = await requestJson({ base: 'SIZE_NULL', quote: 'USD', endpoint: 'stock_quotes' })
    expect(nulls.data).toMatchObject({ bid_volume: null, ask_volume: null })
    const text = await requestJson({ base: 'SIZE_TEXT', quote: 'USD', endpoint: 'stock_quotes' })
    expect(text.data).toMatchObject({ bid_volume: null, ask_volume: null })
  })

  it('removes a stale cache key only when its last key expires', async () => {
    const base = 'S:TWO_KEYS'
    server.setFeedData('Quote', base, [
      feedDataFrame('Quote', quoteRow(base, SIDE_TIME, SIDE_TIME + 100, 100.5, 101.5, 10, 20)),
    ])
    const quoteForKey = (extra: Record<string, unknown> = {}) => ({
      endpoint: 'stock_quotes',
      base,
      quote: 'USD',
      ...extra,
    })

    await requestJson(quoteForKey())
    await flushFrames(testAdapter, 55000)
    await requestJson(quoteForKey({ requireVolume: true }))
    // The first key expires at t=60s while the second key is still desired.
    await flushFrames(testAdapter, 6000)
    expect(server.removed()).not.toContainEqual({ symbol: base, type: 'Quote' })

    // The second key expires at t=115s; the symbol now has no consumer.
    await flushFrames(testAdapter, 60000)
    expect(server.removed()).toContainEqual({ symbol: base, type: 'Quote' })
  })

  it('sends KEEPALIVE on channel 0', async () => {
    const count = () => server.clientMessages.filter((m) => m.type === 'KEEPALIVE').length
    const before = count()
    await testAdapter.clock?.tickAsync?.(4 * 5000 + 1000)
    expect(count() - before).toBeGreaterThanOrEqual(3)
    server.clientMessages
      .filter((m) => m.type === 'KEEPALIVE')
      .forEach((m) => expect(m.channel).toBe(0))
  })
})
