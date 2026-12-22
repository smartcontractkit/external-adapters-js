import {
  setEnvVariables,
  TestAdapter,
} from '@chainlink/external-adapter-framework/util/testing-utils'
import * as nock from 'nock'
import {
  COMPUTE_FEED_ID,
  mockComputeErrorResponse,
  mockComputeIncompleteResponse,
  mockComputeInsufficientDataResponse,
  mockComputeInvalidSettingsResponse,
  mockComputeResponse,
  mockComputeResponseWithParamsAndEndTs,
} from './fixtures'

describe('compute endpoint', () => {
  let testAdapter: TestAdapter
  let oldEnv: NodeJS.ProcessEnv
  let spy: jest.SpyInstance

  const computeData = {
    endpoint: 'compute',
    feedId: COMPUTE_FEED_ID,
    method: 'trimmed_mean',
    windowSeconds: 60,
  }

  beforeAll(async () => {
    oldEnv = JSON.parse(JSON.stringify(process.env))
    process.env.API_USERNAME = 'fake-username'
    process.env.API_PASSWORD = 'fake-password'
    // Disable requester retries so provider errors surface deterministically
    process.env.RETRY = '0'

    const mockDate = new Date('2001-01-01T11:11:11.111Z')
    spy = jest.spyOn(Date, 'now').mockReturnValue(mockDate.getTime())

    const adapter = (await import('./../../src')).adapter
    adapter.rateLimiting = undefined
    testAdapter = await TestAdapter.startWithMockedCache(adapter, {
      testAdapter: {} as TestAdapter<never>,
    })
  })

  afterAll(async () => {
    setEnvVariables(oldEnv)
    await testAdapter.api.close()
    nock.restore()
    nock.cleanAll()
    spy.mockRestore()
  })

  it('should return the trimmed mean without sending params or endTs when omitted', async () => {
    mockComputeResponse()
    const response = await testAdapter.request(computeData)
    expect(response.statusCode).toBe(200)
    const json = response.json()
    expect(json.result).toBe('64640960000000000000000')
    expect(json.data.params).toEqual({ trimPct: 20 })
    expect(json.data).not.toHaveProperty('metadata')
    expect(json.timestamps.providerIndicatedTimeUnixMs).toBe(978347470 * 1000)
    expect(json).toMatchSnapshot()
  })

  it('should send params and endTs when provided', async () => {
    mockComputeResponseWithParamsAndEndTs()
    const response = await testAdapter.request({
      ...computeData,
      params: { trimPct: 10 },
      endTs: 1730000060,
    })
    expect(response.statusCode).toBe(200)
    const json = response.json()
    expect(json.data.params).toEqual({ trimPct: 10 })
    expect(json.data.windowStartTs).toBe(1730000000)
    expect(json.data.windowEndTs).toBe(1730000060)
    expect(json.timestamps.providerIndicatedTimeUnixMs).toBe(1730000060 * 1000)
    expect(json).toMatchSnapshot()
  })

  it('should return 502 when provider returns 503 insufficient data', async () => {
    mockComputeInsufficientDataResponse()
    const response = await testAdapter.request({ ...computeData, feedId: '0x0006' })
    expect(response.statusCode).toBe(502)
    expect(response.json()).toMatchSnapshot()
  })

  it('should return 502 carrying the provider message when the provider rejects the settings', async () => {
    mockComputeInvalidSettingsResponse()
    const response = await testAdapter.request({ ...computeData, params: { trimPct: 50 } })
    expect(response.statusCode).toBe(502)
    expect(response.json().errorMessage).toContain('trimPct must be between 0 and 49, got 50')
  })

  it('should return 502 when provider returns 500', async () => {
    mockComputeErrorResponse()
    const response = await testAdapter.request({ ...computeData, feedId: '0x0004' })
    expect(response.statusCode).toBe(502)
    expect(response.json()).toMatchSnapshot()
  })

  it('should return 502 when provider returns incomplete response', async () => {
    mockComputeIncompleteResponse()
    const response = await testAdapter.request({ ...computeData, feedId: '0x0005' })
    expect(response.statusCode).toBe(502)
    expect(response.json()).toMatchSnapshot()
  })

  it.each(['feedId', 'method', 'windowSeconds'])(
    'should return 400 when %s is missing',
    async (field) => {
      const request: Record<string, unknown> = { ...computeData }
      delete request[field]
      const response = await testAdapter.request(request)
      expect(response.statusCode).toBe(400)
    },
  )

  it('should return 400 for an unknown method', async () => {
    const response = await testAdapter.request({ ...computeData, method: 'twap' })
    expect(response.statusCode).toBe(400)
  })

  it('should return 400 for an unknown setting in params rather than dropping it', async () => {
    const response = await testAdapter.request({
      ...computeData,
      params: { trimPcct: 10, minSamples: 54 },
    })
    expect(response.statusCode).toBe(400)
    expect(response.json().error.message).toBe(
      'params has unknown settings: trimPcct, minSamples. Expected one of: trimPct',
    )
  })

  it.each([
    ['a string', '{"trimPct":20}'],
    ['an array', [20]],
  ])('should return 400 when params is %s', async (_, params) => {
    const response = await testAdapter.request({ ...computeData, params })
    expect(response.statusCode).toBe(400)
  })

  it('should reject allowedMarketStatuses, since its reports have no market status', async () => {
    const response = await testAdapter.request({
      ...computeData,
      allowedMarketStatuses: ['open'],
    })
    expect(response.statusCode).toBe(400)
    expect(response.json().error.message).toBe(
      'allowedMarketStatuses is not supported by the compute endpoint, whose reports have no market status',
    )
  })
})
