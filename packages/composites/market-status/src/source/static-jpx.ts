import { MarketStatus } from '@chainlink/external-adapter-framework/adapter'
import { isWeekendNow } from '@chainlink/external-adapter-framework/validation/market-status'
import { TZDate } from '@date-fns/tz'
import { FIVE_MINUTES, HALF_HOUR, HOUR, Month } from './utils'

const TZ = 'Asia/Tokyo'
const weekend = `516-109:${TZ}` // Friday 16:00 - Monday 9:00

// A deliberately conservative cutoff: these dates are the 2027 calendar, so the
// schedule actually stops being valid when 2028 begins. The expiry test fails 60
// days before this cutoff (from 2027-10-17), leaving time to refresh.
export const SCHEDULE_VALID_UNTIL = '2027-12-16'

// Month/day only (no year): these dates are the 2027 calendar. Moving holidays
// drift every year, so the list is only correct while it is maintained.
// 2026 dates still in play: Dec 31 2026 (shares month/day with the 2027 entry).
// Valid until SCHEDULE_VALID_UNTIL below; encode the 2028 calendar before then.
const HOLIDAY_SCHEDULE = [
  { month: Month.Jan, day: 1 },
  { month: Month.Jan, day: 11 },
  { month: Month.Feb, day: 11 },
  { month: Month.Feb, day: 23 },
  { month: Month.Mar, day: 22 },
  { month: Month.Apr, day: 29 },
  { month: Month.May, day: 3 },
  { month: Month.May, day: 4 },
  { month: Month.May, day: 5 },
  { month: Month.Jul, day: 19 },
  { month: Month.Aug, day: 11 },
  { month: Month.Sep, day: 20 },
  { month: Month.Sep, day: 23 },
  { month: Month.Oct, day: 11 },
  { month: Month.Nov, day: 3 },
  { month: Month.Nov, day: 23 },
  { month: Month.Dec, day: 31 },
]

// Open 09:00 - 11:30, 12:30 - 15:25 JST Mon-Fri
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
  } else if (minutes >= 9 * HOUR && minutes < 11 * HOUR + HALF_HOUR) {
    status = MarketStatus.OPEN
  } else if (minutes >= 12 * HOUR + HALF_HOUR && minutes < 15 * HOUR + HALF_HOUR - FIVE_MINUTES) {
    status = MarketStatus.OPEN
  }

  return {
    marketStatus: status,
    statusString: MarketStatus[status],
    providerIndicatedTimeUnixMs: now.getTime(),
  }
}
