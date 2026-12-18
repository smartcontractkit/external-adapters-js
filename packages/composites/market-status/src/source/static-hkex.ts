import { MarketStatus } from '@chainlink/external-adapter-framework/adapter'
import { isWeekendNow } from '@chainlink/external-adapter-framework/validation/market-status'
import { TZDate } from '@date-fns/tz'
import { HALF_HOUR, HOUR, Month, tzDate } from './utils'

const TZ = 'Asia/Hong_Kong'
const weekend = `516-109:${TZ}` // Friday 16:00 - Monday 9:00

// A deliberately conservative cutoff: these dates are the 2027 calendar, so the
// schedule actually stops being valid when 2028 begins. The expiry test fails 60
// days before this cutoff (from 2027-10-17), leaving time to refresh.
export const SCHEDULE_VALID_UNTIL = '2027-12-16'

const HOLIDAY_SCHEDULE = [
  // Eve of Christmas 2026 - half day, morning session only
  {
    start: tzDate(2026, Month.Dec, 24, 12, 0, TZ),
    end: tzDate(2026, Month.Dec, 24, 16, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // Christmas Day 2026
  {
    start: tzDate(2026, Month.Dec, 25, 9, 0, TZ),
    end: tzDate(2026, Month.Dec, 25, 16, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // Eve of New Year 2026 - half day, morning session only
  {
    start: tzDate(2026, Month.Dec, 31, 12, 0, TZ),
    end: tzDate(2026, Month.Dec, 31, 16, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // New Year's Day
  {
    start: tzDate(2027, Month.Jan, 1, 9, 0, TZ),
    end: tzDate(2027, Month.Jan, 1, 16, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // Eve of Lunar New Year - half day, morning session only
  {
    start: tzDate(2027, Month.Feb, 5, 12, 0, TZ),
    end: tzDate(2027, Month.Feb, 5, 16, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // The third day of Lunar New Year
  {
    start: tzDate(2027, Month.Feb, 8, 9, 0, TZ),
    end: tzDate(2027, Month.Feb, 8, 16, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // The fourth day of Lunar New Year
  {
    start: tzDate(2027, Month.Feb, 9, 9, 0, TZ),
    end: tzDate(2027, Month.Feb, 9, 16, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // Good Friday
  {
    start: tzDate(2027, Month.Mar, 26, 9, 0, TZ),
    end: tzDate(2027, Month.Mar, 26, 16, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // Easter Monday
  {
    start: tzDate(2027, Month.Mar, 29, 9, 0, TZ),
    end: tzDate(2027, Month.Mar, 29, 16, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // Ching Ming Festival
  {
    start: tzDate(2027, Month.Apr, 5, 9, 0, TZ),
    end: tzDate(2027, Month.Apr, 5, 16, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // The Birthday of the Buddha
  {
    start: tzDate(2027, Month.May, 13, 9, 0, TZ),
    end: tzDate(2027, Month.May, 13, 16, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // Tuen Ng Festival
  {
    start: tzDate(2027, Month.Jun, 9, 9, 0, TZ),
    end: tzDate(2027, Month.Jun, 9, 16, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // Hong Kong Special Administrative Region Establishment Day
  {
    start: tzDate(2027, Month.Jul, 1, 9, 0, TZ),
    end: tzDate(2027, Month.Jul, 1, 16, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // The day following the Chinese Mid-Autumn Festival
  {
    start: tzDate(2027, Month.Sep, 16, 9, 0, TZ),
    end: tzDate(2027, Month.Sep, 16, 16, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // National Day
  {
    start: tzDate(2027, Month.Oct, 1, 9, 0, TZ),
    end: tzDate(2027, Month.Oct, 1, 16, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // Chung Yeung Festival
  {
    start: tzDate(2027, Month.Oct, 8, 9, 0, TZ),
    end: tzDate(2027, Month.Oct, 8, 16, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // Eve of Christmas - half day, morning session only
  {
    start: tzDate(2027, Month.Dec, 24, 12, 0, TZ),
    end: tzDate(2027, Month.Dec, 24, 16, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // The first weekday after Christmas Day
  {
    start: tzDate(2027, Month.Dec, 27, 9, 0, TZ),
    end: tzDate(2027, Month.Dec, 27, 16, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // Eve of New Year - half day, morning session only
  {
    start: tzDate(2027, Month.Dec, 31, 12, 0, TZ),
    end: tzDate(2027, Month.Dec, 31, 16, 0, TZ),
    status: MarketStatus.CLOSED,
  },
]

// Open 09:30 - 12:00, 13:00 - 16:00 HKT Mon-Fri
// (09:00 - 09:30 pre-opening auction, 12:00 - 13:00 lunch break and 16:00 - 16:10 closing auction are not
// continuous trading, so they are reported as CLOSED)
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

  let status = MarketStatus.CLOSED
  const minutes = now.getHours() * HOUR + now.getMinutes()

  if (isWeekendNow(weekend)) {
    status = MarketStatus.CLOSED
  } else if (minutes >= 9 * HOUR + HALF_HOUR && minutes < 12 * HOUR) {
    status = MarketStatus.OPEN
  } else if (minutes >= 13 * HOUR && minutes < 16 * HOUR) {
    status = MarketStatus.OPEN
  }

  return {
    marketStatus: status,
    statusString: MarketStatus[status],
    providerIndicatedTimeUnixMs: now.getTime(),
  }
}
