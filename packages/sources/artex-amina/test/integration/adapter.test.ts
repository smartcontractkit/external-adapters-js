import { TestAdapter } from '@chainlink/external-adapter-framework/util/testing-utils'
import nock from 'nock'
import {
  AGREEMENT_NUMBER,
  API_ENDPOINT,
  HMAC_SECRET,
  PASSWORD,
  USER_ID,
  headerValue,
  mockLoginStatus,
  mockLoginSuccess,
  mockPositionsPage,
  mockPositionsStatus,
  mockRefreshStatus,
  mockRefreshSuccess,
  position,
  positionsPath,
} from './fixtures'

const ENV_KEYS = [
  'API_ENDPOINT',
  'AMINA_USER_ID',
  'AMINA_PASSWORD',
  'AMINA_HMAC_SECRET',
  'BACKGROUND_EXECUTE_MS_HTTP',
  'EA_PORT',
  'METRICS_ENABLED',
]

const NOW = new Date('2001-01-01T11:11:11.111Z').getTime()
const ACCESS_TOKEN = 'test-access-token-1'
const FIRST_ACCESS_TOKEN = ACCESS_TOKEN
const SECOND_ACCESS_TOKEN = 'test-access-token-2'
const REFRESH_TOKEN = 'test-refresh-token-1'

const requestData = (portfolio: string, isin: string) => ({
  endpoint: 'positions',
  portfolio,
  isin,
  agreementNumber: AGREEMENT_NUMBER,
})

type Harness = {
  testAdapter: TestAdapter
  sourceAdapter: typeof import('./../../src')['adapter']
  spy: jest.SpyInstance
  oldEnv: NodeJS.ProcessEnv
}

// Each block starts its own adapter, as the three original files did: the
// adapter keeps one token holder for its lifetime, and R21 needs a holder with
// no token so that the login reply is the failing call.
const startHarness = async (): Promise<Harness> => {
  const oldEnv = { ...process.env }
  process.env.API_ENDPOINT = API_ENDPOINT
  process.env.AMINA_USER_ID = USER_ID
  process.env.AMINA_PASSWORD = PASSWORD
  process.env.AMINA_HMAC_SECRET = HMAC_SECRET
  process.env.BACKGROUND_EXECUTE_MS_HTTP = '0'
  process.env.EA_PORT = '0'
  process.env.METRICS_ENABLED = 'false'

  const spy = jest.spyOn(Date, 'now').mockReturnValue(NOW)

  if (!nock.isActive()) {
    nock.activate()
  }
  nock.disableNetConnect()

  jest.resetModules()
  const { TestAdapter: FreshTestAdapter } = await import(
    '@chainlink/external-adapter-framework/util/testing-utils'
  )
  const { adapter } = await import('./../../src')
  adapter.rateLimiting = undefined
  const testAdapter = await FreshTestAdapter.startWithMockedCache(adapter, {
    testAdapter: {} as TestAdapter<never>,
  })

  return { testAdapter, sourceAdapter: adapter, spy, oldEnv }
}

const stopHarness = async ({ testAdapter, spy, oldEnv }: Harness): Promise<void> => {
  ENV_KEYS.forEach((key) => {
    if (oldEnv[key] === undefined) {
      delete process.env[key]
    } else {
      process.env[key] = oldEnv[key]
    }
  })
  await testAdapter?.api.close()
  nock.cleanAll()
  nock.restore()
  nock.enableNetConnect()
  spy.mockRestore()
}

beforeEach(() => {
  nock.cleanAll()
})

