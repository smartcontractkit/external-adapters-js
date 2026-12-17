import { MarketStatus } from '@chainlink/external-adapter-framework/adapter'
import { isWeekendNow } from '@chainlink/external-adapter-framework/validation/market-status'
import { TZDate } from '@date-fns/tz'
import { Month, tzDate } from './utils'

const TZ = 'US/Central'
const weekend = `516-017:${TZ}` // Friday 16:00 - Sunday 17:00

// A deliberately conservative cutoff: these dates are the 2027 calendar, so the
// schedule actually stops being valid when 2028 begins. The expiry test fails 60
// days before this cutoff (from 2027-10-17), leaving time to refresh.
export const SCHEDULE_VALID_UNTIL = '2027-12-16'

const HOLIDAY_SCHEDULE = [
  // Christmas 2026 - early close, reopens Sunday 5PM CT
  {
    start: tzDate(2026, Month.Dec, 24, 12, 45, TZ),
    end: tzDate(2026, Month.Dec, 27, 17, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // New Year's Day - full closure (Thursday Dec 31 normal close, reopens Sunday Jan 3)
  {
    start: tzDate(2026, Month.Dec, 31, 16, 0, TZ),
    end: tzDate(2027, Month.Jan, 3, 17, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // Martin Luther King Jr. Day - early halt, reopens 5PM CT
  {
    start: tzDate(2027, Month.Jan, 18, 13, 30, TZ),
    end: tzDate(2027, Month.Jan, 18, 17, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // Presidents' Day - early halt, reopens 5PM CT
  {
    start: tzDate(2027, Month.Feb, 15, 13, 30, TZ),
    end: tzDate(2027, Month.Feb, 15, 17, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // Good Friday - full closure (Thursday normal close, reopens Sunday)
  {
    start: tzDate(2027, Month.Mar, 25, 16, 0, TZ),
    end: tzDate(2027, Month.Mar, 28, 17, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // Memorial Day - early halt, reopens 5PM CT
  {
    start: tzDate(2027, Month.May, 31, 13, 30, TZ),
    end: tzDate(2027, Month.May, 31, 17, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // Juneteenth - early close, reopens Sunday 5PM CT
  {
    start: tzDate(2027, Month.Jun, 18, 12, 0, TZ),
    end: tzDate(2027, Month.Jun, 20, 17, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // Independence Day (observed) - early halt, reopens 5PM CT
  {
    start: tzDate(2027, Month.Jul, 5, 13, 30, TZ),
    end: tzDate(2027, Month.Jul, 5, 17, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // Labor Day - early halt, reopens 5PM CT
  {
    start: tzDate(2027, Month.Sep, 6, 13, 30, TZ),
    end: tzDate(2027, Month.Sep, 6, 17, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // Thanksgiving - early halt, reopens 5PM CT
  {
    start: tzDate(2027, Month.Nov, 25, 13, 30, TZ),
    end: tzDate(2027, Month.Nov, 25, 17, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // Day after Thanksgiving - early close, reopens Sunday 5PM CT
  {
    start: tzDate(2027, Month.Nov, 26, 13, 45, TZ),
    end: tzDate(2027, Month.Nov, 28, 17, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // Christmas (observed) - full closure (Thursday normal close, reopens Sunday)
  {
    start: tzDate(2027, Month.Dec, 23, 16, 0, TZ),
    end: tzDate(2027, Month.Dec, 26, 17, 0, TZ),
    status: MarketStatus.CLOSED,
  },
]

// https://www.cmegroup.com/trading-hours.html
// Open 5PM Sun to 4PM Fri CT, with daily closures from 4PM to 5PM
export const getStatus = () => {
  const now = TZDate.tz(TZ)

  const holiday = HOLIDAY_SCHEDULE.find(
    (s) => now.getTime() >= s.start.getTime() && now.getTime() < s.end.getTime(),
  )
  if (holiday) {
    return {
      marketStatus: holiday.status,
      statusString: MarketStatus[holiday.status],
      providerIndicatedTimeUnixMs: now.getTime(),
    }
  }

  const status =
    isWeekendNow(weekend) || (now.getHours() >= 16 && now.getHours() < 17)
      ? MarketStatus.CLOSED
      : MarketStatus.OPEN

  return {
    marketStatus: status,
    statusString: MarketStatus[status],
    providerIndicatedTimeUnixMs: now.getTime(),
  }
}
