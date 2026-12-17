import { LoggerFactoryProvider } from '@chainlink/external-adapter-framework/util'
import { makeStub } from '@chainlink/external-adapter-framework/util/testing-utils'

LoggerFactoryProvider.set()

jest.mock('node-schedule', () => ({
  RecurrenceRule: class {},
  scheduleJob: jest.fn(() => ({ cancel: jest.fn() })),
}))

const mockGetAggregatedAddressList = jest.fn()
jest.mock('../../src/transport/common', () => ({
  getAggregatedAddressList: (...args: any[]) => mockGetAggregatedAddressList(...args),
}))

import { AddressListTransport } from '../../src/transport/address'

describe('AddressListTransport', () => {
  const transportName = 'address'
  const endpointName = 'address'

  const makeTransport = async (overrides: Record<string, unknown> = {}) => {
    const transport = new AddressListTransport()
    const responseCache = {
      get: jest.fn().mockResolvedValue(undefined),
      getCacheKey: jest.fn((_name: string, param: unknown) => JSON.stringify(param)),
      write: jest.fn().mockResolvedValue(undefined),
    }
    const settings = makeStub('settings', {
      SCHEDULER_HOUR: 17,
      SCHEDULER_MINUTES: 1,
      SCHEDULER_TIMEZONE: 'UTC',
      MAX_RETRIES: 2,
      RETRY_INTERVAL_MS: 1000,
      BACKGROUND_EXECUTE_MS: 0,
      WARMUP_SUBSCRIPTION_TTL: 60000,
      ...overrides,
    } as any)
    const dependencies = makeStub('dependencies', {
      responseCache,
      requester: { request: jest.fn() },
      subscriptionSetFactory: { buildSet: jest.fn() },
    } as any)
    await transport.initialize(dependencies, settings, endpointName, transportName)
    return { transport, responseCache, settings }
  }

  const param = { network: 'bitcoin', chainId: 'mainnet', anchorage: { vaultId: 'v' } } as any
  const context = { adapterSettings: { BACKGROUND_EXECUTE_MS: 0 } } as any

  beforeEach(() => {
    jest.useFakeTimers()
    jest.clearAllMocks()
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  it('fetches immediately in backgroundHandler when the cache is empty', async () => {
    jest.useRealTimers()
    const { transport, responseCache } = await makeTransport()
    const response = { statusCode: 200, data: { result: [] } }
    mockGetAggregatedAddressList.mockResolvedValue(response)

    await transport.backgroundHandler(context, [param])

    expect(mockGetAggregatedAddressList).toHaveBeenCalledTimes(1)
    expect(responseCache.write).toHaveBeenCalledWith(transportName, [
      { params: param, response },
    ])
  })

  it('writes a 502 after retries are exhausted', async () => {
    const { transport, responseCache } = await makeTransport({ MAX_RETRIES: 2 })
    mockGetAggregatedAddressList.mockRejectedValue(new Error('source down'))

    await transport.execute(param)
    expect(mockGetAggregatedAddressList).toHaveBeenCalledTimes(1)
    expect((transport as any).retryTimers.size).toBe(1)

    jest.advanceTimersByTime(1000)
    await Promise.resolve()
    await Promise.resolve()
    await Promise.resolve()

    expect(mockGetAggregatedAddressList).toHaveBeenCalledTimes(2)
    expect(responseCache.write).toHaveBeenCalledWith(transportName, [
      {
        params: param,
        response: expect.objectContaining({
          statusCode: 502,
          errorMessage: expect.stringContaining('source down'),
        }),
      },
    ])
  })

  it('cancels pending retries when a subscription is removed', async () => {
    const { transport } = await makeTransport({ MAX_RETRIES: 3 })
    mockGetAggregatedAddressList.mockRejectedValue(new Error('source down'))

    await transport.execute(param)
    expect((transport as any).retryTimers.size).toBe(1)

    const background = transport.backgroundHandler(context, [])
    await jest.runOnlyPendingTimersAsync()
    await background
    expect((transport as any).retryTimers.size).toBe(0)

    jest.advanceTimersByTime(5000)
    await Promise.resolve()
    expect(mockGetAggregatedAddressList).toHaveBeenCalledTimes(1)
  })
})
