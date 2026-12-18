import { MarketStatus } from '@chainlink/external-adapter-framework/adapter'
import { isWeekendNow } from '@chainlink/external-adapter-framework/validation/market-status'
import { TZDate } from '@date-fns/tz'
import { FIVE_MINUTES, HALF_HOUR, HOUR, Month, tzDate } from './utils'

const TZ = 'Asia/Seoul'
const weekend = `516-109:${TZ}` // Friday 16:00 - Monday 9:00

// A deliberately conservative cutoff: these dates are the 2027 calendar, so the
// schedule actually stops being valid when 2028 begins. The expiry test fails 60
// days before this cutoff (from 2027-10-17), leaving time to refresh.
export const SCHEDULE_VALID_UNTIL = '2027-12-16'

const HOLIDAY_SCHEDULE = [
  // Christmas Day 2026
  {
    start: tzDate(2026, Month.Dec, 25, 9, 0, TZ),
    end: tzDate(2026, Month.Dec, 25, 16, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // Year-end market closure 2026
  {
    start: tzDate(2026, Month.Dec, 31, 9, 0, TZ),
    end: tzDate(2026, Month.Dec, 31, 16, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // New Year's Day
  {
    start: tzDate(2027, Month.Jan, 1, 9, 0, TZ),
    end: tzDate(2027, Month.Jan, 1, 16, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // First trading day of the year - delayed open (10:00 KST)
  {
    start: tzDate(2027, Month.Jan, 4, 9, 0, TZ),
    end: tzDate(2027, Month.Jan, 4, 10, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // Seollal
  {
    start: tzDate(2027, Month.Feb, 8, 9, 0, TZ),
    end: tzDate(2027, Month.Feb, 8, 16, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // Seollal substitute holiday
  {
    start: tzDate(2027, Month.Feb, 9, 9, 0, TZ),
    end: tzDate(2027, Month.Feb, 9, 16, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // Independence Movement Day
  {
    start: tzDate(2027, Month.Mar, 1, 9, 0, TZ),
    end: tzDate(2027, Month.Mar, 1, 16, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // Labor Day substitute holiday
  {
    start: tzDate(2027, Month.May, 3, 9, 0, TZ),
    end: tzDate(2027, Month.May, 3, 16, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // Children's Day
  {
    start: tzDate(2027, Month.May, 5, 9, 0, TZ),
    end: tzDate(2027, Month.May, 5, 16, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // Buddha's Birthday
  {
    start: tzDate(2027, Month.May, 13, 9, 0, TZ),
    end: tzDate(2027, Month.May, 13, 16, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // Constitution Day substitute holiday
  {
    start: tzDate(2027, Month.Jul, 19, 9, 0, TZ),
    end: tzDate(2027, Month.Jul, 19, 16, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // Liberation Day substitute holiday
  {
    start: tzDate(2027, Month.Aug, 16, 9, 0, TZ),
    end: tzDate(2027, Month.Aug, 16, 16, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // Chuseok
  {
    start: tzDate(2027, Month.Sep, 14, 9, 0, TZ),
    end: tzDate(2027, Month.Sep, 14, 16, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  {
    start: tzDate(2027, Month.Sep, 15, 9, 0, TZ),
    end: tzDate(2027, Month.Sep, 15, 16, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  {
    start: tzDate(2027, Month.Sep, 16, 9, 0, TZ),
    end: tzDate(2027, Month.Sep, 16, 16, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // National Foundation Day substitute holiday
  {
    start: tzDate(2027, Month.Oct, 4, 9, 0, TZ),
    end: tzDate(2027, Month.Oct, 4, 16, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // Hangeul Day substitute holiday
  {
    start: tzDate(2027, Month.Oct, 11, 9, 0, TZ),
    end: tzDate(2027, Month.Oct, 11, 16, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // College Scholastic Ability Test - delayed open (10:00) and delayed close (16:20)
  {
    start: tzDate(2027, Month.Nov, 18, 9, 0, TZ),
    end: tzDate(2027, Month.Nov, 18, 10, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  {
    start: tzDate(2027, Month.Nov, 18, 15, 20, TZ),
    end: tzDate(2027, Month.Nov, 18, 16, 20, TZ),
    status: MarketStatus.OPEN,
  },
  // Christmas Day substitute holiday
  {
    start: tzDate(2027, Month.Dec, 27, 9, 0, TZ),
    end: tzDate(2027, Month.Dec, 27, 16, 0, TZ),
    status: MarketStatus.CLOSED,
  },
  // Year-end market closure
  {
    start: tzDate(2027, Month.Dec, 31, 9, 0, TZ),
    end: tzDate(2027, Month.Dec, 31, 16, 0, TZ),
    status: MarketStatus.CLOSED,
  },
]

// Open 09:00 - 15:20 KST Mon-Fri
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
  } else if (minutes >= 9 * HOUR && minutes < 15 * HOUR + HALF_HOUR - FIVE_MINUTES * 2) {
    status = MarketStatus.OPEN
  }

  return {
    marketStatus: status,
    statusString: MarketStatus[status],
    providerIndicatedTimeUnixMs: now.getTime(),
  }
}