describe('execute', () => {
  let harness: Harness

  beforeAll(async () => {
    harness = await startHarness()
  })

  afterAll(async () => {
    await stopHarness(harness)
  })

  it('exposes ARTEX_AMINA with positions as the default endpoint and the three required inputs', () => {
    const endpoint = harness.sourceAdapter.endpoints[0]

    expect(harness.sourceAdapter.name).toBe('ARTEX_AMINA')
    expect(harness.sourceAdapter.defaultEndpoint).toBe('positions')
    expect(harness.sourceAdapter.endpoints.map((item) => item.name)).toEqual(['positions'])

    const params = endpoint.inputParameters.params
    expect(params.map((param) => param.name).sort()).toEqual([
      'agreementNumber',
      'isin',
      'portfolio',
    ])
    params.forEach((param) => {
      expect(param.definition).toMatchObject({ required: true, type: 'string' })
    })
  })

  it('rejects a request that omits a required input', async () => {
    const response = await harness.testAdapter.request({
      endpoint: 'positions',
      portfolio: '900000001',
    })

    expect(response.statusCode).toBe(400)
    expect(response.json()).toMatchSnapshot()
  })

  it('returns the v9 report for the matching position with one login and one page', async () => {
    const portfolio = '900000001'
    const isin = 'DE0000000001'
    const otherIsin = 'DE0000000002'
    const quantity = 7654.321

    const login = mockLoginSuccess(ACCESS_TOKEN, REFRESH_TOKEN)
    const page = mockPositionsPage(portfolio, 0, {
      positions: [position(otherIsin, 12.5), position(isin, quantity)],
      totalPages: 1,
      last: true,
    })

    const loginBodies: unknown[] = []
    login.on('request', (_request: unknown, _interceptor: unknown, body: string) => {
      loginBodies.push(JSON.parse(body))
    })
    const pageHeaders: Record<string, unknown>[] = []
    page.on('request', (request: { headers: Record<string, unknown> }) => {
      pageHeaders.push(request.headers)
    })

    const response = await harness.testAdapter.request(requestData(portfolio, isin))

    expect(login.isDone()).toBe(true)
    expect(loginBodies).toEqual([{ username: USER_ID, password: PASSWORD }])
    expect(page.isDone()).toBe(true)
    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchSnapshot()

    expect(pageHeaders).toHaveLength(1)
    const headers = pageHeaders[0]
    expect(headerValue(headers, 'authorization')).toBe(`Bearer ${ACCESS_TOKEN}`)
    expect(headerValue(headers, 'amina-uri')).toBe(positionsPath(portfolio))
    expect(headerValue(headers, 'amina-context-agreement-number')).toBe(AGREEMENT_NUMBER)
    expect(headerValue(headers, 'amina-timestamp')).toBe(String(Math.floor(NOW / 1000)))
    expect(headerValue(headers, 'amina-nonce')).toBeTruthy()
    expect(headerValue(headers, 'amina-signature')).toBeTruthy()
  })

  it('returns 502 when no position matches the requested ISIN', async () => {
    const portfolio = '900000005'
    // The background loop runs this subscription again after the reply. Keeping
    // the same provider reply means every pass produces the same branch error,
    // so the snapshot pins the no-match path and not a connection failure.
    mockLoginSuccess(ACCESS_TOKEN, REFRESH_TOKEN).persist()
    mockPositionsPage(portfolio, 0, { positions: [], totalPages: 1, last: true }).persist()

    const response = await harness.testAdapter.request(requestData(portfolio, 'DE0000000099'))

    expect(response.statusCode).toBe(502)
    expect(response.json()).toMatchSnapshot()
  })

  it('returns 502 when the provider rejects the positions request', async () => {
    const portfolio = '900000006'
    mockLoginSuccess(ACCESS_TOKEN, REFRESH_TOKEN).persist()
    mockPositionsStatus(portfolio, 0, 400, { title: 'Bad signature', status: 400 }).persist()

    const response = await harness.testAdapter.request(requestData(portfolio, 'DE0000000006'))

    expect(response.statusCode).toBe(502)
    expect(response.json()).toMatchSnapshot()
  })

  it('returns 502 with the provider text when the rejection body is plain text', async () => {
    const portfolio = '900000016'
    mockLoginSuccess(ACCESS_TOKEN, REFRESH_TOKEN).persist()
    mockPositionsStatus(portfolio, 0, 403, 'Invented provider text').persist()

    const response = await harness.testAdapter.request(requestData(portfolio, 'DE0000000016'))

    expect(response.statusCode).toBe(502)
    expect(response.json()).toMatchSnapshot()
  })

  it('returns 502 when the ISIN appears on more than one page', async () => {
    const portfolio = '900000009'
    const isin = 'DE0000000009'
    mockLoginSuccess(ACCESS_TOKEN, REFRESH_TOKEN).persist()
    mockPositionsPage(portfolio, 0, {
      positions: [position(isin, 10.5)],
      totalPages: 2,
      last: false,
    }).persist()
    mockPositionsPage(portfolio, 1, {
      positions: [position(isin, 20.25)],
      totalPages: 2,
      last: true,
    }).persist()

    const response = await harness.testAdapter.request(requestData(portfolio, isin))

    expect(response.statusCode).toBe(502)
    expect(response.json()).toMatchSnapshot()
  })

  it('publishes a zero quantity', async () => {
    const portfolio = '900000010'
    const isin = 'DE0000000010'
    mockLoginSuccess(ACCESS_TOKEN, REFRESH_TOKEN)
    mockPositionsPage(portfolio, 0, {
      positions: [position(isin, 0)],
      totalPages: 1,
      last: true,
    })

    const response = await harness.testAdapter.request(requestData(portfolio, isin))

    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchSnapshot()
  })

  it('publishes a quantity with four decimal places unchanged', async () => {
    const portfolio = '900000011'
    const isin = 'DE0000000011'
    mockLoginSuccess(ACCESS_TOKEN, REFRESH_TOKEN)
    mockPositionsPage(portfolio, 0, {
      positions: [position(isin, 4321.9876)],
      totalPages: 1,
      last: true,
    })

    const response = await harness.testAdapter.request(requestData(portfolio, isin))

    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchSnapshot()
  })

  it('returns 502 for a quantity with five decimal places', async () => {
    const portfolio = '900000012'
    const isin = 'DE0000000012'
    mockLoginSuccess(ACCESS_TOKEN, REFRESH_TOKEN).persist()
    mockPositionsPage(portfolio, 0, {
      positions: [position(isin, 1.23456)],
      totalPages: 1,
      last: true,
    }).persist()

    const response = await harness.testAdapter.request(requestData(portfolio, isin))

    expect(response.statusCode).toBe(502)
    expect(response.json()).toMatchSnapshot()
  })

  it('returns 502 for a negative quantity', async () => {
    const portfolio = '900000013'
    const isin = 'DE0000000013'
    mockLoginSuccess(ACCESS_TOKEN, REFRESH_TOKEN).persist()
    mockPositionsPage(portfolio, 0, {
      positions: [position(isin, -1.5)],
      totalPages: 1,
      last: true,
    }).persist()

    const response = await harness.testAdapter.request(requestData(portfolio, isin))

    expect(response.statusCode).toBe(502)
    expect(response.json()).toMatchSnapshot()
  })
})

