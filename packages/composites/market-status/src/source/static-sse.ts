import { MarketStatus } from '@chainlink/external-adapter-framework/adapter'
import { isWeekendNow } from '@chainlink/external-adapter-framework/validation/market-status'
import { TZDate } from '@date-fns/tz'
import { HALF_HOUR, HOUR, Month, ONE_MINUTE } from './utils'

const TZ = 'Asia/Shanghai'
const weekend = `515-109:${TZ}` // Friday 15:00 - Monday 9:00

// A deliberately conservative cutoff: these dates are the 2027 calendar, so the
// schedule actually stops being valid when 2028 begins. The expiry test fails 60
// days before this cutoff (from 2027-10-17), leaving time to refresh.
export const SCHEDULE_VALID_UNTIL = '2027-12-16'

// Month/day only (no year): these dates are the 2027 calendar. Moving holidays
// drift every year, so the list is only correct while it is maintained.
// 2026 dates still in play: none — this list has no December entries.
// Valid until SCHEDULE_VALID_UNTIL below; encode the 2028 calendar before then.
const HOLIDAY_SCHEDULE = [
  { month: Month.Jan, day: 1 },
  { month: Month.Feb, day: 5 },
  { month: Month.Feb, day: 8 },
  { month: Month.Feb, day: 9 },
  { month: Month.Feb, day: 10 },
  { month: Month.Feb, day: 11 },
  { month: Month.Feb, day: 12 },
  { month: Month.Apr, day: 5 },
  { month: Month.May, day: 3 },
  { month: Month.May, day: 4 },
  { month: Month.May, day: 5 },
  { month: Month.Jun, day: 9 },
  { month: Month.Sep, day: 15 },
  { month: Month.Oct, day: 1 },
  { month: Month.Oct, day: 4 },
  { month: Month.Oct, day: 5 },
  { month: Month.Oct, day: 6 },
  { month: Month.Oct, day: 7 },
]

// Open 09:30 - 11:30, 13:00 - 14:57 CST Mon-Fri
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
  } else if (minutes >= 9 * HOUR + HALF_HOUR && minutes < 11 * HOUR + HALF_HOUR) {
    status = MarketStatus.OPEN
  } else if (minutes >= 13 * HOUR && minutes < 15 * HOUR - ONE_MINUTE * 3) {
    status = MarketStatus.OPEN
  }

  return {
    marketStatus: status,
    statusString: MarketStatus[status],
    providerIndicatedTimeUnixMs: now.getTime(),
  }
}
