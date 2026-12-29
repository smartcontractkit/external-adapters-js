jest.mock('@chainlink/external-adapter-framework/util/logger', () => ({
  makeLogger: jest.fn(() => ({
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    fatal: jest.fn(),
    trace: jest.fn(),
  })),
}))

import { getSymbol, invalidSymbols } from '../../src/transport/stock_quotes'

describe('getSymbol', () => {
  afterEach(() => {
    invalidSymbols.clear()
  })

  it('joins base and quote with a slash', () => {
    expect(getSymbol({ base: 'Equity:US:AAPL', quote: 'USD' })).toBe('Equity:US:AAPL/USD')
  })

  it('uppercases the quote', () => {
    expect(getSymbol({ base: 'ETF:US:SPY', quote: 'usd' })).toBe('ETF:US:SPY/USD')
  })

  it('uppercases the market and ticker segments after the first colon of the base', () => {
    expect(getSymbol({ base: 'Index:kr:kospi200', quote: 'USD' })).toBe('Index:KR:KOSPI200/USD')
    expect(getSymbol({ base: 'Equity:us:aapl', quote: 'USD' })).toBe('Equity:US:AAPL/USD')
  })

  it('preserves the asset class prefix before the first colon as-is', () => {
    expect(getSymbol({ base: 'etf:us:spy', quote: 'USD' })).toBe('etf:US:SPY/USD')
    expect(getSymbol({ base: 'Equity:US:AAPL', quote: 'USD' })).toBe('Equity:US:AAPL/USD')
  })

  it('leaves a base with no colon unchanged', () => {
    expect(getSymbol({ base: 'aapl', quote: 'usd' })).toBe('aapl/USD')
  })

  it('builds the same key regardless of market, ticker and quote casing', () => {
    const key = getSymbol({ base: 'Equity:US:AAPL', quote: 'USD' })
    expect(getSymbol({ base: 'Equity:us:aapl', quote: 'usd' })).toBe(key)
    expect(getSymbol({ base: 'Equity:Us:Aapl', quote: 'Usd' })).toBe(key)
  })

  it('ignores request params other than base and quote', () => {
    const withVolume = { base: 'Equity:US:AAPL', quote: 'USD', requireVolume: true }
    const withoutVolume = { base: 'Equity:US:AAPL', quote: 'USD', requireVolume: false }
    expect(getSymbol(withVolume)).toBe(getSymbol(withoutVolume))
  })

  it('uses a base that already contains the quote, ignoring the quote param', () => {
    expect(getSymbol({ base: 'Equity:us:aapl/usd', quote: 'USD' })).toBe('Equity:US:AAPL/USD')
    expect(getSymbol({ base: 'Equity:US:AAPL/USD', quote: 'EUR' })).toBe('Equity:US:AAPL/USD')
    expect(getSymbol({ base: 'Equity:US:AAPL/USD', quote: '' })).toBe('Equity:US:AAPL/USD')
  })

  it('round-trips the pair code from a server message', () => {
    const c = 'ETF:US:SPY/USD'
    const [base, quote] = c.split('/')
    expect(getSymbol({ base, quote })).toBe(c)
  })

  it('produces keys that match invalidSymbols lookups for differently cased requests', () => {
    invalidSymbols.add(getSymbol({ base: 'Equity:US:FAKE', quote: 'USD' }))
    expect(invalidSymbols.has(getSymbol({ base: 'Equity:us:fake', quote: 'usd' }))).toBe(true)
    expect(invalidSymbols.has(getSymbol({ base: 'Equity:US:AAPL', quote: 'USD' }))).toBe(false)
  })
})
