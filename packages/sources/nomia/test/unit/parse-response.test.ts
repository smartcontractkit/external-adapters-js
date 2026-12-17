import { LoggerFactoryProvider } from '@chainlink/external-adapter-framework/util'
import { httpTransport } from '../../src/transport/price'

LoggerFactoryProvider.set()

describe('nomia parseResponse', () => {
  const parse = (params: any[], response: any) =>
    (httpTransport as any).config.parseResponse(params, response)

  const param = { query: 'TableName=Table1&LineNumber=1' }

  it('returns a 502 response for an empty data array', () => {
    const results = parse([param], {
      data: { BEAAPI: { Results: { Data: [] } } },
    })
    expect(results).toHaveLength(1)
    expect(results[0].response.statusCode).toBe(502)
  })

  it('returns a 502 response when no record matches the query', () => {
    const results = parse([param], {
      data: {
        BEAAPI: {
          Results: {
            Data: [
              {
                DataValue: '100',
                LineNumber: '2',
                TableName: 'Table1',
                TimePeriod: '2023-01',
              },
            ],
          },
        },
      },
    })
    expect(results[0].response.statusCode).toBe(502)
  })

  it('returns a 502 response for a non-numeric value', () => {
    const results = parse([param], {
      data: {
        BEAAPI: {
          Results: {
            Data: [
              {
                DataValue: 'not-a-number',
                LineNumber: '1',
                TableName: 'Table1',
                TimePeriod: '2023-01',
              },
            ],
          },
        },
      },
    })
    expect(results[0].response.statusCode).toBe(502)
    expect(results[0].response.errorMessage).toContain('not-a-number')
  })
})
