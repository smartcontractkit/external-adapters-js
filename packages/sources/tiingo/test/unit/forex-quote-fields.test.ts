import { buildQuoteFields } from '../../src/transport/forex-ws'
import includes from '../../src/config/includes.json'

type IncludeEntry = {
  from?: string
  to?: string
  inverse?: boolean
  includes?: IncludeEntry[]
}

const collectEntries = (entries: IncludeEntry[]): IncludeEntry[] =>
  entries.flatMap((entry) => [entry, ...collectEntries(entry.includes ?? [])])

describe('buildQuoteFields', () => {
  it('returns bid, mid and ask for XAU/USD', () => {
    expect(buildQuoteFields('XAU', 'USD', 3616.5, 3616.8, 3617.1)).toEqual({
      bid: 3616.5,
      mid: 3616.8,
      ask: 3617.1,
    })
  })

  it('accepts lowercase base and quote', () => {
    expect(buildQuoteFields('xau', 'usd', 3616.5, 3616.8, 3617.1)).toEqual({
      bid: 3616.5,
      mid: 3616.8,
      ask: 3617.1,
    })
  })

  it('returns bid, mid and ask for XAG/USD', () => {
    expect(buildQuoteFields('XAG', 'USD', 42.4, 42.5, 42.6)).toEqual({
      bid: 42.4,
      mid: 42.5,
      ask: 42.6,
    })
  })

  it('returns undefined for EUR/USD', () => {
    expect(buildQuoteFields('EUR', 'USD', 1.08267, 1.08272, 1.08277)).toBeUndefined()
  })

  it('returns undefined for XAU/EUR', () => {
    expect(buildQuoteFields('XAU', 'EUR', 3390.1, 3390.5, 3390.9)).toBeUndefined()
  })

  it('returns undefined when bid is missing', () => {
    expect(buildQuoteFields('XAU', 'USD', undefined, 3616.8, 3617.1)).toBeUndefined()
  })

  it('returns undefined when ask is zero', () => {
    expect(buildQuoteFields('XAU', 'USD', 3616.5, 3616.8, 0)).toBeUndefined()
  })

  it('returns undefined when mid is NaN', () => {
    expect(buildQuoteFields('XAU', 'USD', 3616.5, NaN, 3617.1)).toBeUndefined()
  })

  it('returns undefined when bid is greater than ask', () => {
    expect(buildQuoteFields('XAG', 'USD', 42.6, 42.5, 42.4)).toBeUndefined()
  })

  it('returns undefined when mid is above ask', () => {
    expect(buildQuoteFields('XAU', 'USD', 3616.5, 3617.5, 3617.1)).toBeUndefined()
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
