import {
  TestAdapter,
  setEnvVariables,
} from '@chainlink/external-adapter-framework/util/testing-utils'
import { JsonRpcProvider } from 'ethers'
import * as nock from 'nock'
import { mockResponseSuccess, mockTradingHoursResponseFailure } from './fixtures'

const validContract = '0x12345'
jest.mock('ethers', () => {
  const actualModule = jest.requireActual('ethers')
  return {
    ...actualModule,
    JsonRpcProvider: jest.fn().mockImplementation(() => {
      return {} as JsonRpcProvider
    }),
    Contract: jest.fn().mockImplementation((address: string) => {
      if (address === validContract) {
        return {
          uiMultiplier: jest.fn().mockImplementation(() => {
            return Promise.resolve(2n * 10n ** 18n)
          }),
          oraclePaused: jest.fn().mockImplementation(() => {
            return Promise.resolve(false)
          }),
        }
      } else {
        return {}
      }
    }),
  }
})

describe('execute', () => {
  let spy: jest.SpyInstance
  let testAdapter: TestAdapter
  let oldEnv: NodeJS.ProcessEnv

  beforeAll(async () => {
    oldEnv = JSON.parse(JSON.stringify(process.env))
    process.env.DATA_ENGINE_ADAPTER_URL = 'http://data-engine'
    process.env.TRADING_HOURS_ADAPTER_URL = 'http://trading-hours'
    process.env.BASE_MAINNET_RPC_URL = 'rpc.url'
    process.env.BASE_MAINNET_CHAIN_ID = '8453'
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

  describe('hanwha endpoint', () => {
    it('should return success', async () => {
      const data = {
        endpoint: 'hanwha',
        asset: validContract,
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

      expect(response.json()).toMatchSnapshot()
      expect(response.statusCode).toBe(200)
    })
  })
})
