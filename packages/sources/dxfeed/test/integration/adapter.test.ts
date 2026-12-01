/**
 * Adapter surface and the preserved REST price fallback: the package identity,
 * the settings, the required base input, the static override, and the
 * quoteSymbols source selection.
 */
import { Adapter } from '@chainlink/external-adapter-framework/adapter'
import {
  setEnvVariables,
  TestAdapter,
} from '@chainlink/external-adapter-framework/util/testing-utils'
import nock from 'nock'
import packageJson from '../../package.json'
import { config } from '../../src/config'
import { mockEventsReply, REST_URL } from './fixtures'

const DEFAULT_REST_URL = REST_URL
const REST_TRADE_PRICE = 100.25
const REST_QUOTE_BID = 100.5

describe('adapter surface and REST price fallback', () => {
  let oldEnv: NodeJS.ProcessEnv
  let testAdapter: TestAdapter
  let adapter: Adapter

  const request = (data: object) => testAdapter.request(data)
  const json = (response: { json: () => unknown }) => response.json() as Record<string, unknown>

  beforeAll(async () => {
    oldEnv = JSON.parse(JSON.stringify(process.env))
    delete process.env.WS_API_ENDPOINT
    delete process.env.API_ENDPOINT
    process.env.API_USERNAME = 'rest-user'
    process.env.API_PASSWORD = 'rest-pass'
    jest.spyOn(Date, 'now').mockReturnValue(1700000000000)
    nock.disableNetConnect()

    adapter = (await import('./../../src')).adapter as unknown as Adapter
    adapter.rateLimiting = undefined
    testAdapter = await TestAdapter.startWithMockedCache(adapter, {
      testAdapter: {} as TestAdapter<never>,
    })
  })

  afterAll(async () => {
    setEnvVariables(oldEnv)
    await testAdapter.api.close()
    nock.cleanAll()
    nock.enableNetConnect()
    jest.restoreAllMocks()
  })

  afterEach(() => {
    nock.cleanAll()
  })

  it('is the DXFEED adapter package', () => {
    expect(adapter.name).toBe('DXFEED')
    expect(packageJson.name).toBe('@chainlink/dxfeed-adapter')
    expect(Object.keys(adapter.endpointsMap)).toEqual(
      expect.arrayContaining(['price', 'stock', 'stock_quotes']),
    )
  })

  it('declares WS_API_ENDPOINT as a sensitive setting with no default', () => {
    const definition = (
      config as unknown as {
        settingsDefinition: Record<string, { default?: unknown; sensitive?: boolean }>
      }
    ).settingsDefinition.WS_API_ENDPOINT
    expect(definition.default).toBeUndefined()
    expect(definition.sensitive).toBe(true)
    expect(config.settings.WS_API_ENDPOINT).toBeUndefined()
  })

  it('declares the credentials as settings and marks the password sensitive', () => {
    const definitions = (
      config as unknown as {
        settingsDefinition: Record<string, { default?: unknown; sensitive?: boolean }>
      }
    ).settingsDefinition
    expect(definitions.API_USERNAME.default).toBeUndefined()
    expect(definitions.API_PASSWORD.default).toBeUndefined()
    expect(definitions.API_USERNAME.sensitive).toBe(false)
    expect(definitions.API_PASSWORD.sensitive).toBe(true)
    expect(config.settings.API_USERNAME).toBe('rest-user')
    expect(config.settings.API_PASSWORD).toBe('rest-pass')
  })

  it('uses the REST default endpoint when API_ENDPOINT is not set', () => {
    expect(config.settings.API_ENDPOINT).toBe(DEFAULT_REST_URL)
  })

  it('rejects a stock_quotes request without WS_API_ENDPOINT with a 400', async () => {
    const response = await request({ endpoint: 'stock_quotes', base: 'TSLA' })
    expect(response.statusCode).toBe(400)
    expect(json(response)).toMatchSnapshot()
  })

  it('rejects a price ws request without WS_API_ENDPOINT with a 400', async () => {
    const response = await request({ endpoint: 'price', base: 'TSLA', transport: 'ws' })
    expect(response.statusCode).toBe(400)
    expect(json(response)).toMatchSnapshot()
  })

  it('serves the stock alias over the REST fallback', async () => {
    mockEventsReply({ trade: { TSLA: REST_TRADE_PRICE } }, ['TSLA']).persist()
    const response = await request({ endpoint: 'stock', base: 'TSLA' })
    expect(response.statusCode).toBe(200)
    expect(json(response).result).toBe(REST_TRADE_PRICE)
    expect(json(response)).toMatchSnapshot()
  })

  it('reads Quote.bidPrice for a quoteSymbols symbol on the REST path', async () => {
    mockEventsReply({ quote: { 'USO/USD:AFX': REST_QUOTE_BID } }, ['USO/USD:AFX'])
    const response = await request({ base: 'USO/USD:AFX' })
    expect(response.statusCode).toBe(200)
    expect(json(response).result).toBe(REST_QUOTE_BID)
    expect(json(response)).toMatchSnapshot()
  })

  it('applies the static WTI override before the REST transport', async () => {
    mockEventsReply({ quote: { 'USO/USD:AFX': REST_QUOTE_BID } }, ['USO/USD:AFX'])
    const response = await request({ base: 'WTI' })
    expect(response.statusCode).toBe(200)
    expect(json(response).result).toBe(REST_QUOTE_BID)
    expect(json(response)).toMatchSnapshot()
  })

  it('serves every base alias without the endpoint field', async () => {
    mockEventsReply({ trade: { TSLA: REST_TRADE_PRICE } }, ['TSLA']).persist()
    const aliases = ['from', 'symbol', 'asset', 'coin', 'ticker', 'market']
    for (const alias of aliases) {
      const response = await request({ [alias]: 'TSLA' })
      expect(response.statusCode).toBe(200)
      expect(json(response).result).toBe(REST_TRADE_PRICE)
    }
    expect(json(await request({ from: 'TSLA' }))).toMatchSnapshot()
  })

  it('rejects a request without base with a 400', async () => {
    const response = await request({ endpoint: 'price' })
    expect(response.statusCode).toBe(400)
    expect(json(response)).toMatchSnapshot()
  })

  it('reports a REST reply without the requested event as a 502', async () => {
    mockEventsReply({}, ['MISSING'])
    const response = await request({ base: 'MISSING' })
    expect(response.statusCode).toBe(502)
    expect(json(response)).toMatchSnapshot()
  })
})