describe('login', () => {
  const cases: [string, number, Record<string, unknown>][] = [
    ['a 200 reply without tokens', 200, {}],
    ['a 401 reply', 401, { title: 'Unauthorized' }],
  ]

  let harness: Harness

  beforeAll(async () => {
    harness = await startHarness()
  })

  afterAll(async () => {
    await stopHarness(harness)
  })

  it.each(cases)('returns 502 for %s', async (_label, status, body) => {
    const portfolio = status === 200 ? '900000007' : '900000008'

    // The background loop retries the subscription. The same login reply on
    // every pass keeps the error on the row's branch instead of a connection
    // failure from an exhausted mock.
    mockLoginStatus(status, body).persist()
    const positions = mockPositionsPage(portfolio, 0, {
      positions: [],
      totalPages: 1,
      last: true,
    }).persist()

    const response = await harness.testAdapter.request({
      endpoint: 'positions',
      portfolio,
      isin: 'DE0000000007',
      agreementNumber: AGREEMENT_NUMBER,
    })

    expect(positions.isDone()).toBe(false)
    expect(response.statusCode).toBe(502)
    expect(response.json()).toMatchSnapshot()
  })
})

describe('token renewal', () => {
  let harness: Harness

  beforeAll(async () => {
    harness = await startHarness()
  })

  afterAll(async () => {
    await stopHarness(harness)
  })

  it('refreshes the access token on a 401 and replays the page with a new token and nonce', async () => {
    const portfolio = '900000003'
    const isin = 'DE0000000003'

    mockLoginSuccess(FIRST_ACCESS_TOKEN, REFRESH_TOKEN).persist()
    const rejected = mockPositionsStatus(portfolio, 0, 401)
    const refresh = mockRefreshSuccess(REFRESH_TOKEN, SECOND_ACCESS_TOKEN, REFRESH_TOKEN)
    const replay = mockPositionsPage(portfolio, 0, {
      positions: [position(isin, 321.5)],
      totalPages: 1,
      last: true,
    })

    const rejectedHeaders: Record<string, unknown>[] = []
    const replayHeaders: Record<string, unknown>[] = []
    const refreshBodies: unknown[] = []
    rejected.on('request', (request: { headers: Record<string, unknown> }) => {
      rejectedHeaders.push(request.headers)
    })
    replay.on('request', (request: { headers: Record<string, unknown> }) => {
      replayHeaders.push(request.headers)
    })
    refresh.on('request', (_request: unknown, _interceptor: unknown, body: string) => {
      refreshBodies.push(JSON.parse(body))
    })

    const response = await harness.testAdapter.request(requestData(portfolio, isin))

    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchSnapshot()

    expect(rejectedHeaders).toHaveLength(1)
    expect(refreshBodies).toEqual([{ refreshToken: REFRESH_TOKEN }])
    expect(replayHeaders).toHaveLength(1)
    expect(headerValue(replayHeaders[0], 'authorization')).toBe(`Bearer ${SECOND_ACCESS_TOKEN}`)
    expect(headerValue(replayHeaders[0], 'amina-nonce')).not.toBe(
      headerValue(rejectedHeaders[0], 'amina-nonce'),
    )
  })

  it('logs in again when the refresh is refused and replays the page', async () => {
    const portfolio = '900000004'
    const isin = 'DE0000000004'

    const login = mockLoginSuccess(FIRST_ACCESS_TOKEN, REFRESH_TOKEN).persist()
    mockPositionsStatus(portfolio, 0, 401)
    const refresh = mockRefreshStatus(REFRESH_TOKEN, 401)
    const replay = mockPositionsPage(portfolio, 0, {
      positions: [position(isin, 654.25)],
      totalPages: 1,
      last: true,
    })

    const loginBodies: unknown[] = []
    const refreshBodies: unknown[] = []
    const replayHeaders: Record<string, unknown>[] = []
    login.on('request', (_request: unknown, _interceptor: unknown, body: string) => {
      loginBodies.push(JSON.parse(body))
    })
    refresh.on('request', (_request: unknown, _interceptor: unknown, body: string) => {
      refreshBodies.push(JSON.parse(body))
    })
    replay.on('request', (request: { headers: Record<string, unknown> }) => {
      replayHeaders.push(request.headers)
    })

    const response = await harness.testAdapter.request(requestData(portfolio, isin))

    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchSnapshot()

    expect(refreshBodies).toEqual([{ refreshToken: REFRESH_TOKEN }])
    expect(loginBodies.length).toBeGreaterThanOrEqual(1)
    loginBodies.forEach((body) => {
      expect(body).toEqual({ username: USER_ID, password: PASSWORD })
    })
    expect(replayHeaders).toHaveLength(1)
    expect(headerValue(replayHeaders[0], 'authorization')).toBe(`Bearer ${FIRST_ACCESS_TOKEN}`)
  })

  it('returns 502 when the refresh is rejected with a non-401 error', async () => {
    const portfolio = '900000014'
    const isin = 'DE0000000014'

    // Repeating the same replies keeps every background pass on this branch,
    // so the snapshot holds the refresh error and not a connection failure.
    mockLoginSuccess(FIRST_ACCESS_TOKEN, REFRESH_TOKEN).persist()
    mockPositionsStatus(portfolio, 0, 401).persist()
    const refresh = mockRefreshStatus(REFRESH_TOKEN, 500).persist()

    const refreshBodies: unknown[] = []
    refresh.on('request', (_request: unknown, _interceptor: unknown, body: string) => {
      refreshBodies.push(JSON.parse(body))
    })

    const response = await harness.testAdapter.request(requestData(portfolio, isin))

    expect(response.statusCode).toBe(502)
    expect(response.json()).toMatchSnapshot()
    expect(refreshBodies[0]).toEqual({ refreshToken: REFRESH_TOKEN })
  })

  it('returns 502 when the replay after a refresh is rejected with 401', async () => {
    const portfolio = '900000015'
    const isin = 'DE0000000015'

    mockLoginSuccess(FIRST_ACCESS_TOKEN, REFRESH_TOKEN).persist()
    const page = mockPositionsStatus(portfolio, 0, 401).persist()
    const refresh = mockRefreshSuccess(REFRESH_TOKEN, SECOND_ACCESS_TOKEN, REFRESH_TOKEN).persist()

    // The adapter keeps one token holder for its lifetime, so an earlier case
    // can leave it with a token. Record the order instead: page, refresh,
    // replay, and the replay carries the token that the refresh returned.
    const events: string[] = []
    page.on('request', (request: { headers: Record<string, unknown> }) => {
      events.push(`page ${headerValue(request.headers, 'authorization')}`)
    })
    const refreshBodies: unknown[] = []
    refresh.on('request', (_request: unknown, _interceptor: unknown, body: string) => {
      refreshBodies.push(JSON.parse(body))
      events.push('refresh')
    })

    const response = await harness.testAdapter.request(requestData(portfolio, isin))

    expect(response.statusCode).toBe(502)
    expect(response.json()).toMatchSnapshot()
    expect(refreshBodies[0]).toEqual({ refreshToken: REFRESH_TOKEN })

    // A refresh only happens after a 401 page, so the pass that sends the
    // refresh has already made the rejected page request. The request that
    // follows the refresh is the replay, and it carries the renewed token.
    const refreshIndex = events.indexOf('refresh')
    expect(refreshIndex).toBeGreaterThanOrEqual(0)
    expect(events[refreshIndex + 1]).toBe(`page Bearer ${SECOND_ACCESS_TOKEN}`)
  })
})
