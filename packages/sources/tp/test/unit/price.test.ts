import { buildPriceFields, parseRec } from '../../src'

describe('parseRec', () => {
  it('invalid symbols return null', () => {
    expect(parseRec('')).toEqual(null)
    expect(parseRec('FXSPTUSDAEDSPT:GBL.BIL.QTE.RTM')).toEqual(null)
    expect(parseRec('FXSPTUSDAEDSPT!IC')).toEqual(null)
    expect(parseRec('FXSPTUSDAEDSPT')).toEqual(null)
  })

  it('parses a forex spot symbol', () => {
    expect(parseRec('FXSPTUSDAEDSPT:GBL.BIL.QTE.RTM!IC')).toEqual({
      market: 'FXSPT',
      base: 'USD',
      quote: 'AED',
      source: 'GBL',
      stream: 'IC',
    })
  })

  it('parses a metals spot symbol', () => {
    expect(parseRec('CESPTUSDXPTSPT:GBL.BIL.QTE.RTM!TP')).toEqual({
      market: 'CESPT',
      base: 'USD',
      quote: 'XPT',
      source: 'GBL',
      stream: 'TP',
    })
  })

  it('parses a metals forward symbol', () => {
    expect(parseRec('CEFWDXAUUSDSPT06M:LDN.BIL.QTE.RTM!TP')).toEqual({
      market: 'CEFWD',
      base: 'XAU',
      quote: 'USD',
      source: 'LDN',
      stream: 'TP',
    })
  })

  it('parses an overridden symbol', () => {
    expect(parseRec('CEOILOTRWTSBOM:LDN.BIL.QTE.RTM!TP')).toEqual({
      market: 'CEOIL',
      base: 'WTI',
      quote: 'USD',
      source: 'LDN',
      stream: 'TP',
    })
  })
})

describe('buildPriceFields', () => {
  it('returns mid/bid/ask when all fields are present', () => {
    expect(buildPriceFields({ BID: 1.0538, ASK: 1.054, MID_PRICE: 1.0539 })).toEqual({
      result: 1.0539,
      data: { result: 1.0539, bid: 1.0538, mid: 1.0539, ask: 1.054 },
    })
  })

  it('derives mid and synthesizes bid/ask for a mid-only update', () => {
    expect(buildPriceFields({ MID_PRICE: 1.0539 })).toEqual({
      result: 1.0539,
      data: { result: 1.0539, bid: 1.0539, mid: 1.0539, ask: 1.0539 },
    })
  })

  it('derives mid from bid/ask when MID_PRICE is absent', () => {
    expect(buildPriceFields({ BID: 1.0538, ASK: 1.054 })).toEqual({
      result: 1.0539,
      data: { result: 1.0539, bid: 1.0538, mid: 1.0539, ask: 1.054 },
    })
  })

  it('returns undefined when no usable quote fields are present', () => {
    expect(buildPriceFields({})).toBeUndefined()
    expect(buildPriceFields(undefined)).toBeUndefined()
  })
})
