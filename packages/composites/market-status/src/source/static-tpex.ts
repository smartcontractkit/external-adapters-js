import { MarketStatus } from '@chainlink/external-adapter-framework/adapter'
import { isWeekendNow } from '@chainlink/external-adapter-framework/validation/market-status'
import { TZDate } from '@date-fns/tz'
import { FIVE_MINUTES, HALF_HOUR, HOUR, Month } from './utils'

const TZ = 'Asia/Taipei'
const weekend = `514-109:${TZ}` // Friday 14:00 - Monday 9:00

// A deliberately conservative cutoff: these dates are the 2027 calendar, so the
// schedule actually stops being valid when 2028 begins. The expiry test fails 60
// days before this cutoff (from 2027-10-17), leaving time to refresh.
export const SCHEDULE_VALID_UNTIL = '2027-12-16'

// Month/day only (no year): these dates are the 2027 calendar. Moving holidays
// drift every year, so the list is only correct while it is maintained.
// 2026 dates still in play: Dec 25 2026 (shares month/day with the 2027 entry,
// which falls on a Saturday and is therefore harmless).
// Dec 24 and Dec 31 are 2027 holidays but are omitted: as month/day entries they
// would also close Dec 24 and Dec 31 2026, which are still ahead of us and are
// not holidays.
// Valid until SCHEDULE_VALID_UNTIL below; encode the 2028 calendar before then.
const HOLIDAY_SCHEDULE = [
  { month: Month.Jan, day: 1 },
  { month: Month.Feb, day: 2 },
  { month: Month.Feb, day: 3 },
  { month: Month.Feb, day: 4 },
  { month: Month.Feb, day: 5 },
  { month: Month.Feb, day: 8 },
  { month: Month.Feb, day: 9 },
  { month: Month.Feb, day: 10 },
  { month: Month.Mar, day: 1 },
  { month: Month.Apr, day: 5 },
  { month: Month.Apr, day: 6 },
  { month: Month.Apr, day: 30 },
  { month: Month.Jun, day: 9 },
  { month: Month.Sep, day: 15 },
  { month: Month.Sep, day: 28 },
  { month: Month.Oct, day: 11 },
  { month: Month.Oct, day: 25 },
  { month: Month.Dec, day: 25 },
]

// Open 09:00 - 13:25 CST Mon-Fri
export const getStatus = () => {
  const now = TZDate.tz(TZ)

  const holiday = HOLIDAY_SCHEDULE.find(
    (s) => now.getMonth() === s.month && now.getDate() === s.day,
  )
  if (holiday) {
    return {
      marketStatus: MarketStatus.CLOSED,
      statusString: MarketStatus[MarketStatus.CLOSED],
      providerIndicatedTimeUnixMs: now.getTime(),
    }
  }

  let status = MarketStatus.CLOSED
  const minutes = now.getHours() * HOUR + now.getMinutes()

  if (isWeekendNow(weekend)) {
    status = MarketStatus.CLOSED
  } else if (minutes >= 9 * HOUR && minutes < 13 * HOUR + HALF_HOUR - FIVE_MINUTES) {
    status = MarketStatus.OPEN
  }

  return {
    marketStatus: status,
    statusString: MarketStatus[status],
    providerIndicatedTimeUnixMs: now.getTime(),
  }
}
