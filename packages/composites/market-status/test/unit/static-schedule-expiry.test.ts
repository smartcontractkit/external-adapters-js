import { scheduleValidUntil } from '../../src/source/static'

// The static schedules are hand-maintained, so they go stale as the calendar moves
// on: the year-dated files simply run out of entries, and the month/day-only files
// keep matching the wrong dates. This test is the automated guard for both — it
// fails once the clock comes within the notice window of a schedule's cutoff, so
// staleness is caught by CI rather than by someone reading a comment.
const REFRESH_NOTICE_DAYS = 60

const minusDays = (date: string, days: number): string => {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() - days)
  return d.toISOString().slice(0, 10)
}

describe('static schedule expiry', () => {
  const entries = Object.entries(scheduleValidUntil).map(([source, validUntil]) => ({
    source,
    validUntil,
    refreshBy: minusDays(validUntil, REFRESH_NOTICE_DAYS),
  }))

  it('declares a cutoff for every static source', () => {
    expect(entries.length).toBeGreaterThan(0)
  })

  it.each(entries)('declares a yyyy-MM-dd cutoff for $source', ({ validUntil }) => {
    expect(validUntil).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it.each(entries)(
    `$source must be refreshed by $refreshBy (${REFRESH_NOTICE_DAYS} days before its $validUntil cutoff)`,
    ({ source, validUntil, refreshBy }) => {
      const today = new Date().toISOString().slice(0, 10)
      if (today >= refreshBy) {
        throw new Error(
          `${source} stops being valid on ${validUntil}, so it must be refreshed by ${refreshBy} ` +
            `(${REFRESH_NOTICE_DAYS} days' notice) — today is ${today}. ` +
            'Update the schedule for the next year, then bump SCHEDULE_VALID_UNTIL in the ' +
            'matching src/source/static-*.ts module.',
        )
      }
    },
  )
})
