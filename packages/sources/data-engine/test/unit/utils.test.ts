import { compact, resolveResult, scaleDecimals } from '../../src/transport/utils'

describe('scaleDecimals', () => {
  it('should scale down from 18 to 8 decimals', () => {
    // 120950127609218450000000 with 18 decimals = 120950.127609218450000000
    // Scaled to 8 decimals: 120950.12760921 → 12095012760921 (truncated, not rounded)
    expect(scaleDecimals('120950127609218450000000', 18, 8)).toBe('12095012760921')
  })

  it('should return same value when fromDecimals equals toDecimals', () => {
    expect(scaleDecimals('123456', 18, 18)).toBe('123456')
  })

  it('should scale up from 8 to 18 decimals', () => {
    expect(scaleDecimals('12095012760', 8, 18)).toBe('120950127600000000000')
  })

  it('should truncate (floor toward zero) when scaling down', () => {
    // 999999999999999999 with 18 decimals = 0.999999999999999999
    // Scaled to 8 decimals: 0.99999999 → integer representation = 99999999
    expect(scaleDecimals('999999999999999999', 18, 8)).toBe('99999999')
  })

  it('should handle zero value', () => {
    expect(scaleDecimals('0', 18, 8)).toBe('0')
  })

  it('should handle scale to 0 decimals', () => {
    // 1500000000000000000000 with 18 decimals = 1500.000000000000000000
    // Scaled to 0 decimals = 1500
    expect(scaleDecimals('1500000000000000000000', 18, 0)).toBe('1500')
  })

  it('should truncate toward zero for positive values', () => {
    // 1999999999999999999 with 18 decimals = 1.999999999999999999
    // Scaled to 0 decimals = 1 (truncated, not rounded to 2)
    expect(scaleDecimals('1999999999999999999', 18, 0)).toBe('1')
  })
})

describe('resolveResult', () => {
  const data = { price: '120950127609218450000000', bid: '100000000000000000000', ask: '0' }

  it('returns null when resultPath is undefined', () => {
    expect(resolveResult(data, undefined)).toBeNull()
  })

  it('returns null when resultPath is empty string', () => {
    expect(resolveResult(data, '')).toBeNull()
  })

  it('returns stringified value when decimals is undefined', () => {
    expect(resolveResult(data, 'price')).toBe('120950127609218450000000')
  })

  it('applies scaleDecimals when decimals is provided', () => {
    expect(resolveResult(data, 'price', 8)).toBe('12095012760921')
  })

  it('scales from a custom fromDecimals when provided', () => {
    // 120950127609218450000000 read as a native 8-decimal value: 1209501276092184.5
    // Scaled to 0 decimals: 1209501276092184 (truncated)
    expect(resolveResult(data, 'price', 0, 8)).toBe('1209501276092184')
  })

  it('scales when decimals is 0', () => {
    expect(resolveResult(data, 'bid', 0)).toBe('100')
  })

  it('throws when resultPath key does not exist in data', () => {
    expect(() => resolveResult(data, 'foo')).toThrow(
      "resultPath 'foo' not found in data. Available keys: price, bid, ask",
    )
  })

  it('handles numeric zero value in data', () => {
    expect(resolveResult(data, 'ask')).toBe('0')
  })
})

describe('compact', () => {
  it('should drop undefined keys at every level', () => {
    expect(compact({ a: 1, b: undefined, c: { d: undefined, e: 'x' } })).toEqual({
      a: 1,
      c: { e: 'x' },
    })
  })

  it('should keep null, false and zero values', () => {
    expect(compact({ a: null, b: false, c: 0 })).toEqual({ a: null, b: false, c: 0 })
  })

  it('should return non-objects and arrays unchanged', () => {
    expect(compact('x')).toBe('x')
    expect(compact([1, undefined])).toEqual([1, undefined])
  })
})
