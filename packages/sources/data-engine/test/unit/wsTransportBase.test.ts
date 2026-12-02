import { decodeReport, generateAuthHeaders } from '@chainlink/data-streams-sdk'
import { makeLogger } from '@chainlink/external-adapter-framework/util'
import { createDataEngineTransport } from '../../src/transport/wsTransportBase'

jest.mock('@chainlink/data-streams-sdk', () => ({
  decodeReport: jest.fn(),
  generateAuthHeaders: jest.fn(),
}))

jest.mock('@chainlink/external-adapter-framework/util', () => ({
  makeLogger: jest.fn(),
  ProviderResult: jest.fn(),
}))

jest.mock('../../src/config', () => ({
  config: {
    settings: {
      WS_API_ENDPOINT: 'wss://test.example.com',
      API_USERNAME: 'test-username',
      API_PASSWORD: 'test-password',
    },
  },
}))

const mockDecodeReport = decodeReport as jest.MockedFunction<typeof decodeReport>
const mockGenerateAuthHeaders = generateAuthHeaders as jest.MockedFunction<
  typeof generateAuthHeaders
>
const mockMakeLogger = makeLogger as jest.MockedFunction<typeof makeLogger>

describe('wsTransportBase', () => {
  const mockLogger = {
    debug: jest.fn(),
    error: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
  }

  beforeEach(() => {
    jest.clearAllMocks()
    mockMakeLogger.mockReturnValue(mockLogger as unknown as ReturnType<typeof makeLogger>)
    mockGenerateAuthHeaders.mockReturnValue({
      Authorization: 'Bearer test-token',
      'X-API-Key': 'test-key',
    })
  })

  describe('createDataEngineTransport', () => {
    const mockConfig = {
      schemaVersion: 'V3',
      loggerName: 'test-logger',
      extractData: jest.fn((decoded: any) => ({
        price: decoded.price,
        timestamp: decoded.timestamp,
      })),
    }

    const mockContext = {
      adapterSettings: {
        WS_API_ENDPOINT: 'wss://test.example.com',
        API_USERNAME: 'test-username',
        API_PASSWORD: 'test-password',
      },
    }

    describe('url function', () => {
      it('should build correct WebSocket URL with feed IDs', () => {
        const transport = createDataEngineTransport(mockConfig)
        const url = (transport as any).config.url(mockContext, [
          { feedId: '0X0008' },
          { feedId: '0x0003' },
        ])

        expect(url).toBe('wss://test.example.com/api/v1/ws?feedIDs=0x0003%2C0x0008')
      })

      it('should build URL without feed IDs when none provided', () => {
        const transport = createDataEngineTransport(mockConfig)
        const url = (transport as any).config.url(mockContext, [{ random: 123 }])

        expect(url).toBe('wss://test.example.com/api/v1/ws?feedIDs=')
      })
    })

    describe('options function', () => {
      it('should generate correct WebSocket options with auth headers', () => {
        const transport = createDataEngineTransport(mockConfig)
        const options = (transport as any).config.options(mockContext, [
          { feedId: '0X0008' },
          { feedId: '0x0003' },
        ])

        expect(mockGenerateAuthHeaders).toHaveBeenCalledWith(
          'test-username',
          'test-password',
          'GET',
          'wss://test.example.com/api/v1/ws?feedIDs=0x0003%2C0x0008',
        )
        expect(options).toEqual({
          headers: {
            Authorization: 'Bearer test-token',
            'X-API-Key': 'test-key',
          },
          followRedirects: true,
        })
      })
    })

    describe('message handler', () => {
      it('ignore message without full report', () => {
        const transportConfig = (createDataEngineTransport(mockConfig) as any).config

        expect(transportConfig.handlers.message({})).toBeUndefined()
        expect(
          transportConfig.handlers.message({
            report: { feedID: '0x0003' },
          }),
        ).toBeUndefined()
        expect(
          transportConfig.handlers.message({
            report: { fullReport: '0x123' },
          }),
        ).toBeUndefined()
      })

      it('should return error for unsupported schema version', () => {
        mockDecodeReport.mockReturnValue({ version: 'V2' } as any)

        const transportConfig = (createDataEngineTransport(mockConfig) as any).config

        const result = transportConfig.handlers.message({
          report: {
            feedID: '0x0003',
            fullReport: '0x123',
          },
        })

        expect(result).toEqual([
          {
            params: {
              feedId: '0x0003',
            },
            response: {
              statusCode: 400,
              errorMessage: 'V2 schema from 0x0003 is not supported',
            },
          },
        ])
      })

      it('should process valid messages and extract data', () => {
        mockDecodeReport.mockReturnValue({
          version: 'V3',
          price: 50000,
          timestamp: 1234567890,
        } as any)

        const transport = createDataEngineTransport(mockConfig)
        const transportConfig = (transport as any).config

        // Simulate url callback to register subscription
        transportConfig.url(mockContext, [{ feedId: '0x0003' }])

        const result = transportConfig.handlers.message({
          report: {
            feedID: '0x0003',
            fullReport: '0x123',
          },
        })

        expect(result).toEqual([
          {
            params: {
              feedId: '0x0003',
            },
            response: {
              result: null,
              data: {
                price: 50000,
                timestamp: 1234567890,
              },
            },
          },
        ])
      })

      it('should fan out results when desiredSubs are captured via url callback', () => {
        // extractData mock returns { price, timestamp } from decoded report
        mockDecodeReport.mockReturnValue({
          version: 'V3',
          price: '120950127609218450000000',
          timestamp: 1234567890,
        } as any)

        const extractDataWithBid = jest.fn((decoded: any) => ({
          price: decoded.price,
          bid: decoded.bid,
        }))

        const transport = createDataEngineTransport({
          ...mockConfig,
          extractData: extractDataWithBid,
        })
        const transportConfig = (transport as any).config

        mockDecodeReport.mockReturnValue({
          version: 'V3',
          price: '120950127609218450000000',
          bid: '120945968265543240000000',
        } as any)

        // Simulate url callback to capture desiredSubs
        transportConfig.url(mockContext, [
          { feedId: '0x0003', resultPath: 'price' },
          { feedId: '0x0003', resultPath: 'bid' },
        ])

        const result = transportConfig.handlers.message({
          report: {
            feedID: '0x0003',
            fullReport: '0x123',
          },
        })

        expect(result).toHaveLength(2)
        expect(result[0]).toEqual({
          params: { feedId: '0x0003', resultPath: 'price' },
          response: {
            result: '120950127609218450000000',
            data: {
              price: '120950127609218450000000',
              bid: '120945968265543240000000',
            },
          },
        })
        expect(result[1]).toEqual({
          params: { feedId: '0x0003', resultPath: 'bid' },
          response: {
            result: '120945968265543240000000',
            data: {
              price: '120950127609218450000000',
              bid: '120945968265543240000000',
            },
          },
        })
      })

      it('should apply decimals scaling when resultPath and decimals are provided', () => {
        mockDecodeReport.mockReturnValue({
          version: 'V3',
          price: '120950127609218450000000',
        } as any)

        const transport = createDataEngineTransport(mockConfig)
        const transportConfig = (transport as any).config

        // Simulate url callback to capture desiredSubs
        transportConfig.url(mockContext, [{ feedId: '0x0003', resultPath: 'price', decimals: 8 }])

        const result = transportConfig.handlers.message({
          report: {
            feedID: '0x0003',
            fullReport: '0x123',
          },
        })

        expect(result).toHaveLength(1)
        expect(result[0].response.result).toBe('12095012760921')
        // data should still contain raw values
        expect(result[0].response.data.price).toBe('120950127609218450000000')
      })

      it('should return result null when resultPath is not provided even with desiredSubs', () => {
        mockDecodeReport.mockReturnValue({
          version: 'V3',
          price: '120950127609218450000000',
        } as any)

        const transport = createDataEngineTransport(mockConfig)
        const transportConfig = (transport as any).config

        // Simulate url callback with no resultPath
        transportConfig.url(mockContext, [{ feedId: '0x0003' }])

        const result = transportConfig.handlers.message({
          report: {
            feedID: '0x0003',
            fullReport: '0x123',
          },
        })

        expect(result).toHaveLength(1)
        expect(result[0].response.result).toBeNull()
      })

      describe('maxAgeInSeconds filtering', () => {
        const nowS = 1700000000
        const mockConfigWithTimestamp = {
          schemaVersion: 'V3',
          loggerName: 'test-logger',
          extractData: jest.fn((decoded: any) => ({ price: decoded.price })),
          reportTimestampS: jest.fn((decoded: any) => decoded.observationsTimestamp as number),
        }

        beforeEach(() => {
          jest.spyOn(Date, 'now').mockReturnValue(nowS * 1000)
        })

        afterEach(() => {
          jest.restoreAllMocks()
        })

        it('should pass through report when maxAgeInSeconds is not set', () => {
          mockDecodeReport.mockReturnValue({
            version: 'V3',
            price: '100',
            observationsTimestamp: nowS - 9999,
          } as any)

          const transport = createDataEngineTransport(mockConfigWithTimestamp)
          const transportConfig = (transport as any).config

          transportConfig.url(mockContext, [{ feedId: '0x0003', resultPath: 'price' }])

          const result = transportConfig.handlers.message({
            report: { feedID: '0x0003', fullReport: '0x123' },
          })

          expect(result).toHaveLength(1)
          expect(result[0].response.result).toBe('100')
        })

        it('should pass through report when reportTimestampS is not configured', () => {
          mockDecodeReport.mockReturnValue({
            version: 'V3',
            price: '100',
          } as any)

          // Use mockConfig which has no reportTimestampS
          const transport = createDataEngineTransport(mockConfig)
          const transportConfig = (transport as any).config

          transportConfig.url(mockContext, [
            { feedId: '0x0003', resultPath: 'price', maxAgeInSeconds: 60 },
          ])

          const result = transportConfig.handlers.message({
            report: { feedID: '0x0003', fullReport: '0x123' },
          })

          expect(result).toHaveLength(1)
          expect(result[0].response.result).toBe('100')
        })

        it('should pass through report when age is within maxAgeInSeconds', () => {
          mockDecodeReport.mockReturnValue({
            version: 'V3',
            price: '100',
            observationsTimestamp: nowS - 30,
          } as any)

          const transport = createDataEngineTransport(mockConfigWithTimestamp)
          const transportConfig = (transport as any).config

          transportConfig.url(mockContext, [
            { feedId: '0x0003', resultPath: 'price', maxAgeInSeconds: 60 },
          ])

          const result = transportConfig.handlers.message({
            report: { feedID: '0x0003', fullReport: '0x123' },
          })

          expect(result).toHaveLength(1)
          expect(result[0].response.result).toBe('100')
        })

        it('should filter out stale report when age exceeds maxAgeInSeconds', () => {
          mockDecodeReport.mockReturnValue({
            version: 'V3',
            price: '100',
            observationsTimestamp: nowS - 120,
          } as any)

          const transport = createDataEngineTransport(mockConfigWithTimestamp)
          const transportConfig = (transport as any).config

          transportConfig.url(mockContext, [
            { feedId: '0x0003', resultPath: 'price', maxAgeInSeconds: 60 },
          ])

          const result = transportConfig.handlers.message({
            report: { feedID: '0x0003', fullReport: '0x123' },
          })

          expect(result).toHaveLength(0)
        })

        it('should filter stale subs while keeping fresh subs for same feedId', () => {
          mockDecodeReport.mockReturnValue({
            version: 'V3',
            price: '100',
            observationsTimestamp: nowS - 90,
          } as any)

          const transport = createDataEngineTransport(mockConfigWithTimestamp)
          const transportConfig = (transport as any).config

          transportConfig.url(mockContext, [
            { feedId: '0x0003', resultPath: 'price', maxAgeInSeconds: 60 },
            { feedId: '0x0003', resultPath: 'price', maxAgeInSeconds: 120 },
          ])

          const result = transportConfig.handlers.message({
            report: { feedID: '0x0003', fullReport: '0x123' },
          })

          // First sub (maxAge=60) filtered out, second sub (maxAge=120) kept
          expect(result).toHaveLength(1)
          expect(result[0].params.maxAgeInSeconds).toBe(120)
        })

        it('should report exact age at boundary', () => {
          mockDecodeReport.mockReturnValue({
            version: 'V3',
            price: '100',
            observationsTimestamp: nowS - 60,
          } as any)

          const transport = createDataEngineTransport(mockConfigWithTimestamp)
          const transportConfig = (transport as any).config

          transportConfig.url(mockContext, [
            { feedId: '0x0003', resultPath: 'price', maxAgeInSeconds: 60 },
          ])

          const result = transportConfig.handlers.message({
            report: { feedID: '0x0003', fullReport: '0x123' },
          })

          expect(result).toHaveLength(1)
          expect(result[0].response.result).toBe('100')
        })
      })

      describe('allowedMarketStatuses', () => {
        const mockConfigWithMarketStatus = {
          schemaVersion: 'V8',
          loggerName: 'test-logger',
          extractData: jest.fn((decoded: any) => ({
            midPrice: decoded.midPrice,
            marketStatus: decoded.marketStatus,
          })),
          reportMarketStatus: jest.fn((decoded: any) => ({
            name: (['unknown', 'closed', 'open'] as const)[decoded.marketStatus],
            raw: decoded.marketStatus,
          })),
        }

        const handle = (config: any, subs: any[], marketStatus: number) => {
          mockDecodeReport.mockReturnValue({ version: 'V8', midPrice: '100', marketStatus } as any)
          const transportConfig = (createDataEngineTransport(config) as any).config
          transportConfig.url(mockContext, subs)
          return transportConfig.handlers.message({
            report: { feedID: '0x0008', fullReport: '0x123' },
          })
        }

        it('should return the report when allowedMarketStatuses is not set', () => {
          const result = handle(mockConfigWithMarketStatus, [{ feedId: '0x0008' }], 1)

          expect(result).toHaveLength(1)
          expect(result[0].response.data.marketStatus).toBe(1)
        })

        it('should return the report when its marketStatus is allowed', () => {
          const result = handle(
            mockConfigWithMarketStatus,
            [
              {
                feedId: '0x0008',
                resultPath: 'midPrice',
                allowedMarketStatuses: ['closed', 'open'],
              },
            ],
            2,
          )

          expect(result).toHaveLength(1)
          expect(result[0].response.result).toBe('100')
        })

        it('should return a 503 error when its marketStatus is not allowed', () => {
          const result = handle(
            mockConfigWithMarketStatus,
            [{ feedId: '0x0008', allowedMarketStatuses: ['open'] }],
            1,
          )

          const message = 'Market status not allowed: got closed, allowed [open] (feedId 0x0008)'
          expect(result).toHaveLength(1)
          expect(result[0].response).toEqual({ statusCode: 503, errorMessage: message })
          expect(mockLogger.debug).toHaveBeenCalledWith(message)
        })

        it('should return a 503 error when the numeric marketStatus has no name', () => {
          const result = handle(
            mockConfigWithMarketStatus,
            [{ feedId: '0x0008', allowedMarketStatuses: ['unknown', 'closed', 'open'] }],
            7,
          )

          expect(result[0].response).toEqual({
            statusCode: 503,
            errorMessage:
              'Market status not allowed: got undefined (numeric 7), allowed [unknown, closed, open] (feedId 0x0008)',
          })
        })

        it('should check each subscription for the same feedId', () => {
          const result = handle(
            mockConfigWithMarketStatus,
            [
              { feedId: '0x0008', allowedMarketStatuses: ['open'] },
              { feedId: '0x0008', allowedMarketStatuses: ['unknown', 'closed'] },
              { feedId: '0x0008' },
            ],
            1,
          )

          expect(result.map((r: any) => r.response.statusCode)).toEqual([503, undefined, undefined])
        })

        // Defensive/unreachable in production: the endpoint layer only lets a subscription carry
        // allowedMarketStatuses when its transport sets reportMarketStatus. Documented, not a bug.
        it('should return the report when reportMarketStatus is not configured', () => {
          const result = handle(
            { ...mockConfigWithMarketStatus, reportMarketStatus: undefined },
            [{ feedId: '0x0008', allowedMarketStatuses: ['open'] }],
            1,
          )

          expect(result).toHaveLength(1)
          expect(result[0].response.statusCode).toBeUndefined()
        })
      })

      it('should only fan out results for matching feedId', () => {
        mockDecodeReport.mockReturnValue({
          version: 'V3',
          price: '100',
        } as any)

        const transport = createDataEngineTransport(mockConfig)
        const transportConfig = (transport as any).config

        // Simulate url callback with multiple feedIds
        transportConfig.url(mockContext, [
          { feedId: '0x0003', resultPath: 'price' },
          { feedId: '0xOTHER', resultPath: 'price' },
        ])

        const result = transportConfig.handlers.message({
          report: {
            feedID: '0x0003',
            fullReport: '0x123',
          },
        })

        expect(result).toHaveLength(1)
        expect(result[0].params.feedId).toBe('0x0003')
      })
    })
  })
})
