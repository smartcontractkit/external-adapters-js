import { LoggerFactoryProvider } from '@chainlink/external-adapter-framework/util'
import includes from '../../src/config/includes.json'
import { wsTransport } from '../../src/transport/forex-ws'

LoggerFactoryProvider.set()

type IncludeEntry = {
  from?: string
  to?: string
  inverse?: boolean
  includes?: IncludeEntry[]
}

type MessageHandler = (message: unknown) => { response: { data: Record<string, number> } }[]

const collectEntries = (entries: IncludeEntry[]): IncludeEntry[] =>
  entries.flatMap((entry) => [entry, ...collectEntries(entry.includes ?? [])])

const handleMessage = (
  wsTransport as unknown as { config: { handlers: { message: MessageHandler } } }
).config.handlers.message

// The `data` of the adapter response for one quote message of the provider
const quoteData = (base: string, quote: string, bid: unknown, mid: unknown, ask: unknown) => {
  const ticker = `${base}${quote}`.toLowerCase()
  wsTransport.setReverseMapping(ticker, { base, quote })
  return handleMessage({
    service: 'fx',
    messageType: 'A',
    data: ['Q', ticker, '2026-11-04T21:42:27.016000+00:00', 1000000, bid, mid, 1000000, ask],
  })[0].response.data
}

describe('bid, mid and ask in the forex response', () => {
  it('are returned for XAU/USD', () => {
    expect(quoteData('XAU', 'USD', 3616.5, 3616.8, 3617.1)).toEqual({
      result: 3616.8,
      bid: 3616.5,
      mid: 3616.8,
      ask: 3617.1,
    })
  })

  it('are returned for XAG/USD', () => {
    expect(quoteData('XAG', 'USD', 42.4, 42.5, 42.6)).toEqual({
      result: 42.5,
      bid: 42.4,
      mid: 42.5,
      ask: 42.6,
    })
  })

  it('are returned for a lowercase base and quote', () => {
    expect(quoteData('xau', 'usd', 3616.5, 3616.8, 3617.1)).toEqual({
      result: 3616.8,
      bid: 3616.5,
      mid: 3616.8,
      ask: 3617.1,
    })
  })

  it('are omitted for EUR/USD', () => {
    expect(quoteData('EUR', 'USD', 1.08267, 1.08272, 1.08277)).toEqual({ result: 1.08272 })
  })

  it('are omitted for XAU/EUR', () => {
    expect(quoteData('XAU', 'EUR', 3390.1, 3390.5, 3390.9)).toEqual({ result: 3390.5 })
  })

  it('are omitted when bid is missing', () => {
    expect(quoteData('XAU', 'USD', null, 3616.8, 3617.1)).toEqual({ result: 3616.8 })
  })

  it('are omitted when ask is zero', () => {
    expect(quoteData('XAU', 'USD', 3616.5, 3616.8, 0)).toEqual({ result: 3616.8 })
  })

  it('are omitted when bid is negative', () => {
    expect(quoteData('XAU', 'USD', -3616.5, 3616.8, 3617.1)).toEqual({ result: 3616.8 })
  })

  it('are omitted when bid is greater than ask', () => {
    expect(quoteData('XAG', 'USD', 42.6, 42.5, 42.4)).toEqual({ result: 42.5 })
  })

  it('are omitted when mid is above ask', () => {
    expect(quoteData('XAU', 'USD', 3616.5, 3617.5, 3617.1)).toEqual({ result: 3617.5 })
  })
})

describe('includes.json', () => {
  it('has no inverse entry involving XAU or XAG', () => {
    const metals = ['XAU', 'XAG']
    const offending = collectEntries(includes as IncludeEntry[]).filter(
      (entry) =>
        entry.inverse === true &&
        [entry.from, entry.to].some((c) => c !== undefined && metals.includes(c.toUpperCase())),
    )
    expect(offending).toEqual([])
  })
})
