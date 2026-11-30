import { EndpointContext } from '@chainlink/external-adapter-framework/adapter'
import { metrics } from '@chainlink/external-adapter-framework/metrics'
import { LoggerFactoryProvider } from '@chainlink/external-adapter-framework/util'
import { Requester } from '@chainlink/external-adapter-framework/util/requester'
import { AdapterError } from '@chainlink/external-adapter-framework/validation/error'
import { config } from '../../src/config'
import { BaseEndpointTypes, inputParameters } from '../../src/endpoint/positions'
import { TokenManager } from '../../src/transport/auth'
import { fetchAllPositions, fetchPositionsPage } from '../../src/transport/request'

const log = jest.fn()
const debugLog = jest.fn()
const logger = {
  fatal: log,
  error: log,
  warn: log,
  info: log,
  debug: debugLog,
  trace: debugLog,
  msgPrefix: 'mock-logger',
}

LoggerFactoryProvider.set({ child: () => logger })
metrics.initialize()

const NOW = 978347471111
const API_ENDPOINT = 'https://amina.test'
const USER_ID = 'test-user-id'
const PASSWORD = 'test-password'
const HMAC_SECRET = 'test-hmac-secret'
const ACCESS_TOKEN = 'test-access-token-1'
const REFRESH_TOKEN = 'test-refresh-token-1'
const AGREEMENT_NUMBER = '111111-1'
const PORTFOLIO = '900000001'
const ENDPOINT_NAME = 'positions'
const TRANSPORT_NAME = 'default_single_transport'
const PAGE_SIZE = 2000
const AUTH_URL = `${API_ENDPOINT}/api/b2c/v1/auth`
const POSITIONS_PATH = `/api/b2c/v1/securities/portfolios/${PORTFOLIO}/positions`
const POSITIONS_URL = `${API_ENDPOINT}${POSITIONS_PATH}`
const TIMESTAMPS = {
  providerDataRequestedUnixMs: NOW,
  providerDataReceivedUnixMs: NOW,
}

const adapterSettings = {
  API_ENDPOINT,
  AMINA_USER_ID: USER_ID,
  AMINA_PASSWORD: PASSWORD,
  AMINA_HMAC_SECRET: HMAC_SECRET,
  BACKGROUND_EXECUTE_MS_HTTP: 1000,
  CACHE_MAX_AGE: 360_000,
  MAX_COMMON_KEY_SIZE: 300,
  DEFAULT_CACHE_KEY: 'DEFAULT_CACHE_KEY',
  FEED_ID_JSON: false,
  CACHE_PREFIX: '',
} as unknown as BaseEndpointTypes['Settings']

const context = {
  endpointName: ENDPOINT_NAME,
  inputParameters,
  adapterSettings,
} as EndpointContext<BaseEndpointTypes>

type RequestConfig = {
  method?: string
  baseURL?: string
  url?: string
  params?: Record<string, unknown>
  headers?: Record<string, unknown>
  data?: unknown
}

type PageReply = {
  positions: { isin: string; quantity: number }[]
  totalPages: number
  last: boolean
}

const requesterRequest = jest.fn()
const requester = { request: requesterRequest } as unknown as Requester

const requestUrl = (request: RequestConfig): string => {
  const url = new URL(request.url ?? '', request.baseURL ?? 'http://invalid.test')
  Object.entries(request.params ?? {}).forEach(([key, value]) => {
    url.searchParams.set(key, String(value))
  })
  return url.toString()
}

const headerValue = (
  headers: Record<string, unknown> | undefined,
  name: string,
): string | undefined => {
  const found = Object.entries(headers ?? {}).find(
    ([key]) => key.toLowerCase() === name.toLowerCase(),
  )
  return found === undefined ? undefined : String(found[1])
}

const isAuth = (request: RequestConfig): boolean => requestUrl(request) === AUTH_URL
const isPositions = (request: RequestConfig): boolean =>
  requestUrl(request).startsWith(POSITIONS_URL)
const pageOf = (request: RequestConfig): number => Number(request.params?.page)

const reply = (data: unknown) => ({
  response: { status: 200, data },
  timestamps: TIMESTAMPS,
})

const loginReply = { accessToken: ACCESS_TOKEN, refreshToken: REFRESH_TOKEN }

const servePages = (pages: Record<number, unknown>): void => {
  requesterRequest.mockImplementation(async (_key: string, request: RequestConfig) => {
    if (isAuth(request)) {
      return reply(loginReply)
    }
    if (isPositions(request)) {
      const page = pageOf(request)
      if (!(page in pages)) {
        throw new Error(`Unexpected page: ${page}`)
      }
      return reply(pages[page])
    }
    throw new Error(`Unexpected provider URL: ${requestUrl(request)}`)
  })
}

const requests = (predicate: (request: RequestConfig) => boolean): RequestConfig[] =>
  requesterRequest.mock.calls.map((call: unknown[]) => call[1] as RequestConfig).filter(predicate)

let tokens: TokenManager

const newTokens = (): TokenManager =>
  new TokenManager(requester, adapterSettings, ENDPOINT_NAME, TRANSPORT_NAME)

