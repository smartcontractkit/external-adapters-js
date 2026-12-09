import nock from 'nock'

export const CANTOR_URL = 'https://cantor-data.example.com/figure-fabs-ylds-cantor/nav'
export const CANTOR_API_KEY = 'test-cantor-key'
export const ATS_URL = 'https://ats.example.com/public'

export const mockCantorData = (): nock.Scope =>
  nock('https://cantor-data.example.com', { reqheaders: { 'x-api-key': CANTOR_API_KEY } })
    .get('/figure-fabs-ylds-cantor/nav')
    .reply(
      200,
      JSON.stringify({
        integration: 'figure-fabs-ylds-cantor',
        timestamp_ms: 1794850587752,
        value: JSON.stringify({ price: '98.682', factor: '0.969891' }),
      }),
      {
        'Content-Type': 'application/json',
      },
    )
    .persist()

export const mockAts = (): nock.Scope =>
  nock('https://ats.example.com')
    .get('/public/v1/trades/FABS-YLDS')
    .query({ size: 5 })
    .reply(200, {
      denom: 'FABS',
      symbol: 'FABS-YLDS',
      marketId: 'FABS-YLDS',
      matches: [
        {
          created: '2026-11-06T14:15:22Z',
          factor: 0.73,
          id: 'DJ7Q86DHA0DG',
          interestPaid: 0.506944,
          price: 726.856944,
          pricePercentOfPar: 0.995,
          quantity: 10,
        },
      ],
    })
    .persist()

export const mockAtsEmpty = (): nock.Scope =>
  nock('https://ats.example.com')
    .get('/public/v1/trades/EMPTY-MKT')
    .query({ size: 5 })
    .reply(200, { symbol: 'EMPTY-MKT', matches: [] })
    .persist()

export const mockAtsMarket = (symbol: string, match: Record<string, unknown>): nock.Scope =>
  nock('https://ats.example.com')
    .get(`/public/v1/trades/${symbol}`)
    .query({ size: 5 })
    .reply(200, { symbol, matches: [match] })
    .persist()

export const mockCantorDown = (): nock.Scope =>
  nock('https://cantor-data.example.com')
    .get('/figure-fabs-ylds-cantor/nav')
    .reply(500, 'Internal Server Error')
    .persist()
