import { SettingsDefinitionFromConfig } from '@chainlink/external-adapter-framework/config'
import {
  TestAdapter,
  setEnvVariables,
} from '@chainlink/external-adapter-framework/util/testing-utils'
import * as nock from 'nock'
import { config } from '../../src/config'
import {
  ATS_URL,
  CANTOR_API_KEY,
  CANTOR_URL,
  mockAts,
  mockAtsEmpty,
  mockCantorDown,
} from './fixtures'

type SettingsDefinition = SettingsDefinitionFromConfig<typeof config>

// Same setup as adapter.test.ts, but the Cantor data URL always fails
describe('execute with Cantor down', () => {
  let spy: jest.SpyInstance
  let testAdapter: TestAdapter<SettingsDefinition>
  let oldEnv: NodeJS.ProcessEnv

  beforeAll(async () => {
    oldEnv = JSON.parse(JSON.stringify(process.env))
    process.env.CANTOR_DATA_URL = CANTOR_URL
    process.env.CANTOR_API_KEY = CANTOR_API_KEY
    process.env.FIGURE_ATS_BASE_API_URL = ATS_URL
    process.env.BACKGROUND_EXECUTE_MS = '0'
    process.env.RETRY = '0'

    spy = jest.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-11-20T12:00:00-05:00'))

    mockCantorDown()
    mockAts()
    mockAtsEmpty()

    const adapter = (await import('./../../src')).adapter
    testAdapter = await TestAdapter.startWithMockedCache(adapter, {
      testAdapter: {} as TestAdapter<SettingsDefinition>,
    })
  })

  afterAll(async () => {
    setEnvVariables(oldEnv)
    await testAdapter.api.close()
    nock.restore()
    nock.cleanAll()
    spy.mockRestore()
  })

  it('returns the ATS price when the Cantor request fails', async () => {
    const response = await testAdapter.request({
      endpoint: 'price',
      enabledSources: ['cantor', 'figureAts'],
      coupon: 0.065,
      figureMarket: 'FABS-YLDS',
    })
    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchSnapshot()
    const body = response.json()
    expect(body.result).toBe(171.31275978)
    expect(body.data.selectedSource).toBe('figureAts')
    expect(body.data.legs.cantor.error).toBeDefined()
  })

  it('returns an error when no source produces a price', async () => {
    const response = await testAdapter.request({
      endpoint: 'price',
      enabledSources: ['cantor', 'figureAts'],
      coupon: 0.065,
      figureMarket: 'EMPTY-MKT',
    })
    expect(response.statusCode).toBe(502)
    expect(response.json()).toMatchSnapshot()
    expect(response.json().result).toBeUndefined()
  })
})