describe('fetchPositionsPage', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    jest.spyOn(Date, 'now').mockReturnValue(NOW)
    tokens = newTokens()
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('calls the positions endpoint with the page, size 2000 and the signed headers', async () => {
    const pageReply: PageReply = {
      positions: [{ isin: 'DE0000000001', quantity: 7654.321 }],
      totalPages: 1,
      last: true,
    }
    servePages({ 2: pageReply })

    const result = await fetchPositionsPage(
      requester,
      context,
      TRANSPORT_NAME,
      tokens,
      PORTFOLIO,
      AGREEMENT_NUMBER,
      2,
    )

    expect(result).toEqual(pageReply)

    const positionsRequests = requests(isPositions)
    expect(positionsRequests).toHaveLength(1)
    const request = positionsRequests[0]

    expect((request.method ?? 'GET').toUpperCase()).toBe('GET')
    expect(requestUrl(request)).toBe(`${POSITIONS_URL}?page=2&size=${PAGE_SIZE}`)
    expect(headerValue(request.headers, 'Authorization')).toBe(`Bearer ${ACCESS_TOKEN}`)
    expect(headerValue(request.headers, 'Amina-Uri')).toBe(POSITIONS_PATH)
    expect(headerValue(request.headers, 'Amina-Context-Agreement-Number')).toBe(AGREEMENT_NUMBER)
    expect(headerValue(request.headers, 'Amina-Timestamp')).toBe(String(Math.floor(NOW / 1000)))
    expect(headerValue(request.headers, 'Amina-Nonce')).toBeTruthy()
    expect(headerValue(request.headers, 'Amina-Signature')).toBeTruthy()
  })

  it.each([
    ['positions is not an array', { positions: null, totalPages: 1, last: true }],
    ['totalPages is not a number', { positions: [], totalPages: '1', last: true }],
    ['last is not a boolean', { positions: [], totalPages: 1, last: 'true' }],
  ])('rejects a reply when %s', async (_label, pageReply) => {
    servePages({ 0: pageReply })

    const error = await fetchPositionsPage(
      requester,
      context,
      TRANSPORT_NAME,
      tokens,
      PORTFOLIO,
      AGREEMENT_NUMBER,
      0,
    ).then(
      () => undefined,
      (failure: unknown) => failure,
    )

    expect(error).toBeInstanceOf(AdapterError)
    expect(error).toMatchObject({ statusCode: 502 })
  })
})

describe('fetchAllPositions', () => {
  const page0: PageReply = {
    positions: [{ isin: 'XS0000000001', quantity: 11.5 }],
    totalPages: 2,
    last: false,
  }
  const page1: PageReply = {
    positions: [{ isin: 'XS0000000002', quantity: 22.75 }],
    totalPages: 2,
    last: true,
  }

  beforeEach(() => {
    jest.clearAllMocks()
    jest.spyOn(Date, 'now').mockReturnValue(NOW)
    tokens = newTokens()
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('reuses one access token for every page', async () => {
    servePages({ 0: page0, 1: page1 })

    const positions = await fetchAllPositions(
      requester,
      context,
      TRANSPORT_NAME,
      tokens,
      PORTFOLIO,
      AGREEMENT_NUMBER,
    )

    expect(positions).toEqual([...page0.positions, ...page1.positions])
    expect(requests(isAuth)).toHaveLength(1)

    const positionsRequests = requests(isPositions)
    expect(positionsRequests).toHaveLength(2)
    positionsRequests.forEach((request) => {
      expect(headerValue(request.headers, 'Authorization')).toBe(`Bearer ${ACCESS_TOKEN}`)
    })
  })

  it('stops after the page whose last is true and returns every page', async () => {
    servePages({ 0: page0, 1: page1 })

    const positions = await fetchAllPositions(
      requester,
      context,
      TRANSPORT_NAME,
      tokens,
      PORTFOLIO,
      AGREEMENT_NUMBER,
    )

    expect(positions).toEqual([...page0.positions, ...page1.positions])
    expect(requests(isPositions).map(pageOf)).toEqual([0, 1])
  })
})

const CONFIG_ENV_KEYS = [
  'API_ENDPOINT',
  'AMINA_USER_ID',
  'AMINA_PASSWORD',
  'AMINA_HMAC_SECRET',
  'RETRY',
]

const PRODUCTION_ENDPOINT = 'https://integration.aminagroup.io'

describe('adapter config', () => {
  let oldConfigEnv: NodeJS.ProcessEnv

  beforeAll(() => {
    oldConfigEnv = { ...process.env }
    CONFIG_ENV_KEYS.forEach((key) => delete process.env[key])
  })

  afterAll(() => {
    CONFIG_ENV_KEYS.forEach((key) => {
      if (oldConfigEnv[key] === undefined) {
        delete process.env[key]
      } else {
        process.env[key] = oldConfigEnv[key]
      }
    })
  })

  it('defaults API_ENDPOINT to the production host', () => {
    config.initialize()

    expect(config.settings.API_ENDPOINT).toBe(PRODUCTION_ENDPOINT)
    expect(config.getSettingDebugDetails('API_ENDPOINT')).toMatchObject({
      type: 'string',
      sensitive: false,
    })
  })

  it('declares the three credential settings with the required secretness', () => {
    expect(config.getSettingDebugDetails('AMINA_USER_ID')).toMatchObject({
      type: 'string',
      sensitive: false,
    })
    expect(config.getSettingDebugDetails('AMINA_PASSWORD')).toMatchObject({
      type: 'string',
      sensitive: true,
    })
    expect(config.getSettingDebugDetails('AMINA_HMAC_SECRET')).toMatchObject({
      type: 'string',
      sensitive: true,
    })
  })

  it('keeps RETRY at 0, not the framework default 1', () => {
    config.initialize()

    expect(config.settings.RETRY).toBe(0)
    expect(config.options?.envDefaultOverrides?.RETRY).toBe(0)
  })
})
