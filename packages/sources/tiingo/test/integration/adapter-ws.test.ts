import { WebSocketClassProvider } from '@chainlink/external-adapter-framework/transports'
import {
  mockWebSocketProvider,
  MockWebsocketServer,
  runAllUntilTime,
  setEnvVariables,
  TestAdapter,
} from '@chainlink/external-adapter-framework/util/testing-utils'
import FakeTimers from '@sinonjs/fake-timers'
import * as lwbaTransport from '../../src/transport/crypto-lwba'
import {
  mockCryptoLwbaWebSocketServer,
  mockCryptoWebSocketServer,
  mockForexWebSocketServer,
  mockIexWebSocketServer,
  mockStockQuotesWebSocketServer,
} from './fixtures'

describe('websocket', () => {
  let mockWsServerCrypto: MockWebsocketServer | undefined
  let mockWsServerCryptoLwba: MockWebsocketServer | undefined
  let mockWsServerIex: MockWebsocketServer | undefined
  let mockWsServerStockQuotes: MockWebsocketServer | undefined
  let mockWsServerForex: MockWebsocketServer | undefined
  let testAdapter: TestAdapter
  const wsEndpoint = 'ws://localhost:9090'
  let oldEnv: NodeJS.ProcessEnv

  const priceData = {
    base: 'eth',
    quote: 'usd',
  }
  const spreadData = {
    endpoint: 'crypto_lwba',
    base: 'eth',
    quote: 'usd',
  }
  const priceDataAapl = {
    endpoint: 'iex',
    base: 'aapl',
    transport: 'ws',
  }
  const stockQuotesDataAapl = {
    endpoint: 'stock_quotes',
    base: 'aapl',
  }
  const stockQuotesDataIndex = {
    endpoint: 'stock_quotes',
    from: 'US30',
    to: 'USD',
    assetType: 'indices',
    overrides: { tiingo: { US30: 'us30usd' } },
  }
  const stockQuotesDataEtf = {
    endpoint: 'stock_quotes',
    base: 'aapl',
    assetType: 'etfs',
  }
  const priceDataForex = {
    endpoint: 'forex',
    base: 'eur',
    quote: 'usd',
  }

  beforeAll(async () => {
    oldEnv = JSON.parse(JSON.stringify(process.env))
    process.env['WS_API_ENDPOINT'] = wsEndpoint
    process.env['API_KEY'] = 'fake-api-key'
    process.env['EQUITIES_API_KEY'] = 'fake-equities-api-key'
    process.env['WS_SUBSCRIPTION_UNRESPONSIVE_TTL'] = '180000'
    process.env['CACHE_MAX_AGE'] = '150000'
    process.env['WS_SUBSCRIPTION_TTL'] = '180000'

    // Start mock web socket server
    mockWebSocketProvider(WebSocketClassProvider)
    mockWsServerCrypto = mockCryptoWebSocketServer(wsEndpoint + '/crypto-synth')
    mockWsServerCryptoLwba = mockCryptoLwbaWebSocketServer(wsEndpoint + '/crypto-synth-top')
    mockWsServerIex = mockIexWebSocketServer(wsEndpoint + '/iex')
    mockWsServerStockQuotes = mockStockQuotesWebSocketServer(wsEndpoint + '/equity/intraday')
    mockWsServerForex = mockForexWebSocketServer(wsEndpoint + '/fx')

    const adapter = (await import('./../../src')).adapter
    testAdapter = await TestAdapter.startWithMockedCache(adapter, {
      clock: FakeTimers.install(),
      testAdapter: {} as TestAdapter<never>,
    })

    // Send initial request to start background execute and wait for cache to be filled with results
    await testAdapter.request(priceData)
    await testAdapter.request(spreadData)
    await testAdapter.request(priceDataAapl)
    await testAdapter.request(stockQuotesDataAapl)
    await testAdapter.request(priceDataForex)
    await testAdapter.waitForCache(5)
  })

  afterAll(async () => {
    setEnvVariables(oldEnv)
    mockWsServerCrypto?.close()
    mockWsServerCryptoLwba?.close()
    mockWsServerIex?.close()
    mockWsServerStockQuotes?.close()
    mockWsServerForex?.close()
    testAdapter.clock?.uninstall()
    await testAdapter.api.close()
  })

  describe('crypto endpoint', () => {
    it('should return success', async () => {
      const response = await testAdapter.request(priceData)
      expect(response.json()).toMatchSnapshot()
    })
  })

  describe('crypto_lwba endpoint', () => {
    it('should return success', async () => {
      const response = await testAdapter.request(spreadData)
      expect(response.json()).toMatchSnapshot()
    })
    it('should only subscribe once', async () => {
      const lwbaDataLowercase = {
        endpoint: 'crypto_lwba',
        base: 'eth',
        quote: 'usd',
      }
      const lwbaDataUppercase = {
        endpoint: 'crypto_lwba',
        base: 'ETH',
        quote: 'USD',
      }
      const response1 = await testAdapter.request(lwbaDataLowercase)
      expect(response1.json()).toMatchSnapshot()

      const response2 = await testAdapter.request(lwbaDataUppercase)
      expect(response2.json()).toMatchSnapshot()

      expect(lwbaTransport.transport.subscriptionSet.getAll()).toHaveLength(1)
    })
    it('should keep the last valid value after an invariant violation', async () => {
      // fast forward to next message (which contains an invariant violation).
      // The framework rejects it on the cache write, and an error does not replace a cached value.
      testAdapter.clock.tick(5000)
      const response = await testAdapter.request(spreadData)
      expect(response.json()).toMatchSnapshot()
    })
  })

  describe('forex endpoint', () => {
    it('should return success', async () => {
      const response = await testAdapter.request(priceDataForex)
      expect(response.json()).toMatchSnapshot()
    })
  })

  describe('stock_quotes endpoint', () => {
    it('A request should return success', async () => {
      const response = await testAdapter.request(stockQuotesDataAapl)
      expect(response.json()).toMatchSnapshot()
      expect(response.statusCode).toBe(200)
    })

    it('non-index assetType should still be served from the equities feed', async () => {
      const response = await testAdapter.request(stockQuotesDataEtf)
      expect(response.statusCode).toBe(200)
      expect(response.json().data.mid_price).toBe(316.0025)
    })
  })

  describe('iex endpoint', () => {
    it('iex A request should return success', async () => {
      const response = await testAdapter.request(priceDataAapl)
      expect(response.json()).toMatchSnapshot()
    })

    it('should update the ttl after heartbeat is received', async () => {
      // The cache ttl is 150 seconds. Mocked heartbeat message is sent after 10s after connection which should
      // update the ttl and therefore after 152 seconds (from the initial message) we can access the asset
      // This test is extremely fragile and depends on timeouts that happen
      // during other tests.
      await runAllUntilTime(testAdapter.clock, 152000)
      const response = await testAdapter.request(priceDataAapl)
      expect(response.statusCode).toBe(200)
      expect(response.json()).toMatchSnapshot()
    })
  })

  // Kept last: the iex heartbeat test above depends on the fake clock state left by earlier tests.
  describe('stock_quotes endpoint (indices via FX feed)', () => {
    it('indices request should be served from the FX feed', async () => {
      await testAdapter.request(stockQuotesDataIndex)
      await testAdapter.waitForCache(1)
      const response = await testAdapter.request(stockQuotesDataIndex)
      expect(response.statusCode).toBe(200)
      expect(response.json().data).toEqual({
        mid_price: 53473.72,
        bid_price: 53472.47,
        bid_volume: 0,
        ask_price: 53474.97,
        ask_volume: 0,
      })
      expect(response.json()).toMatchSnapshot()
    })
  })

  // Kept last: these advance the fake clock, which earlier tests depend on
  describe('forex endpoint (metals bid, mid and ask)', () => {
    it('XAU/USD should return bid, mid and ask in data', async () => {
      await testAdapter.request({ endpoint: 'forex', base: 'xau', quote: 'usd' })
      await testAdapter.waitForCache(1)
      const response = await testAdapter.request({ endpoint: 'forex', base: 'xau', quote: 'usd' })
      expect(response.statusCode).toBe(200)
      expect(response.json().data).toEqual({
        result: 3616.8,
        bid: 3616.5,
        mid: 3616.8,
        ask: 3617.1,
      })
      expect(response.json()).toMatchSnapshot()
    })

    it('XAG/USD with crossed quote should return result only', async () => {
      await testAdapter.request({ endpoint: 'forex', base: 'xag', quote: 'usd' })
      await testAdapter.waitForCache(1)
      const response = await testAdapter.request({ endpoint: 'forex', base: 'xag', quote: 'usd' })
      expect(response.statusCode).toBe(200)
      expect(response.json().data).toEqual({ result: 42.5 })
      expect(response.json().data).not.toHaveProperty('bid')
      expect(response.json().data).not.toHaveProperty('mid')
      expect(response.json().data).not.toHaveProperty('ask')
      expect(response.json()).toMatchSnapshot()
    })

    it('XAU/EUR should return result only', async () => {
      await testAdapter.request({ endpoint: 'forex', base: 'xau', quote: 'eur' })
      await testAdapter.waitForCache(1)
      const response = await testAdapter.request({ endpoint: 'forex', base: 'xau', quote: 'eur' })
      expect(response.statusCode).toBe(200)
      expect(response.json().data).toEqual({ result: 3390.5 })
      expect(response.json().data).not.toHaveProperty('bid')
      expect(response.json().data).not.toHaveProperty('mid')
      expect(response.json().data).not.toHaveProperty('ask')
      expect(response.json()).toMatchSnapshot()
    })
  })
})
