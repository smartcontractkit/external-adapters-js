import { expose, ServerInstance } from '@chainlink/external-adapter-framework'
import { WebSocketClassProvider } from '@chainlink/external-adapter-framework/transports'
import { sleep } from '@chainlink/external-adapter-framework/util'
import { Server } from 'mock-socket'
import { AddressInfo } from 'net'
import * as process from 'process'
import request, { SuperTest, Test } from 'supertest'
import { mockConnectionTime } from './fixtures'
import {
  createAdapter,
  mockPriceWebSocketServer,
  mockWebSocketProvider,
  setEnvVariables,
} from './setup'

describe('Price Endpoint', () => {
  let fastify: ServerInstance | undefined
  let req: SuperTest<Test>
  let mockPriceWsServer: Server | undefined
  let spy: jest.SpyInstance

  const makeRequest = (body: any) =>
    req
      .post('/')
      .send(body)
      .set('Accept', '*/*')
      .set('Content-Type', 'application/json')
      .expect('Content-Type', /json/)

  jest.setTimeout(10000)

  let oldEnv: NodeJS.ProcessEnv

  beforeAll(async () => {
    const wsEndpoint = 'ws://localhost:9090'

    oldEnv = JSON.parse(JSON.stringify(process.env))
    process.env['WS_SUBSCRIPTION_TTL'] = '5000'
    process.env['CACHE_MAX_AGE'] = '5000'
    process.env['CACHE_POLLING_MAX_RETRIES'] = '0'
    process.env['METRICS_ENABLED'] = 'false'
    process.env['WS_API_USERNAME'] = 'test-username'
    process.env['WS_API_PASSWORD'] = 'test-password'
    process.env['WS_API_ENDPOINT'] = wsEndpoint

    spy = jest.spyOn(Date, 'now').mockReturnValue(mockConnectionTime.getTime())

    mockWebSocketProvider(WebSocketClassProvider)
    mockPriceWsServer = mockPriceWebSocketServer(wsEndpoint)

    fastify = await expose(createAdapter())
    req = request(`http://localhost:${(fastify?.server.address() as AddressInfo).port}`)

    // Register every variant before the first provider message so the fan-out sees them.
    await Promise.all([
      req.post('/').send({ data: { base: 'JPY', quote: 'USD' } }),
      req.post('/').send({ data: { base: 'EUR', quote: 'USD' } }),
      req.post('/').send({ data: { base: 'EUR', quote: 'USD', bidAsk: true } }),
    ])
    await sleep(5000)
  })

  afterAll((done) => {
    spy.mockRestore()
    setEnvVariables(oldEnv)
    mockPriceWsServer?.close()
    fastify?.close(done())
  })

  it('should succeed with CAD/USD', async () => {
    const response = await makeRequest({ data: { base: 'CAD', quote: 'USD' } })
    expect(response.body).toMatchSnapshot()
  }, 30000)

  it('should succeed with USD/CAD', async () => {
    const response = await makeRequest({ data: { base: 'USD', quote: 'CAD' } })
    expect(response.body).toMatchSnapshot()
  }, 30000)

  it('should return price', async () => {
    const response = await makeRequest({ data: { base: 'EUR', quote: 'USD' } })
    expect(response.body).toMatchSnapshot()
  }, 30000)

  it('should return bid/ask/mid when bidAsk is requested', async () => {
    const response = await makeRequest({ data: { base: 'EUR', quote: 'USD', bidAsk: true } })
    expect(response.status).toBe(200)
    expect(response.body.data).toEqual({
      result: 1.0539,
      bid: 1.0538,
      mid: 1.0539,
      ask: 1.054,
    })
  }, 30000)

  it('should return price for inverse pair', async () => {
    const response = await makeRequest({ data: { base: 'IDR', quote: 'USD' } })
    expect(response.body).toMatchSnapshot()
  }, 30000)

  it('should return price for specific source', async () => {
    const response = await makeRequest({ data: { base: 'EUR', quote: 'USD', icapSource: 'BGK' } })
    expect(response.body).toMatchSnapshot()
  }, 30000)

  it('should return error when queried for TP price', async () => {
    const response = await makeRequest({ data: { base: 'ABC', quote: 'USD' } })
    expect(response.body).toMatchSnapshot()
  }, 30000)

  it('should return error when queried for stale price', async () => {
    const response = await makeRequest({ data: { base: 'JPY', quote: 'USD' } })
    expect(response.body).toMatchSnapshot()
  }, 30000)

  it('should return error on empty body', async () => {
    const response = await makeRequest({})
    expect(response.body).toMatchSnapshot()
  }, 30000)

  it('should return error on empty data', async () => {
    const response = await makeRequest({ data: {} })
    expect(response.body).toMatchSnapshot()
  }, 30000)

  it('should return error on empty base', async () => {
    const response = await makeRequest({ data: { quote: 'USD' } })
    expect(response.body).toMatchSnapshot()
  }, 30000)

  it('should return error on empty quote', async () => {
    const response = await makeRequest({ data: { base: 'EUR' } })
    expect(response.body).toMatchSnapshot()
  }, 30000)
})
