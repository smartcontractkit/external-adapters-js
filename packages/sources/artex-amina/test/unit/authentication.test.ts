import { createHmac } from 'crypto'
import { BaseEndpointTypes } from '../../src/endpoint/positions'
import { buildPositionHeaders } from '../../src/transport/authentication'

const NOW = 978347471111
const USER_ID = 'test-user-id'
const HMAC_SECRET = 'test-hmac-secret'
const ACCESS_TOKEN = 'test-access-token-1'
const AGREEMENT_NUMBER = '111111-1'
const PATH = '/api/b2c/v1/securities/portfolios/900000001/positions'

const settings = {
  API_ENDPOINT: 'https://amina.test',
  AMINA_USER_ID: USER_ID,
  AMINA_PASSWORD: 'test-password',
  AMINA_HMAC_SECRET: HMAC_SECRET,
} as unknown as BaseEndpointTypes['Settings']

const headerValue = (headers: Record<string, string>, name: string): string | undefined => {
  const found = Object.entries(headers).find(([key]) => key.toLowerCase() === name.toLowerCase())
  return found === undefined ? undefined : found[1]
}

describe('buildPositionHeaders', () => {
  beforeEach(() => {
    jest.spyOn(Date, 'now').mockReturnValue(NOW)
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('signs the method, timestamp, nonce, uri, user ID and agreement number', () => {
    const headers = buildPositionHeaders({
      path: PATH,
      accessToken: ACCESS_TOKEN,
      agreementNumber: AGREEMENT_NUMBER,
      settings,
    })

    const timestamp = headerValue(headers, 'Amina-Timestamp')
    const nonce = headerValue(headers, 'Amina-Nonce')

    expect(timestamp).toBe(String(Math.floor(NOW / 1000)))
    expect(nonce).toBeTruthy()
    expect(headerValue(headers, 'Authorization')).toBe(`Bearer ${ACCESS_TOKEN}`)
    expect(headerValue(headers, 'Amina-Uri')).toBe(PATH)
    expect(headerValue(headers, 'Amina-Context-Agreement-Number')).toBe(AGREEMENT_NUMBER)

    const message = ['GET', timestamp, nonce, PATH, USER_ID, AGREEMENT_NUMBER].join('\n')
    const signature = createHmac('sha256', HMAC_SECRET).update(message).digest('base64')

    expect(headerValue(headers, 'Amina-Signature')).toBe(signature)
  })
})
