import {
  TestAdapter,
  setEnvVariables,
} from '@chainlink/external-adapter-framework/util/testing-utils'
import nock from 'nock'

describe('auth refresh on 401', () => {
  let testAdapter: TestAdapter
  let oldEnv: NodeJS.ProcessEnv
  let spy: jest.SpyInstance

  beforeAll(async () => {
    oldEnv = JSON.parse(JSON.stringify(process.env))
    process.env.API_ENDPOINT = 'https://open.syncnav.com/api'
    process.env.CLIENT_ID = 'clientId'
    process.env.CLIENT_SECRET = 'secret'
    process.env.GRANT_TYPE = 'grant-type'
    process.env.BACKGROUND_EXECUTE_MS = '0'
    process.env.RETRY = '0'

    spy = jest.spyOn(Date, 'now').mockReturnValue(new Date('2001-01-01T11:11:11.111Z').getTime())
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

  beforeEach(() => {
    nock.cleanAll()
  })

  it('invalidates the cached token and retries a nav request once on 401', async () => {
    let tokenRequests = 0
    nock('https://open.syncnav.com')
      .post('/api/oauth/token')
      .reply(() => {
        tokenRequests++
        return [
          200,
          {
            access_token: tokenRequests === 1 ? 'stale-token' : 'fresh-token',
            token_type: 'Bearer',
            expires: 3600,
          },
        ]
      })
      .persist()

    nock('https://open.syncnav.com/api')
      .get('/funds/8/nav-daily')
      .reply(function () {
        if (this.req.headers.authorization === 'Bearer stale-token') {
          return [401, { code: 401, message: 'token expired' }]
        }
        return [
          200,
          {
            code: 0,
            message: 'success',
            data: {
              list: [
                {
                  fundId: 8,
                  fundName: 'CashPlus_BSC',
                  netAssetValueDate: '2025-08-26',
                  netAssetValue: '105.129',
                  assetsUnderManagement: '1001295.273276',
                  outstandingShares: '9524.444',
                  netIncomeExpenses: '0',
                },
              ],
            },
          },
        ]
      })
      .persist()

    const response = await testAdapter.request({ endpoint: 'nav', fundId: 8 })
    expect(response.statusCode).toBe(200)
    expect(response.json().result).toBe(105.129)
    expect(tokenRequests).toBeGreaterThanOrEqual(2)
  })
})
