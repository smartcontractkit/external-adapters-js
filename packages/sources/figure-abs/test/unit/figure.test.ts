import { getLatestMatch } from '../../src/transport/figure'

const match = (id: string, created: string, dirtyPricePerUnit: number) => ({
  id,
  created,
  dirtyPricePerUnit,
})

describe('getLatestMatch', () => {
  const older = match('old', '2026-12-04T10:00:00Z', 100)
  const newer = match('new', '2026-12-04T16:00:00Z', 171.3)

  it('picks the newest trade when ordered newest-first', () => {
    expect(getLatestMatch({ matches: [newer, older] }).match.id).toBe('new')
  })

  it('picks the newest trade when ordered oldest-first', () => {
    const result = getLatestMatch({ matches: [older, newer] })
    expect(result.match.id).toBe('new')
    expect(result.dirty).toBe(171.3)
  })

  it('compares timestamps by time, not string order', () => {
    const a = match('a', '2026-12-04T16:00:00.5Z', 1)
    const b = match('b', '2026-12-04T16:00:00.25Z', 2)
    expect(getLatestMatch({ matches: [b, a] }).match.id).toBe('a')
  })

  it('throws when there are no trades', () => {
    expect(() => getLatestMatch({ matches: [] })).toThrow('No trades')
    expect(() => getLatestMatch({})).toThrow('No trades')
  })

  it('throws when the newest trade has an invalid price', () => {
    expect(() =>
      getLatestMatch({ matches: [match('bad', '2026-12-04T16:00:00Z', 0), older] }),
    ).toThrow('Invalid trade match bad')
  })
})
