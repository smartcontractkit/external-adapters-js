import { WebSocketClassProvider } from '@chainlink/external-adapter-framework/transports'
import {
  mockWebSocketProvider,
  MockWebsocketServer,
  setEnvVariables,
  TestAdapter,
} from '@chainlink/external-adapter-framework/util/testing-utils'
import FakeTimers from '@sinonjs/fake-timers'
import { mockSpotQuoteWebsocketServer } from './fixtures'

describe('markprice spot', () => {
  let mockWsServer: MockWebsocketServer | undefined
  let testAdapter: TestAdapter
  const wsEndpoint = 'ws://localhost:9091'
  let oldEnv: NodeJS.ProcessEnv
  const received: { connection: number; message: Record<string, unknown> }[] = []

  const dataSpot = {
    exchange: 'binance',
    base: 'BTCUSDT',
    type: 'top_of_book_spot',
    quote_normalisation: false,
    endpoint: 'markprice',
  }

  beforeAll(async () => {
    oldEnv = JSON.parse(JSON.stringify(process.env))
    process.env['WS_API_ENDPOINT'] = wsEndpoint
    process.env['API_KEY'] = 'fake-api-key'
    mockWebSocketProvider(WebSocketClassProvider)
    mockWsServer = mockSpotQuoteWebsocketServer(wsEndpoint, received)

    const adapter = (await import('./../../src')).adapter
    testAdapter = await TestAdapter.startWithMockedCache(adapter, {
      clock: FakeTimers.install(),
      testAdapter: {} as TestAdapter<never>,
    })

    await testAdapter.request(dataSpot)
    await testAdapter.waitForCache(1)
  })

  afterAll(async () => {
    setEnvVariables(oldEnv)
    mockWsServer?.close()
    testAdapter.clock?.uninstall()
    await testAdapter.api.close()
  })

  it('should return the spot reference book (pv_07) and ignore perpetual source rows', async () => {
    const response = await testAdapter.request(dataSpot)
    expect(response.statusCode).toBe(200)
    expect(response.json().data).toEqual({ mid: 5000, bid: 4999, ask: 5001 })
  })

  it('should reject spot on an exchange without a spot reference book', async () => {
    const response = await testAdapter.request({ ...dataSpot, exchange: 'bybit' })
    expect(response.statusCode).toBe(400)
  })

  it('should not share a connection between spot and perps subscriptions for the same symbol', async () => {
    // On one tickerlayer connection a later subscribe replaces the earlier mode for a symbol and an
    // unsubscribe stops it for both, so the two modes must be on separate connections
    await testAdapter.request({
      ...dataSpot,
      type: 'top_of_book_perps',
      quote_normalisation: true,
    })
    await testAdapter.clock?.tickAsync(5000)

    const spot = received.filter((r) => r.message['sources'] === true)
    const perps = received.filter((r) => r.message['format'] === 'normalized')
    expect(spot.length).toBeGreaterThan(0)
    expect(perps.length).toBeGreaterThan(0)
    expect(new Set(spot.map((r) => r.connection)).size).toBe(1)
    expect(new Set(perps.map((r) => r.connection)).size).toBe(1)
    expect(spot[0].connection).not.toBe(perps[0].connection)
    // and neither subscribe carries the other mode's flag
    expect(spot.every((r) => r.message['format'] === undefined)).toBe(true)
    expect(perps.every((r) => r.message['sources'] === undefined)).toBe(true)
  })

  it('should serve perps native books from the same connection as spot', async () => {
    const response = await testAdapter.request({
      exchange: 'binance',
      base: 'BTCUSDT',
      type: 'top_of_book_perps',
      quote_normalisation: false,
      endpoint: 'markprice',
    })
    expect(response.statusCode).toBe(504) // first request subscribes
    await testAdapter.clock?.tickAsync(5000)

    const native = await testAdapter.request({
      exchange: 'binance',
      base: 'BTCUSDT',
      type: 'top_of_book_perps',
      quote_normalisation: false,
      endpoint: 'markprice',
    })
    expect(native.statusCode).toBe(200)
    expect(native.json().data).toEqual({ mid: 2, bid: 1, ask: 3 })
  })

  it.each([
    ['spot with quote_normalisation true', { quote_normalisation: true }],
    ['spot without quote_normalisation (defaults to true)', { quote_normalisation: undefined }],
    [
      'mark_price with quote_normalisation false',
      { type: 'mark_price', quote_normalisation: false },
    ],
  ])('should reject %s', async (_label, overrides) => {
    const response = await testAdapter.request({ ...dataSpot, ...overrides })
    expect(response.statusCode).toBe(400)
  })
})
