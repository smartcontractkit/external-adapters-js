import {
  TestAdapter,
  setEnvVariables,
} from '@chainlink/external-adapter-framework/util/testing-utils'
import * as nock from 'nock'
import { mockResponseSuccess, mockTradingHoursResponseFailure } from './fixtures'

describe('execute', () => {
  let spy: jest.SpyInstance
  let testAdapter: TestAdapter
  let oldEnv: NodeJS.ProcessEnv

  beforeAll(async () => {
    oldEnv = JSON.parse(JSON.stringify(process.env))
    process.env.DATA_ENGINE_ADAPTER_URL = 'http://data-engine'
    process.env.TRADING_HOURS_ADAPTER_URL = 'http://trading-hours'
    process.env.BACKGROUND_EXECUTE_MS = process.env.BACKGROUND_EXECUTE_MS ?? '1000'
    const mockDate = new Date('2001-01-01T11:11:11.111Z')
    spy = jest.spyOn(Date, 'now').mockReturnValue(mockDate.getTime())

    const adapter = (await import('../../src')).adapter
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

  describe('price endpoint', () => {
    it('should return success - no smoother', async () => {
      const data = {
        asset: '0x0',
        regularStreamId: '0x000b5',
        extendedStreamId: '0x000b6',
        overnightStreamId: '0x000b7',
        smoother: 'none',
        decimals: 8,
      }
      mockResponseSuccess()

      const response = await testAdapter.request(data)

      expect(response.statusCode).toBe(200)
      expect(response.json()).toMatchSnapshot()
    })

    it('should return success - no smoother - extended stream only', async () => {
      const data = {
        asset: '0x0',
        extendedStreamId: '0x000b6',
        smoother: 'none',
        decimals: 8,
      }
      mockResponseSuccess()

      const response = await testAdapter.request(data)

      expect(response.statusCode).toBe(200)
      expect(response.json()).toMatchSnapshot()
    })

    it('should return success - kalman', async () => {
      const data = {
        asset: '0x0',
        regularStreamId: '0x000b5',
        extendedStreamId: '0x000b6',
        overnightStreamId: '0x000b7',
        sessionMarket: 'nyse',
        sessionMarketType: '24/5',
        sessionBoundaries: [],
        sessionBoundariesTimeZone: 'UTC',
        decimals: 8,
      }
      mockResponseSuccess()
      mockTradingHoursResponseFailure()

      const response = await testAdapter.request(data)

      expect(response.statusCode).toBe(200)
      expect(response.json()).toMatchSnapshot()
    })

    it('should return success - ema', async () => {
      const data = {
        asset: '0x0',
        regularStreamId: '0x000b5',
        extendedStreamId: '0x000b6',
        overnightStreamId: '0x000b7',
        sessionMarket: 'nyse',
        sessionMarketType: '24/5',
        sessionBoundaries: [],
        sessionBoundariesTimeZone: 'UTC',
        smoother: 'ema',
        decimals: 8,
      }
      mockResponseSuccess()
      mockTradingHoursResponseFailure()

      const response = await testAdapter.request(data)

      expect(response.statusCode).toBe(200)
      expect(response.json()).toMatchSnapshot()
    })

    it('missing stream ids', async () => {
      const data = {
        asset: '0x0',
        sessionMarket: 'nyse',
        sessionMarketType: '24/5',
        sessionBoundaries: [],
        sessionBoundariesTimeZone: 'UTC',
        smoother: 'ema',
        decimals: 8,
      }

      const response = await testAdapter.request(data)

      expect(response.statusCode).toBe(400)
      expect(response.json()).toMatchSnapshot()
    })

    it('missing sessionMarketType', async () => {
      const data = {
        asset: '0x0',
        regularStreamId: '0x000b5',
        extendedStreamId: '0x000b6',
        overnightStreamId: '0x000b7',
        sessionMarket: 'nyse',
        sessionBoundaries: [],
        sessionBoundariesTimeZone: 'UTC',
        smoother: 'ema',
        decimals: 8,
      }

      const response = await testAdapter.request(data)

      expect(response.statusCode).toBe(400)
      expect(response.json()).toMatchSnapshot()
    })

    it('allows sessionMarket/sessionMarketType with smoother none (gating consumer)', async () => {
      // Session-start gating consumes market identity even without a smoother, so
      // these two params are permitted with smoother 'none'. Gating is always on, so
      // the request gates and the failing tradinghours mock makes it resolve the
      // session start from the hard-coded fallback schedule.
      const data = {
        asset: '0x0',
        extendedStreamId: '0x000b6',
        sessionMarket: 'nyse',
        sessionMarketType: '24/5',
        smoother: 'none',
        decimals: 8,
      }
      mockResponseSuccess()
      mockTradingHoursResponseFailure()

      const response = await testAdapter.request(data)

      expect(response.statusCode).toBe(200)
    })

    it('still rejects sessionBoundaries/sessionBoundariesTimeZone with smoother none', async () => {
      // The smoother's fallback inputs remain meaningless (and forbidden) with 'none'.
      const data = {
        asset: '0x0',
        extendedStreamId: '0x000b6',
        sessionMarket: 'nyse',
        sessionMarketType: '24/5',
        sessionBoundaries: ['04:00'],
        sessionBoundariesTimeZone: 'UTC',
        smoother: 'none',
        decimals: 8,
      }

      const response = await testAdapter.request(data)

      expect(response.statusCode).toBe(400)
    })

    it('bad sessionBoundariesTimeZone', async () => {
      const data = {
        asset: '0x0',
        regularStreamId: '0x000b5',
        extendedStreamId: '0x000b5',
        overnightStreamId: '0x000b5',
        sessionMarket: 'nyse',
        sessionMarketType: '24/5',
        sessionBoundaries: ['00:00'],
        sessionBoundariesTimeZone: 'random',
        decimals: 8,
      }

      const response = await testAdapter.request(data)

      expect(response.statusCode).toBe(400)
      expect(response.json()).toMatchSnapshot()
    })

    it('bad sessionBoundaries', async () => {
      const data = {
        asset: '0x0',
        regularStreamId: '0x000b5',
        extendedStreamId: '0x000b5',
        overnightStreamId: '0x000b5',
        sessionMarket: 'nyse',
        sessionMarketType: '24/5',
        sessionBoundaries: ['99:88'],
        sessionBoundariesTimeZone: 'UTC',
        decimals: 8,
      }

      const response = await testAdapter.request(data)

      expect(response.statusCode).toBe(400)
      expect(response.json()).toMatchSnapshot()
    })
  })
})
