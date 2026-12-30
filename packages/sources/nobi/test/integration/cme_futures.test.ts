import { WebSocketClassProvider } from '@chainlink/external-adapter-framework/transports'
import {
  mockWebSocketProvider,
  MockWebsocketServer,
  setEnvVariables,
  TestAdapter,
} from '@chainlink/external-adapter-framework/util/testing-utils'
import FakeTimers from '@sinonjs/fake-timers'
import { mockFuturesWebsocketServer } from './fixtures'

describe('cme_futures', () => {
  let mockWsServer: MockWebsocketServer | undefined
  let testAdapter: TestAdapter
  const quotesWsEndpoint = 'wss://nobi.futures/api/ws'
  let oldEnv: NodeJS.ProcessEnv

  const request = { base: 'Commodity:ALL:CL1', quote: 'USD', endpoint: 'cme_futures' }

  beforeAll(async () => {
    oldEnv = JSON.parse(JSON.stringify(process.env))
    process.env['API_KEY'] = 'fake-api-key'
    process.env['QUOTES_API_ENDPOINT'] = quotesWsEndpoint
    process.env['QUOTES_API_KEY'] = 'fake-quotes-api-key'

    mockWebSocketProvider(WebSocketClassProvider)
    mockWsServer = mockFuturesWebsocketServer(quotesWsEndpoint)

    const adapter = (await import('./../../src')).adapter
    testAdapter = await TestAdapter.startWithMockedCache(adapter, {
      clock: FakeTimers.install(),
      testAdapter: {} as TestAdapter<never>,
    })

    await testAdapter.request(request)
    await testAdapter.waitForCache(1)
  })

  afterAll(async () => {
    setEnvVariables(oldEnv)
    mockWsServer?.close()
    testAdapter.clock?.uninstall()
    await testAdapter.api.close()
  })

  it('should return the futures data', async () => {
    const response = await testAdapter.request(request)
    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchSnapshot()
  })

  it('should reject a base without the commodity prefix', async () => {
    const response = await testAdapter.request({ ...request, base: 'Equity:US:AAPL' })
    expect(response.statusCode).toBe(400)
    expect(response.json().error.message).toBe(
      'Invalid base for cme_futures endpoint, must start with Commodity:ALL:',
    )
  })

  it('should reject requireVolume', async () => {
    const response = await testAdapter.request({ ...request, requireVolume: true })
    expect(response.statusCode).toBe(400)
    expect(response.json().error.message).toBe(
      'cme_futures endpoint does not support requireVolume',
    )
  })

  it('should reject a commodity base on stock_quotes', async () => {
    const response = await testAdapter.request({ ...request, endpoint: 'stock_quotes' })
    expect(response.statusCode).toBe(400)
    expect(response.json().error.message).toBe(
      'For base that start with Commodity:ALL:, must use cme_futures endpoint',
    )
  })
})
