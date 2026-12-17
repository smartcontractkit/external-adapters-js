import { scheduleValidUntil } from '../../src/source/static'

// The static schedules are hand-maintained, so they go stale as the calendar moves
// on: the year-dated files simply run out of entries, and the month/day-only files
// keep matching the wrong dates. This test is the automated guard for both — it
// fails once the clock passes a schedule's declared cutoff, so staleness is caught
// by CI rather than by someone reading a comment.
describe('static schedule expiry', () => {
  const entries = Object.entries(scheduleValidUntil)

  it('declares a cutoff for every static source', () => {
    expect(entries.length).toBeGreaterThan(0)
  })

  it.each(entries)('declares a yyyy-MM-dd cutoff for %s', (_source, validUntil) => {
    expect(validUntil).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it.each(entries)('%s is valid until %s', (source, validUntil) => {
    const today = new Date().toISOString().slice(0, 10)
    if (today >= validUntil) {
      throw new Error(
        `${source} is valid only until ${validUntil}, and today is ${today}. ` +
          'Refresh its schedule for the next year, then bump SCHEDULE_VALID_UNTIL in the ' +
          'matching src/source/static-*.ts module.',
      )
    }
  })
})
