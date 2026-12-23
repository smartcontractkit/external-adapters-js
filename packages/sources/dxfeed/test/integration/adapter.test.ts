/**
 * Adapter surface and the preserved REST price fallback: the package identity,
 * the required base input, the static override, the quoteSymbols source
 * selection, and the no-data reply.
 */
import { Adapter } from '@chainlink/external-adapter-framework/adapter'
import {
  setEnvVariables,
  TestAdapter,
} from '@chainlink/external-adapter-framework/util/testing-utils'
import nock from 'nock'
import { config } from '../../src/config'
import { mockEventsReply, REST_URL } from './fixtures'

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

  it('exposes the adapter surface and REST default', () => {
    expect(adapter.name).toBe('DXFEED')
    expect(Object.keys(adapter.endpointsMap)).toEqual(
      expect.arrayContaining(['price', 'stock', 'stock_quotes']),
    )
    expect(config.settings.API_ENDPOINT).toBe(REST_URL)
  })

  it('serves the REST fallback and applies overrides', async () => {
    mockEventsReply(
      {
        trade: { TSLA: REST_TRADE_PRICE },
        quote: { 'USO/USD:AFX': REST_QUOTE_BID },
      },
      [],
    ).persist()

    let response = await request({ endpoint: 'stock', base: 'TSLA' })
    expect(response.statusCode).toBe(200)
    expect(json(response).result).toBe(REST_TRADE_PRICE)

    response = await request({ base: 'USO/USD:AFX' })
    expect(response.statusCode).toBe(200)
    expect(json(response).result).toBe(REST_QUOTE_BID)

    response = await request({ base: 'WTI' })
    expect(response.statusCode).toBe(200)
    expect(json(response).result).toBe(REST_QUOTE_BID)
  })

  it('validates requests', async () => {
    const missingBase = await request({ endpoint: 'price' })
    expect(missingBase.statusCode).toBe(400)

    const missingWs = await request({ endpoint: 'price', base: 'TSLA', transport: 'ws' })
    expect(missingWs.statusCode).toBe(400)

    const settings = config.settings as unknown as Record<string, string | undefined>
    const saved = {
      WS_API_ENDPOINT: settings.WS_API_ENDPOINT,
      API_USERNAME: settings.API_USERNAME,
      API_PASSWORD: settings.API_PASSWORD,
    }
    try {
      settings.WS_API_ENDPOINT = 'ws://localhost:1234/dxlink'
      settings.API_USERNAME = undefined
      expect((await request({ endpoint: 'price', base: 'TSLA', transport: 'ws' })).statusCode).toBe(
        400,
      )
      expect((await request({ endpoint: 'stock_quotes', base: 'TSLA' })).statusCode).toBe(400)

      settings.API_USERNAME = 'rest-user'
      settings.API_PASSWORD = undefined
      expect((await request({ endpoint: 'price', base: 'TSLA', transport: 'ws' })).statusCode).toBe(
        400,
      )
      expect((await request({ endpoint: 'stock_quotes', base: 'TSLA' })).statusCode).toBe(400)
    } finally {
      Object.assign(settings, saved)
    }
  })

  it('returns 502 for provider errors', async () => {
    mockEventsReply({}, ['MISSING'])
    let response = await request({ base: 'MISSING' })
    expect(response.statusCode).toBe(502)

    mockEventsReply({ trade: { REST_INVALID: -1 } }, ['REST_INVALID'])
    response = await request({ endpoint: 'price', base: 'REST_INVALID' })
    expect(response.statusCode).toBe(502)
  })
})
