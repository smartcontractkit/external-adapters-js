/**
 * dxLink transport tests: staged handshake, subscription framing, COMPACT
 * decoding, heartbeat, provider errors, reconnect, and numeric normalisation.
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
  QUOTE_FIELDS,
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
    server.setFeedData('Quote', 'AAPL:USLF24', [
      feedDataFrame(
        'Quote',
        quoteRow('AAPL:USLF24', SIDE_TIME - 1000, SIDE_TIME - 900, 189.9, 190.1, 50, 80, 'O', 'O'),
      ),
    ])
    server.setFeedData('Trade', 'TSLA', [
      feedDataFrame('Trade', tradeRow('Trade', 'TSLA', SIDE_TIME, 250)),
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

  it('sends Basic auth and stages SETUP -> CHANNEL_REQUEST -> FEED_SETUP', () => {
    const expected = 'Basic ' + Buffer.from('fake-user:fake-pass').toString('base64')
    expect(recordedSocketOptions.length).toBeGreaterThan(0)
    recordedSocketOptions.forEach(({ url, options }) => {
      expect(url).toBe(WS_URL)
      expect(url).not.toContain('@')
      expect(options?.headers?.Authorization).toBe(expected)
    })

    const stock = connectionOf('Quote')
    expect(
      server
        .messagesFor(stock)
        .slice(0, 3)
        .map((message) => message.type),
    ).toEqual(['SETUP', 'CHANNEL_REQUEST', 'FEED_SETUP'])
    const stockSetup = server.messagesFor(stock).find((message) => message.type === 'FEED_SETUP')
    expect(stockSetup).toMatchObject({
      channel: 1,
      acceptAggregationPeriod: 1,
      acceptDataFormat: 'COMPACT',
    })
    expect(stockSetup?.acceptEventFields).toEqual({ Quote: QUOTE_FIELDS })

    const priceSetup = server
      .messagesFor(connectionOf('Trade'))
      .find((message) => message.type === 'FEED_SETUP')
    expect(priceSetup?.acceptEventFields).toEqual({ Trade: TRADE_FIELDS, TradeETH: TRADE_FIELDS })
    expect(server.clientMessages.some((message) => message.type === 'AUTH')).toBe(false)
    expect(server.clientMessages.some((message) => message.clientId !== undefined)).toBe(false)
  })

  it('takes the first FEED_CONFIG without eventFields as readiness and merges later layouts', async () => {
    const connection = connectionOf('Quote')
    const frames = server.framesFor(connection)
    const configIndex = frames.findIndex(
      (entry) => entry.direction === 'sent' && entry.frame.type === 'FEED_CONFIG',
    )
    expect(frames[configIndex]?.frame.eventFields).toBeUndefined()
    const subscriptionIndex = frames.findIndex(
      (entry) => entry.direction === 'received' && entry.frame.type === 'FEED_SUBSCRIPTION',
    )
    expect(subscriptionIndex).toBeGreaterThan(configIndex)

    // A later config for one type must not erase the layout learned for another.
    server.push(feedConfigFrame({ Trade: TRADE_FIELDS }))
    server.push(
      feedDataFrame('TradeETH', tradeRow('TradeETH', 'AAPL:USLF24', DEAL_TIME + 2000, 102.25)),
    )
    await flushFrames(testAdapter)
    expect((await requestJson(priceRequest)).result).toBe(102.25)
  })

  it('subscribes exact symbols and batches Trade with TradeETH without empty arrays', async () => {
    await testAdapter.request({ endpoint: 'stock', from: 'TSLA', to: 'USD', transport: 'ws' })
    await testAdapter.request({ endpoint: 'stock', from: 'S:OCEA', to: 'USD', transport: 'ws' })
    await flushFrames(testAdapter)

    expect(server.added()).toEqual(
      expect.arrayContaining([
        { symbol: 'AAPL:USLF24', type: 'Trade' },
        { symbol: 'AAPL:USLF24', type: 'TradeETH' },
        { symbol: 'TSLA', type: 'Trade' },
        { symbol: 'S:OCEA', type: 'Trade' },
      ]),
    )
    expect(server.added().some((s) => s.symbol === 'TSLA' && s.type === 'TradeETH')).toBe(false)
    expect(server.added().some((s) => s.symbol === 'S:OCEA' && s.type === 'TradeETH')).toBe(false)
    expect(server.invalidSubscriptionMessages).toEqual([])
    server.clientMessages
      .filter((message) => message.type === 'FEED_SUBSCRIPTION')
      .forEach((message) => {
        expect(message.add === undefined || message.add.length > 0).toBe(true)
        expect(message.remove === undefined || message.remove.length > 0).toBe(true)
      })
    const batched = server.clientMessages.find((message) =>
      (message.add ?? []).some((entry) => entry.type === 'TradeETH'),
    )
    expect(batched?.add).toEqual(
      expect.arrayContaining([
        { symbol: 'AAPL:USLF24', type: 'Trade' },
        { symbol: 'AAPL:USLF24', type: 'TradeETH' },
      ]),
    )
  })

  it('sends KEEPALIVE on channel 0 at the configured interval', async () => {
    const count = () => server.clientMessages.filter((m) => m.type === 'KEEPALIVE').length
    const before = count()
    await testAdapter.clock?.tickAsync?.(4 * 5000 + 1000)
    expect(count() - before).toBeGreaterThanOrEqual(3)
    server.clientMessages
      .filter((m) => m.type === 'KEEPALIVE')
      .forEach((m) => expect(m.channel).toBe(0))
  })

  it('reconnects on TIMEOUT but not on informational ERROR frames', async () => {
    const setupsBefore = server.countByType('SETUP')
    server.push({ type: 'ERROR', channel: 0, error: 'UNAUTHORIZED', message: 'test' })
    await flushFrames(testAdapter, 2000)
    expect(server.countByType('SETUP')).toBe(setupsBefore)

    server.push({ type: 'ERROR', channel: 0, error: 'TIMEOUT', message: 'test' })
    expect(await awaitWs(testAdapter, () => server.countByType('SETUP') > setupsBefore)).toBe(true)
  })

  it('re-handshakes and resubscribes after CHANNEL_CLOSED', async () => {
    const setupsBefore = server.countByType('SETUP')
    const addsBefore = server.added().length
    server.push({ type: 'CHANNEL_CLOSED', channel: 1 })
    expect(
      await awaitWs(
        testAdapter,
        () => server.countByType('SETUP') > setupsBefore && server.added().length > addsBefore,
      ),
    ).toBe(true)
  })

  it('decodes COMPACT records in the announced order, dropping partial and NUL-padded records', async () => {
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
    expect(body.data.bid_price).toBe(400)
    expect(body.data.ask_price).toBe(401)
  })

  it('accepts the provider number grammar for a Trade price', async () => {
    const cases: [string, unknown, number][] = [
      ['GRAMMAR_DECIMAL', '101.25', 101.25],
      ['GRAMMAR_EXPONENT', '1.5e2', 150],
      ['GRAMMAR_SMALL', '1e-2', 0.01],
      ['GRAMMAR_NUMBER', 101.25, 101.25],
    ]
    for (const [symbol, price, expected] of cases) {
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
  })

  it.each([
    ['THOUSANDS', '1,234.5'],
    ['HEX', '0x10'],
    ['LEADING_PLUS', '+101.25'],
  ])('rejects %s text as an invalid Trade price', async (symbol, price) => {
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
    expect(response.json().errorMessage).toBe(`Price: ${price} for ${symbol} is invalid.`)
  })

  it('treats null, empty and whitespace sizes as null and invalid text as null', async () => {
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
    expect(nulls.data.bid_volume).toBeNull()
    expect(nulls.data.ask_volume).toBeNull()
    const text = await requestJson({ base: 'SIZE_TEXT', quote: 'USD', endpoint: 'stock_quotes' })
    expect(text.data.bid_volume).toBeNull()
    expect(text.data.ask_volume).toBeNull()
  })
})
