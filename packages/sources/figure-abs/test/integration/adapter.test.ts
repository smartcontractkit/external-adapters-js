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
  mockAtsMarket,
  mockCantorData,
} from './fixtures'

type SettingsDefinition = SettingsDefinitionFromConfig<typeof config>

describe('execute', () => {
  let spy: jest.SpyInstance
  let testAdapter: TestAdapter<SettingsDefinition>
  let oldEnv: NodeJS.ProcessEnv

  beforeAll(async () => {
    oldEnv = JSON.parse(JSON.stringify(process.env))
    process.env.CANTOR_DATA_URL = CANTOR_URL
    process.env.CANTOR_API_KEY = CANTOR_API_KEY
    process.env.FIGURE_ATS_BASE_API_URL = ATS_URL
    process.env.BACKGROUND_EXECUTE_MS = '0'

    // Noon ET, 20 Nov 2026
    spy = jest.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-11-20T12:00:00-05:00'))

    mockCantorData()
    mockAts()
    mockAtsEmpty()
    mockAtsMarket('HIGH-MKT', {
      created: '2026-11-19T15:00:00Z',
      dirtyPricePerUnit: 1200.5,
      id: 'HIGH',
    })
    mockAtsMarket('BAD-MKT', {
      created: '2026-11-19T15:00:00Z',
      dirtyPricePerUnit: 'abc',
      id: 'BAD',
    })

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

  describe('price endpoint', () => {
    it('takes the max across both legs', async () => {
      const response = await testAdapter.request({
        endpoint: 'price',
        enabledSources: ['cantor', 'figureAts'],
        coupon: 0.065,
        figureMarket: 'FABS-YLDS',
      })
      expect(response.statusCode).toBe(200)
      expect(response.json()).toMatchSnapshot()
      const body = response.json()
      expect(body.result).toBeCloseTo(960.43510158, 6)
      expect(body.data.selectedSource).toBe('cantor')
      expect(body.data.legs.cantor.daysAccrued).toBe(19)
      expect(body.data.legs.figureAts.dirty).toBe(171.31275978)
    })

    it('falls back to Cantor while the ATS has no trades', async () => {
      const response = await testAdapter.request({
        endpoint: 'price',
        enabledSources: ['cantor', 'figureAts'],
        coupon: 0.065,
        figureMarket: 'EMPTY-MKT',
      })
      expect(response.statusCode).toBe(200)
      expect(response.json()).toMatchSnapshot()
      const body = response.json()
      expect(body.result).toBeCloseTo(960.43510158, 6)
      expect(body.data.legs.figureAts.error).toBeDefined()
    })

    it('selects the ATS when its price is higher', async () => {
      const response = await testAdapter.request({
        endpoint: 'price',
        enabledSources: ['cantor', 'figureAts'],
        coupon: 0.065,
        figureMarket: 'HIGH-MKT',
      })
      expect(response.statusCode).toBe(200)
      expect(response.json()).toMatchSnapshot()
      const body = response.json()
      expect(body.result).toBe(1200.5)
      expect(body.data.selectedSource).toBe('figureAts')
      expect(body.data.legs.cantor.dirty).toBeCloseTo(960.43510158, 6)
      // The timestamp comes from the leg that produced the result
      expect(body.timestamps.providerIndicatedTimeUnixMs).toBe(Date.parse('2026-11-19T15:00:00Z'))
    })

    it('uses the Cantor timestamp when Cantor wins', async () => {
      const response = await testAdapter.request({
        endpoint: 'price',
        enabledSources: ['cantor', 'figureAts'],
        coupon: 0.065,
        figureMarket: 'FABS-YLDS',
      })
      expect(response.json().timestamps.providerIndicatedTimeUnixMs).toBe(1794850587752)
    })

    it('excludes an ATS trade with an invalid price', async () => {
      const response = await testAdapter.request({
        endpoint: 'price',
        enabledSources: ['cantor', 'figureAts'],
        coupon: 0.065,
        figureMarket: 'BAD-MKT',
      })
      expect(response.statusCode).toBe(200)
      expect(response.json()).toMatchSnapshot()
      const body = response.json()
      expect(body.data.selectedSource).toBe('cantor')
      expect(body.data.legs.figureAts.error).toContain('Invalid trade match')
    })

    it('runs only the enabled sources', async () => {
      const response = await testAdapter.request({
        endpoint: 'price',
        enabledSources: ['cantor'],
        coupon: 0.065,
      })
      expect(response.statusCode).toBe(200)
      expect(response.json()).toMatchSnapshot()
      const body = response.json()
      expect(body.result).toBeCloseTo(960.43510158, 6)
      expect(body.data.legs.figureAts).toBeUndefined()
    })

    it('returns the ATS dirtyPricePerUnit unchanged when only figureAts is enabled', async () => {
      const response = await testAdapter.request({
        endpoint: 'price',
        enabledSources: ['figureAts'],
        figureMarket: 'FABS-YLDS',
      })
      expect(response.statusCode).toBe(200)
      expect(response.json()).toMatchSnapshot()
      expect(response.json().result).toBe(171.31275978)
    })

    it.each([
      ['an unknown source', { enabledSources: ['nope'], coupon: 0.065 }],
      ['cantor without a coupon', { enabledSources: ['cantor'] }],
      ['figureAts without a market', { enabledSources: ['figureAts'] }],
      ['an empty list', { enabledSources: [], coupon: 0.065 }],
      ['a missing list', { coupon: 0.065, figureMarket: 'FABS-YLDS' }],
    ])('rejects %s', async (_name, data) => {
      const response = await testAdapter.request({ endpoint: 'price', ...data })
      expect(response.statusCode).toBe(400)
      expect(response.json()).toMatchSnapshot()
    })
  })
})
