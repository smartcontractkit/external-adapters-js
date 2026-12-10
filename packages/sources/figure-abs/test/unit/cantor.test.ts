import { computeCantorDirty, fetchCantor, parseCantorData } from '../../src/transport/cantor'

// Noon ET on the given day, so the ET calendar day is unambiguous
const noonEt = (iso: string) => Date.parse(`${iso}T12:00:00-05:00`)

describe('computeCantorDirty', () => {
  it.each([
    // The ticket lists D=31 for this case, so use a 31-day month with settle day 10
    ['Figure, D=31 settle day 10', 100, 0.98, 0.065, '2026-12-10', 981.54],
    ['Original Slack', 101.5, 0.8, 0.06, '2026-11-21', 814.67],
    ['ATS match DJ7Q86DHA0DG', 99.5, 0.73, 0.05, '2026-11-06', 726.857],
    ['Cantor sample, run 20 Nov', 98.682, 0.969891, 0.065, '2026-11-20', 960.4351],
  ])('%s', (_name, clean, factor, coupon, day, expected) => {
    const { dirty } = computeCantorDirty({
      clean,
      factor,
      coupon,
      unitFace: 1000,
      now: noonEt(day),
    })
    expect(dirty).toBeCloseTo(expected, 2)
  })

  it('reports the leg breakdown for the Cantor sample', () => {
    const r = computeCantorDirty({
      clean: 98.682,
      factor: 0.969891,
      coupon: 0.065,
      unitFace: 1000,
      now: noonEt('2026-11-20'),
    })
    expect(r.daysAccrued).toBe(19)
    expect(r.principal).toBeCloseTo(957.10783662, 6)
    expect(r.accrued).toBeCloseTo(3.32726496, 6)
  })
})

describe('computeCantorDirty calendar edges', () => {
  const run = (iso: string) =>
    computeCantorDirty({
      clean: 100,
      factor: 1,
      coupon: 0.06,
      unitFace: 1000,
      now: Date.parse(iso),
    })

  it('accrues nothing on day 1', () => {
    const r = run('2026-12-01T12:00:00-05:00')
    expect(r.daysAccrued).toBe(0)
    expect(r.dirty).toBe(r.principal)
  })

  it('accrues 29 days on the last day of a 30-day month', () => {
    expect(run('2026-11-30T12:00:00-05:00').daysAccrued).toBe(29)
  })

  it('uses the New York day, not the UTC day, late in the evening', () => {
    // 10pm ET on 30 Nov is already 1 Dec in UTC
    expect(run('2026-12-01T03:00:00Z').daysAccrued).toBe(29)
    // 12:30am ET on 1 Dec: now it is day 1 in New York as well
    expect(run('2026-12-01T05:30:00Z').daysAccrued).toBe(0)
  })

  it('divides by 29 days in a leap-year February', () => {
    const r = run('2028-02-15T12:00:00-05:00')
    expect(r.daysAccrued).toBe(14)
    expect(r.accrued).toBeCloseTo(((1000 * 0.06) / 12 / 29) * 14, 8)
  })
})

describe('parseCantorData', () => {
  const envelope = {
    integration: 'figure-fabs-ylds-cantor',
    timestamp_ms: 1794850587752,
    value: '{"price":"98.682","factor":"0.969890538"}',
  }
  const expected = { clean: 98.682, factor: 0.969890538, timestampMs: 1794850587752 }

  it('decodes the envelope and its inner value string', () => {
    expect(parseCantorData(envelope)).toEqual(expected)
  })

  it('throws on a missing or non-numeric price/factor', () => {
    expect(() => parseCantorData({ ...envelope, value: '{"price":"abc","factor":1}' })).toThrow(
      'numeric',
    )
    expect(() => parseCantorData({ ...envelope, value: '{}' })).toThrow('numeric')
  })

  it.each([
    ['empty price', '{"price":"","factor":"0.97"}'],
    ['null price', '{"price":null,"factor":"0.97"}'],
    ['null factor', '{"price":"98.6","factor":null}'],
    ['zero factor', '{"price":"98.6","factor":"0"}'],
    ['negative price', '{"price":"-1","factor":"0.97"}'],
  ])('throws on %s', (_name, value) => {
    expect(() => parseCantorData({ ...envelope, value })).toThrow('numeric')
  })

  it('throws on a value that is not valid JSON', () => {
    expect(() => parseCantorData({ ...envelope, value: 'not json' })).toThrow()
  })

  it('throws on a non-numeric timestamp', () => {
    expect(() => parseCantorData({ ...envelope, timestamp_ms: 'x' as unknown as number })).toThrow(
      'timestamp',
    )
  })
})

describe('fetchCantor settings', () => {
  const requester = { request: jest.fn() } as never
  const cacheKey = () => 'key'
  const params = { coupon: 0.065, unitFace: 1000 }

  it('throws when CANTOR_DATA_URL is missing', async () => {
    const settings = { CANTOR_API_KEY: 'k' } as never
    await expect(fetchCantor(requester, cacheKey, settings, params)).rejects.toThrow(
      'CANTOR_DATA_URL',
    )
  })

  it('throws when CANTOR_API_KEY is missing', async () => {
    const settings = { CANTOR_DATA_URL: 'https://example.com' } as never
    await expect(fetchCantor(requester, cacheKey, settings, params)).rejects.toThrow(
      'CANTOR_API_KEY',
    )
  })
})
