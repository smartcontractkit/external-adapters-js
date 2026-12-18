import { WebSocketClassProvider } from '@chainlink/external-adapter-framework/transports'
import {
  mockWebSocketProvider,
  MockWebsocketServer,
  setEnvVariables,
  TestAdapter,
} from '@chainlink/external-adapter-framework/util/testing-utils'
import FakeTimers from '@sinonjs/fake-timers'
import {
  mockFuturesWebsocketServer,
  mockMarkPriceWebsocketServer,
  mockWebsocketServer,
} from './fixtures'

describe('websocket', () => {
  let mockWsServerAsia: MockWebsocketServer | undefined
  let mockWsServerKrw: MockWebsocketServer | undefined
  let mockWsServerUs: MockWebsocketServer | undefined
  let mockWsServerFutures: MockWebsocketServer | undefined
  let mockWsServerMarkPrice: MockWebsocketServer | undefined
  const markPriceTopics: { connection: number; topic: Record<string, unknown> }[] = []
  let testAdapter: TestAdapter
  const wsEndpoint = 'ws://localhost:9090'
  const wsEndpointAsia = 'ws://localhost:9090/asia'
  const wsEndpointKrw = 'ws://localhost:9090/krw'
  const wsEndpointUs = 'ws://localhost:9090/us'
  const wsEndpointFutures = 'ws://localhost:9090/futures'
  const wsEndpointMarkPrice = `${wsEndpoint}/binance`
  const symbolAsia = '3690-HKD:SPOT'
  const symbolKrw = '005930-KRW:SPOT'
  const symbolUs = 'AAPL'
  const symbolFutures = 'WTI/1'
  const symbolMarkPrice = 'S|NVDA-USDT:PERP:LINEAR'
  let oldEnv: NodeJS.ProcessEnv

  const dataStockQuotesAsia = {
    base: symbolAsia,
    endpoint: 'stock_quotes',
  }

  const dataStockQuotesKrw = {
    base: symbolKrw,
    endpoint: 'stock_quotes',
  }

  const dataStockQuotesUs = {
    base: symbolUs,
    endpoint: 'stock_quotes',
  }

  const dataCmeFutures = {
    base: symbolFutures,
    endpoint: 'cme_futures',
  }

  const dataMarkPrice = {
    exchange: 'binance',
    base: symbolMarkPrice,
    endpoint: 'markprice',
  }

  const dataMarkPriceSpot = {
    exchange: 'binance',
    base: 'BTC-USDT:SPOT',
    type: 'top_of_book_spot',
    quote_normalisation: false,
    endpoint: 'markprice',
  }

  beforeAll(async () => {
    oldEnv = JSON.parse(JSON.stringify(process.env))
    process.env['ASIA_WS_API_ENDPOINT'] = wsEndpointAsia
    process.env['KRW_WS_API_ENDPOINT'] = wsEndpointKrw
    process.env['US_WS_API_ENDPOINT'] = wsEndpointUs
    process.env['FUTURES_WS_API_ENDPOINT'] = wsEndpointFutures
    process.env['WS_API_ENDPOINT'] = wsEndpoint
    process.env['ASIA_API_KEY'] = 'fake-api-key'
    process.env['KRW_API_KEY'] = 'fake-api-key'
    process.env['US_API_KEY'] = 'fake-api-key'
    process.env['FUTURES_API_KEY'] = 'fake-api-key'
    mockWebSocketProvider(WebSocketClassProvider)
    mockWsServerAsia = mockWebsocketServer(wsEndpointAsia, symbolAsia)
    mockWsServerKrw = mockWebsocketServer(wsEndpointKrw, symbolKrw)
    mockWsServerUs = mockWebsocketServer(wsEndpointUs, symbolUs)
    mockWsServerFutures = mockFuturesWebsocketServer(wsEndpointFutures)
    mockWsServerMarkPrice = mockMarkPriceWebsocketServer(wsEndpointMarkPrice, markPriceTopics)

    const adapter = (await import('./../../src')).adapter
    testAdapter = await TestAdapter.startWithMockedCache(adapter, {
      clock: FakeTimers.install(),
      testAdapter: {} as TestAdapter<never>,
    })

    // Send initial request to start background execute and wait for cache to be filled with results

    await testAdapter.request(dataStockQuotesAsia)
    await testAdapter.request(dataStockQuotesKrw)
    await testAdapter.request(dataStockQuotesUs)
    await testAdapter.request(dataCmeFutures)
    await testAdapter.request(dataMarkPrice)
    await testAdapter.request(dataMarkPriceSpot)
    await testAdapter.waitForCache(6)
  })

  afterAll(async () => {
    setEnvVariables(oldEnv)
    mockWsServerAsia?.close()
    mockWsServerKrw?.close()
    mockWsServerUs?.close()
    mockWsServerFutures?.close()
    mockWsServerMarkPrice?.close()
    testAdapter.clock?.uninstall()
    await testAdapter.api.close()
  })

  describe('stock_quotes endpoint', () => {
    it('should return success for Asian stock symbol', async () => {
      const response = await testAdapter.request(dataStockQuotesAsia)
      expect(response.json()).toMatchSnapshot()
    })

    it('should return success for KRW stock symbol', async () => {
      const response = await testAdapter.request(dataStockQuotesKrw)
      expect(response.statusCode).toBe(200)
      expect(response.json()).toMatchSnapshot()
    })

    it('should return success for US stock symbol', async () => {
      const response = await testAdapter.request(dataStockQuotesUs)
      expect(response.json()).toMatchSnapshot()
    })
  })

  describe('cme_futures endpoint', () => {
    it('should return success', async () => {
      const response = await testAdapter.request(dataCmeFutures)
      expect(response.json()).toMatchSnapshot()
    })
  })

  describe('markprice endpoint', () => {
    it('should return the top of book mid price', async () => {
      const response = await testAdapter.request(dataMarkPrice)
      expect(response.statusCode).toBe(200)
      expect(response.json()).toMatchSnapshot()
    })

    it('should return the spot top of book mid price for a lo-tech spot symbol', async () => {
      const response = await testAdapter.request(dataMarkPriceSpot)
      expect(response.statusCode).toBe(200)
      expect(response.json()).toMatchSnapshot()
    })

    it('should reject a spot request that is not in the lo-tech symbol format', async () => {
      const response = await testAdapter.request({ ...dataMarkPriceSpot, base: 'BTCUSDT' })
      expect(response.statusCode).toBe(400)
    })

    it('should accept a plain symbol that an override maps to the lo-tech spot symbol', async () => {
      const response = await testAdapter.request({
        ...dataMarkPriceSpot,
        base: 'BTCUSDT',
        overrides: { 'lo-tech': { BTCUSDT: 'BTC-USDT:SPOT' } },
      })
      expect(response.statusCode).toBe(200)
      expect(response.json().data).toEqual({ mid: 100, bid: 99, ask: 101 })
    })

    it('should reject a spot symbol requested without the spot type', async () => {
      const response = await testAdapter.request({
        exchange: 'binance',
        base: 'BTC-USDT:SPOT',
        endpoint: 'markprice',
      })
      expect(response.statusCode).toBe(400)
    })

    it('should keep native and normalized perpetuals of a symbol on separate connections', async () => {
      const native = { ...dataMarkPrice, quote_normalisation: false }
      await testAdapter.request(native)
      await testAdapter.waitForCache(6)

      const forSymbol = (usd: boolean) =>
        markPriceTopics.filter(
          (t) => t.topic['symbol'] === symbolMarkPrice && (t.topic['quote'] === 'USD') === usd,
        )
      expect(forSymbol(true)).toHaveLength(1)
      expect(forSymbol(false)).toHaveLength(1)
      expect(forSymbol(true)[0].connection).not.toBe(forSymbol(false)[0].connection)

      const response = await testAdapter.request(native)
      expect(response.statusCode).toBe(200)
      expect(response.json().data).toEqual({ mid: 100, bid: 99, ask: 101 })
    })

    it.each([
      ['true', true],
      ['unset (defaults to true)', undefined],
    ])('should reject spot with quote_normalisation %s', async (_label, quote_normalisation) => {
      const response = await testAdapter.request({ ...dataMarkPriceSpot, quote_normalisation })
      expect(response.statusCode).toBe(400)
    })

    it('should return an error when the exchange does not match a configured venue', async () => {
      const response = await testAdapter.request({
        exchange: 'unknown-exchange',
        base: symbolMarkPrice,
        endpoint: 'markprice',
      })
      expect(response.statusCode).toBe(400)
      expect(response.json()).toMatchSnapshot()
    })
  })
})
