import nock from 'nock'

// Invented values: the credentials, portfolio numbers, ISINs and quantities of
// the provider are not part of this package.
export const API_ENDPOINT = 'https://amina.test'
export const USER_ID = 'test-user-id'
export const PASSWORD = 'test-password'
export const HMAC_SECRET = 'test-hmac-secret'
export const AGREEMENT_NUMBER = '111111-1'

export const PAGE_SIZE = 2000

export const AUTH_PATH = '/api/b2c/v1/auth'
export const positionsPath = (portfolio: string): string =>
  `/api/b2c/v1/securities/portfolios/${portfolio}/positions`

export interface PositionsPage {
  positions: Record<string, unknown>[]
  totalPages: number
  last: boolean
}

// The shape of one recorded position; the values are invented.
export const position = (isin: string, quantity: number): Record<string, unknown> => ({
  isin,
  marketValueChf: 12345.6789,
  quantity,
  buyingRate: 111.11,
  costPrice: 2222.0,
  performance: 3.5,
  rate: 99.99,
  instrument: {
    isin,
    symbol: 'TEST',
    type: 2,
    name: 'Invented Holding',
    shortName: 'Invented',
    exchange: 'TEST',
    price: 99.99,
    currency: 'CHF',
  },
  currency: 'CHF',
})

export const loginReply = (accessToken: string, refreshToken: string) => ({
  accessToken,
  refreshToken,
})

export const headerValue = (
  headers: Record<string, unknown> | undefined,
  name: string,
): string | undefined => {
  const found = Object.entries(headers ?? {}).find(
    ([key]) => key.toLowerCase() === name.toLowerCase(),
  )
  return found === undefined ? undefined : String(found[1])
}

export const mockLoginSuccess = (accessToken: string, refreshToken: string): nock.Scope =>
  nock(API_ENDPOINT, { encodedQueryParams: true })
    .post(AUTH_PATH, { username: USER_ID, password: PASSWORD })
    .reply(200, loginReply(accessToken, refreshToken))

export const mockLoginStatus = (status: number, body: Record<string, unknown> = {}): nock.Scope =>
  nock(API_ENDPOINT, { encodedQueryParams: true }).post(AUTH_PATH).reply(status, body)

export const mockRefreshSuccess = (
  refreshToken: string,
  accessToken: string,
  nextRefreshToken: string,
): nock.Scope =>
  nock(API_ENDPOINT, { encodedQueryParams: true })
    .post(AUTH_PATH, { refreshToken })
    .reply(200, loginReply(accessToken, nextRefreshToken))

export const mockRefreshStatus = (refreshToken: string, status: number): nock.Scope =>
  nock(API_ENDPOINT, { encodedQueryParams: true })
    .post(AUTH_PATH, { refreshToken })
    .reply(status, {})

export const mockPositionsPage = (
  portfolio: string,
  page: number,
  body: PositionsPage,
): nock.Scope =>
  nock(API_ENDPOINT, { encodedQueryParams: true })
    .get(positionsPath(portfolio))
    .query({ page: String(page), size: String(PAGE_SIZE) })
    .reply(200, body)

export const mockPositionsStatus = (
  portfolio: string,
  page: number,
  status: number,
  body: string | Record<string, unknown> = {},
): nock.Scope =>
  nock(API_ENDPOINT, { encodedQueryParams: true })
    .get(positionsPath(portfolio))
    .query({ page: String(page), size: String(PAGE_SIZE) })
    .reply(status, body)
