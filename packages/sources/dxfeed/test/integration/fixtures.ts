import nock from 'nock'

export const REST_URL = 'https://tools.dxfeed.com/webservice/rest'

const REPLY_HEADERS = ['Content-Type', 'application/json', 'Connection', 'close']

const tradeEvent = (symbol: string, price: number | null) => ({
  eventSymbol: symbol,
  eventTime: 0,
  time: 1700000000000,
  timeNanoPart: 0,
  sequence: 1,
  exchangeCode: 'V',
  price,
  change: 0.03,
  size: 3,
  dayVolume: 700004,
  dayTurnover: 167577930,
  tickDirection: 'ZERO_UP',
  extendedTradingHours: false,
})

const quoteEvent = (symbol: string, bidPrice: number | null) => ({
  eventSymbol: symbol,
  eventTime: 0,
  timeNanoPart: 0,
  bidTime: 1700000000000,
  bidExchangeCode: 'V',
  bidPrice,
  bidSize: 10,
  askTime: 1700000000100,
  askExchangeCode: 'V',
  askPrice: 101.5,
  askSize: 20,
  sequence: 1,
})

export type RestEventsReply = {
  trade?: Record<string, number | null>
  quote?: Record<string, number | null>
}

/**
 * Declares the REST reply of the provider. The scope matches the documented
 * query (`events=Trade,Quote`) and the symbols the adapter must send.
 */
export function mockEventsReply(reply: RestEventsReply, expectedSymbols: string[]): nock.Scope {
  return nock(REST_URL, { encodedQueryParams: true })
    .get('/events.json')
    .query((query: Record<string, string | string[] | undefined>) => {
      const requested = typeof query.symbols === 'string' ? query.symbols.split(',') : []
      return (
        query.events === 'Trade,Quote' &&
        expectedSymbols.every((symbol) => requested.includes(symbol))
      )
    })
    .reply(
      200,
      () => {
        const body: Record<string, unknown> = { status: 'OK' }
        if (reply.trade) {
          body.Trade = Object.fromEntries(
            Object.entries(reply.trade).map(([symbol, price]) => [
              symbol,
              tradeEvent(symbol, price),
            ]),
          )
        }
        if (reply.quote) {
          body.Quote = Object.fromEntries(
            Object.entries(reply.quote).map(([symbol, bidPrice]) => [
              symbol,
              quoteEvent(symbol, bidPrice),
            ]),
          )
        }
        return body
      },
      REPLY_HEADERS,
    )
}
