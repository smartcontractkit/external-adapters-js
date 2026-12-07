import { Adapter } from '@chainlink/external-adapter-framework/adapter'
import { WebSocketClassProvider } from '@chainlink/external-adapter-framework/transports'
import {
  mockWebSocketProvider,
  MockWebsocketServer,
  setEnvVariables,
  TestAdapter,
} from '@chainlink/external-adapter-framework/util/testing-utils'
import FakeTimers from '@sinonjs/fake-timers'
import { mockWebSocketServer } from './fixtures'

describe('websocket', () => {
  let mockWsServer: MockWebsocketServer | undefined
  let testAdapter: TestAdapter
  const wsEndpoint = 'ws://localhost:9090'
  let oldEnv: NodeJS.ProcessEnv

  const stockData = {
    base: 'TSLA',
    transport: 'ws',
  }
  const stockOvernightData = {
    base: 'AAPL:USLF24',
    transport: 'ws',
  }
  const stockFreshData = {
    base: 'AMZN:USLF24',
    transport: 'ws',
  }
  const quoteData = {
    base: 'TSLA',
    endpoint: 'stock_quotes',
  }
  const quoteMulti1Data = {
    base: 'MULTI_1',
    endpoint: 'stock_quotes',
  }
  const quoteMulti2Data = {
    base: 'MULTI_2',
    endpoint: 'stock_quotes',
  }
  const quoteOXData = {
    base: 'OX',
    endpoint: 'stock_quotes',
  }
  const quoteOceadData = {
    base: 'AAPL:OCEAD',
    endpoint: 'stock_quotes',
  }

  beforeAll(async () => {
    oldEnv = JSON.parse(JSON.stringify(process.env))
    process.env['WS_SUBSCRIPTION_TTL'] = '10000'
    process.env['CACHE_MAX_AGE'] = '10000'
    process.env['CACHE_POLLING_MAX_RETRIES'] = '0'
    process.env['WS_API_ENDPOINT'] = wsEndpoint

    // Start mock web socket server
    mockWebSocketProvider(WebSocketClassProvider)
    mockWsServer = mockWebSocketServer(wsEndpoint)

    const adapter = (await import('./../../src')).adapter as unknown as Adapter
    testAdapter = await TestAdapter.startWithMockedCache(adapter, {
      clock: FakeTimers.install(),
      testAdapter: {} as TestAdapter<never>,
    })

    // Send initial request to start background execute and wait for cache to be filled with result
    await testAdapter.request(quoteData)
    await testAdapter.request(quoteMulti1Data)
    await testAdapter.request(quoteMulti2Data)
    await testAdapter.request(stockData)
    await testAdapter.request(stockOvernightData)
    await testAdapter.request(stockFreshData)
    await testAdapter.waitForCache(12)
  })

  afterAll(async () => {
    setEnvVariables(oldEnv)
    mockWsServer?.close()
    testAdapter.clock?.uninstall()
    await testAdapter.api.close()
  })

  describe('stock endpoint', () => {
    it('should return success', async () => {
      const response = await testAdapter.request(stockData)
      expect(response.json()).toMatchSnapshot()
    })
    it('should return success - overnight', async () => {
      const response = await testAdapter.request(stockOvernightData)
      expect(response.json()).toMatchSnapshot()
    })
    it('should return success - latest data', async () => {
      const response = await testAdapter.request(stockFreshData)
      expect(response.json()).toMatchSnapshot()
    })
    it('should error on invalid data', async () => {
      const response = await testAdapter.request({
        base: 'INVALID_TRADE:USLF24',
        transport: 'ws',
      })
      expect(response.json()).toMatchSnapshot()
    })
  })

  describe('quote endpoint', () => {
    it('should return success', async () => {
      const response = await testAdapter.request(quoteData)
      expect(response.json()).toMatchSnapshot()
    })

    it('should return success - requireVolume', async () => {
      const response = await testAdapter.request({ ...quoteData, requireVolume: true })
      expect(response.json()).toMatchSnapshot()
    })

    it('should return success for 1st item in multi message', async () => {
      const response = await testAdapter.request(quoteMulti1Data)
      expect(response.json()).toMatchSnapshot()
    })

    it('should return success for 2nd item in multi message', async () => {
      const response = await testAdapter.request(quoteMulti2Data)
      expect(response.json()).toMatchSnapshot()
    })

    it('should return bid when ask is 0', async () => {
      const response = await testAdapter.request({
        base: 'NO_ASK',
        endpoint: 'stock_quotes',
      })
      expect(response.json()).toMatchSnapshot()
    })

    it('should return ask when bid is 0', async () => {
      const response = await testAdapter.request({
        base: 'NO_BID',
        endpoint: 'stock_quotes',
      })
      expect(response.json()).toMatchSnapshot()
    })

    it('should return success when missing volume and not requireVolume', async () => {
      const response = await testAdapter.request({
        base: 'NO_VOLUME',
        endpoint: 'stock_quotes',
      })
      expect(response.json()).toMatchSnapshot()
    })

    it('should throw error when missing volume and requireVolume', async () => {
      const response = await testAdapter.request({
        base: 'NO_VOLUME',
        endpoint: 'stock_quotes',
        requireVolume: true,
      })
      expect(response.json()).toMatchSnapshot()
    })

    it('error when data length is not valid', async () => {
      const response = await testAdapter.request({
        base: 'INVALID_DATA',
        endpoint: 'stock_quotes',
      })
      expect(response.json()).toMatchSnapshot()
    })

    it('error when ask is null', async () => {
      const response = await testAdapter.request({
        base: 'NULL_ASK',
        endpoint: 'stock_quotes',
      })
      expect(response.json()).toMatchSnapshot()
    })

    it('error when bid is null', async () => {
      const response = await testAdapter.request({
        base: 'NULL_BID',
        endpoint: 'stock_quotes',
      })
      expect(response.json()).toMatchSnapshot()
    })

    it('return O when isOvernight', async () => {
      const response = await testAdapter.request({ ...quoteOXData, isOvernight: true })
      expect(response.json()).toMatchSnapshot()
    })

    it('return X when not isOvernight', async () => {
      const response = await testAdapter.request({ ...quoteOXData })
      expect(response.json()).toMatchSnapshot()
    })

    it('return OCEAD quote with NUL exchange codes when isOvernight', async () => {
      const response = await testAdapter.request({ ...quoteOceadData, isOvernight: true })
      expect(response.json()).toMatchSnapshot()
    })

    it('return OCEAD quote with NUL exchange codes when isOvernight and requireVolume', async () => {
      const response = await testAdapter.request({
        ...quoteOceadData,
        isOvernight: true,
        requireVolume: true,
      })
      expect(response.json()).toMatchSnapshot()
    })

    it('return OCEAD quote with NaN sizes when isOvernight', async () => {
      const response = await testAdapter.request({
        base: 'NANSIZE:OCEAD',
        endpoint: 'stock_quotes',
        isOvernight: true,
      })
      expect(response.json()).toMatchSnapshot()
    })

    it('error on OCEAD quote with NaN sizes when isOvernight and requireVolume', async () => {
      const response = await testAdapter.request({
        base: 'NANSIZE:OCEAD',
        endpoint: 'stock_quotes',
        isOvernight: true,
        requireVolume: true,
      })
      expect(response.json()).toMatchSnapshot()
    })

    it('does not serve a mixed exchange code USLF24 quote when isOvernight', async () => {
      const response = await testAdapter.request({
        base: 'AAPL:USLF24',
        endpoint: 'stock_quotes',
        isOvernight: true,
      })
      expect(response.statusCode).not.toBe(200)
    })
  })
})
