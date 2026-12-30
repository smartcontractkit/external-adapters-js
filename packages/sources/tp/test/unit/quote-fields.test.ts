import { LoggerFactoryProvider } from '@chainlink/external-adapter-framework/util'
import includes from '../../src/config/includes.json'
import { generateTransport } from '../../src/transport/price'

LoggerFactoryProvider.set()

type IncludeEntry = {
  from?: string
  to?: string
  inverse?: boolean
  includes?: IncludeEntry[]
}

type MessageHandler = (
  message: unknown,
  context: unknown,
) => { response: { data: Record<string, number> } }[]

const collectEntries = (entries: IncludeEntry[]): IncludeEntry[] =>
  entries.flatMap((entry) => [entry, ...collectEntries(entry.includes ?? [])])

const handleMessage = (
  generateTransport() as unknown as { config: { handlers: { message: MessageHandler } } }
).config.handlers.message

// The `data` of the adapter response for one price message of the provider
const quoteData = (rec: string, fvs: Record<string, unknown>) =>
  handleMessage({ msg: 'sub', rec, sta: 1, fvs }, {})[0].response.data

const XAU_USD = 'CESPTXAUUSDSPT:GBL.BIL.QTE.RTM!TP'
const XAG_USD = 'CESPTXAGUSDSPT:GBL.BIL.QTE.RTM!TP'

describe('bid, mid and ask in the price response', () => {
  it('are returned for XAU/USD', () => {
    expect(quoteData(XAU_USD, { BID: 3616.5, MID_PRICE: 3616.8, ASK: 3617.1 })).toEqual({
      result: 3616.8,
      bid: 3616.5,
      mid: 3616.8,
      ask: 3617.1,
    })
  })

  it('are returned for XAG/USD', () => {
    expect(quoteData(XAG_USD, { BID: 42.4, MID_PRICE: 42.5, ASK: 42.6 })).toEqual({
      result: 42.5,
      bid: 42.4,
      mid: 42.5,
      ask: 42.6,
    })
  })

  it('are returned for a lowercase base and quote', () => {
    expect(
      quoteData('CESPTxauusdSPT:GBL.BIL.QTE.RTM!TP', {
        BID: 3616.5,
        MID_PRICE: 3616.8,
        ASK: 3617.1,
      }),
    ).toEqual({ result: 3616.8, bid: 3616.5, mid: 3616.8, ask: 3617.1 })
  })

  it('use the midpoint of bid and ask when the mid price is missing', () => {
    expect(quoteData(XAU_USD, { BID: 3616.5, ASK: 3617.1 })).toEqual({
      result: 3616.8,
      bid: 3616.5,
      mid: 3616.8,
      ask: 3617.1,
    })
  })

  it('are omitted for EUR/USD', () => {
    expect(
      quoteData('FXSPTEURUSDSPT:GBL.BIL.QTE.RTM!TP', {
        BID: 1.08267,
        MID_PRICE: 1.08272,
        ASK: 1.08277,
      }),
    ).toEqual({ result: 1.08272 })
  })

  it('are omitted for XAU/EUR', () => {
    expect(
      quoteData('CESPTXAUEURSPT:GBL.BIL.QTE.RTM!TP', {
        BID: 3390.1,
        MID_PRICE: 3390.5,
        ASK: 3390.9,
      }),
    ).toEqual({ result: 3390.5 })
  })

  it('are omitted when bid is missing', () => {
    expect(quoteData(XAU_USD, { MID_PRICE: 3616.8, ASK: 3617.1 })).toEqual({ result: 3616.8 })
  })

  it('are omitted when ask is zero', () => {
    expect(quoteData(XAU_USD, { BID: 3616.5, MID_PRICE: 3616.8, ASK: 0 })).toEqual({
      result: 3616.8,
    })
  })

  it('are omitted when bid is negative', () => {
    expect(quoteData(XAU_USD, { BID: -3616.5, MID_PRICE: 3616.8, ASK: 3617.1 })).toEqual({
      result: 3616.8,
    })
  })

  it('are omitted when bid is greater than ask', () => {
    expect(quoteData(XAG_USD, { BID: 42.6, MID_PRICE: 42.5, ASK: 42.4 })).toEqual({
      result: 42.5,
    })
  })

  it('are omitted when mid is above ask', () => {
    expect(quoteData(XAU_USD, { BID: 3616.5, MID_PRICE: 3617.5, ASK: 3617.1 })).toEqual({
      result: 3617.5,
    })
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
